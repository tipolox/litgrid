import type { GridRowKey } from '../../model/GridState.js'
import type {
  GridBuiltInEditor, GridCellChange, GridEditAccepted, GridEditAddress, GridEditCommitResult, GridEditConflict,
  GridEditIssue, GridEditingApi, GridEditingEvent, GridEditingOptions, GridEditingState,
  GridEditPersistRequest, GridEditPublication, GridEditReason, GridEditRecoveryState, GridEditValueOptions
} from './types.js'
import { canEditScalar, editingIssue, isEditScalar, parseEditorValue, validateEdit } from './validation.js'

type Value = string | number | boolean | null
type Cause = GridEditRecoveryState['cause']
type Clock = { set(task: () => void, delay: number): unknown; clear(timer: unknown): void }
type Editor = {
  address: GridEditAddress
  column: EditingColumn
  original: Value
  rowVersion?: GridRowKey
  raw: unknown
  proposed?: Value
  suspended: boolean
  issues: readonly GridEditIssue[]
  conflict?: GridEditConflict
}
type Evidence = { value: Value | undefined; tagged: boolean; revision: number; cause?: Cause; sourceKnown?: boolean }
type Transaction = {
  request: GridEditPersistRequest
  options: GridEditingOptions
  column: EditingColumn
  abort: AbortController
  settle: (result: GridEditCommitResult) => void
  timer?: unknown
  phase: 'saving' | GridEditRecoveryState['phase']
  outcome: GridEditRecoveryState['outcome']
  receipt?: GridEditAccepted
  cause?: Cause
  evidence?: Evidence
  freshAfter: number
  reconciliation?: { abort: AbortController; timer: unknown; settle: (result: GridEditCommitResult) => void }
}

export type EditingColumn = GridEditValueOptions & GridBuiltInEditor & { visible: boolean }
type Host = {
  row(key: GridRowKey): unknown
  column(key: string): EditingColumn | undefined
  read(row: unknown, key: string): unknown
  hasColumn?(key: string): boolean
  displayed(address: GridEditAddress): boolean
  blocked?(): boolean
  schema?(): number
  adopt(publication: GridEditPublication): boolean
  notify(event: GridEditingEvent): void
}
export type EditingController = GridEditingApi & {
  canStart(address: GridEditAddress, column?: EditingColumn): boolean
  start(address: GridEditAddress, reason: GridEditReason): boolean
  setInput(input: unknown): void
  suspend(): boolean
  present(): Readonly<Editor> | null
  configure(options: GridEditingOptions): void
  recheck(): void
  adopted(publication?: GridEditPublication): void
  dispose(): void
}

const empty = Object.freeze([]) as readonly never[]
const unavailable = Object.freeze({ status: 'unavailable' } as const)
const idle = Object.freeze({
  mode: 'inline', batchOpen: false, active: null, phase: 'idle',
  dirtyCellCount: 0, dirtyRowCount: 0, issues: empty, recovery: empty
} as const)
const defaultClock: Clock = {
  set: (task, delay) => setTimeout(task, delay),
  clear: timer => clearTimeout(timer as ReturnType<typeof setTimeout>)
}
const recoveryCapacity = 32
const dispatchDeadline = 30_000
const publicationDeadline = 10_000
let nextGeneration = 0

export function sameEditAddress(a: GridEditAddress, b: GridEditAddress): boolean {
  return a.rowKey === b.rowKey && a.columnKey === b.columnKey
}

function readValue(column: EditingColumn, row: unknown, key: string): unknown {
  return column.read ? column.read(row) : Reflect.get(row as object, key)
}

function compatible(a: EditingColumn, b: EditingColumn | undefined): boolean {
  return !!b && a.kind === b.kind && a.revision === b.revision &&
    ('nullable' in a ? a.nullable === true : false) === ('nullable' in b ? b.nullable === true : false)
}

function sameList<T>(a: readonly T[] = empty, b: readonly T[] = empty): boolean {
  return a === b || a.length === b.length && a.every((value, index) => Object.is(value, b[index]))
}

function sameRowRules(a: GridEditingOptions['rowValidators'], b: GridEditingOptions['rowValidators']): boolean {
  return a?.project === b?.project && sameList(a?.columns, b?.columns) && sameList(a?.sync, b?.sync)
}

function captureOptions(options: GridEditingOptions): GridEditingOptions {
  const { mode, scopeKey, rowVersion, rowValidators, onCommit, onReconcile } = options
  return { mode, scopeKey, rowVersion, onCommit, onReconcile, rowValidators: rowValidators && {
    project: rowValidators.project, columns: rowValidators.columns?.slice(), sync: rowValidators.sync?.slice()
  } }
}

export function createEditingController(host: Host, options: GridEditingOptions, clock = defaultClock): EditingController {
  options = captureOptions(options)
  const generation = ++nextGeneration
  const guarded = new Map<GridRowKey, Transaction>()
  const descriptors = new WeakSet<GridEditPublication>()
  let active: Editor | null = null
  let transaction: Transaction | undefined
  let retry: { id: string; proposed: Value } | undefined
  let live = true
  let locked = false
  let allowPublication = false
  let validating = false
  let revision = 0
  let sequence = 0

  const transact = <T>(fallback: T, work: () => T): T => {
    if (!live || locked || host.blocked?.()) return fallback
    locked = true
    try { return work() } finally { locked = false }
  }
  const emit = (event: GridEditingEvent) => { if (live) host.notify(event) }
  const signalChange = (type: 'change' | 'validation' = 'change') => emit({ type, address: active?.address, state: getState() })
  const affectedKey = (tx: Transaction) => tx.request.changes[0].address.rowKey
  const current = (tx: Transaction) => live && (tx === transaction || guarded.get(affectedKey(tx)) === tx)

  function recovery(tx: Transaction): GridEditRecoveryState {
    return Object.freeze({
      transactionId: tx.request.transactionId, attemptId: tx.request.attemptId,
      phase: tx.phase === 'saving' ? 'recovery' : tx.phase,
      outcome: tx.outcome, receipt: tx.receipt, cause: tx.cause,
      affectedRows: Object.freeze([affectedKey(tx)]), reconciling: !!tx.reconciliation
    })
  }

  function status(tx: Transaction): GridEditCommitResult {
    return tx.phase === 'saving' ? { status: 'saving', attemptId: tx.request.attemptId }
      : { status: tx.phase, recovery: recovery(tx) }
  }

  function getState(): GridEditingState {
    if (!live || (!active && !guarded.size)) return idle
    const phase = transaction?.phase === 'abandoned' ? 'recovery' : transaction?.phase
    const dirty = active?.proposed !== undefined ? 1 : 0
    return Object.freeze({
      ...idle, active: active && Object.freeze({ address: active.address, suspended: active.suspended }),
      phase: phase ?? (active?.conflict ? 'conflicted' : active ? 'editing' : 'idle'),
      dirtyCellCount: dirty, dirtyRowCount: dirty, issues: active?.issues ?? empty,
      recovery: Object.freeze([
        ...(transaction && transaction.phase !== 'saving' ? [recovery(transaction)] : []),
        ...Array.from(guarded.values(), recovery)
      ])
    })
  }

  function change(editor: Editor, proposed: Value): GridCellChange {
    return Object.freeze({
      address: editor.address, originalValue: editor.original, proposedValue: proposed,
      originalRowVersion: editor.rowVersion, validation: editor.issues.length ? 'invalid' : 'valid',
      issues: editor.issues, conflict: editor.conflict
    })
  }

  function issue(address: GridEditAddress, code: string, message: string, source: GridEditIssue['source']): GridEditIssue {
    return Object.freeze({ target: Object.freeze({ kind: 'cell', address }), code, message, source })
  }

  function rejectionIssues(result: unknown, address: GridEditAddress): readonly GridEditIssue[] {
    const reported = (result as { issues?: unknown }).issues
    if (Array.isArray(reported)) {
      const valid: GridEditIssue[] = []
      for (const item of reported) {
        if (typeof item?.code !== 'string' || typeof item.message !== 'string' || !item.message.trim()) continue
        if (item.target?.kind === 'cell' && item.target.address && sameEditAddress(address, item.target.address)) {
          valid.push(issue(address, item.code, item.message, 'server'))
        } else if (item.target?.kind === 'row' && item.target.rowKey === address.rowKey) {
          valid.push(Object.freeze({ target: Object.freeze({ kind: 'row', rowKey: address.rowKey }),
            code: item.code, message: item.message, source: 'server' }))
        }
      }
      if (valid.length) return Object.freeze(valid)
    }
    return Object.freeze([issue(address, 'rejected', 'The application rejected this edit.', 'server')])
  }

  function resolve(address: GridEditAddress, proposed?: unknown, column = host.column(address.columnKey)) {
    const row = host.row(address.rowKey)
    if (!column || !row) return undefined
    const original = readValue(column, row, address.columnKey)
    if (!canEditScalar(column, original)) return undefined
    const effective = proposed === undefined ? original : proposed
    const eligible = typeof column.editable === 'function' ? column.editable(Object.freeze({
      row, rowKey: address.rowKey, address, originalValue: original, proposedValue: effective,
      getValue: (key: string) => key === address.columnKey ? effective : host.read(row, key)
    })) === true : column.editable === true
    return { column, row, original, eligible }
  }

  function start(address: GridEditAddress, reason: GridEditReason): boolean {
    return transact(false, () => {
      if (active || guarded.has(address.rowKey) || !host.displayed(address)) return false
      const stable = Object.freeze({ rowKey: address.rowKey, columnKey: address.columnKey })
      let next
      const observed = revision
      const schema = host.schema?.()
      const config = options
      try {
        const value = resolve(stable)
        if (!value?.eligible || !value.column.visible) return false
        next = { address: stable, column: value.column, original: value.original,
          rowVersion: config.rowVersion?.(value.row), raw: value.original,
          suspended: false, issues: empty }
      } catch { return false }
      if (!live || observed !== revision || schema !== host.schema?.() || config !== options) return false
      active = next
      emit({ type: 'start', address: stable, reason })
      return live && active === next
    })
  }

  function setInput(input: unknown) {
    transact(undefined, () => {
      if (!active || transaction || active.suspended) return
      active.raw = input
      active.proposed = undefined
      active.issues = empty
      signalChange()
    })
  }

  function end(reason: 'committed' | 'cancelled' | 'invalidated') {
    const editor = active
    active = null
    retry = undefined
    if (editor) emit({ type: 'end', address: editor.address, reason })
  }

  function suspendEditor(editor: Editor) {
    if (editor.suspended) return false
    editor.suspended = true
    emit({ type: 'end', address: editor.address, reason: 'suspended' })
    return true
  }

  function recheck() {
    if (!active) return
    const editor = active
    const observed = revision
    const schema = host.schema?.()
    const config = options
    const unchanged = () => live && editor === active && observed === revision && schema === host.schema?.() && config === options
    let reason: GridEditConflict['reason'] | undefined
    let value: Value | undefined
    try {
      const column = host.column(editor.address.columnKey)
      const row = host.row(editor.address.rowKey)
      if (!compatible(editor.column, column)) reason = 'schema-changed'
      else if (!row) reason = 'row-missing'
      else if (!transaction) {
        const parsed = parseEditorValue(column!, editor.raw)
        const result = resolve(editor.address, parsed.ok ? parsed.value : undefined)
        value = result?.original
        if (!result?.eligible) reason = 'ineligible'
        else if (!Object.is(value, editor.original)) reason = 'value-changed'
        else if (!Object.is(config.rowVersion?.(row), editor.rowVersion)) reason = 'version-changed'
      }
      if (!unchanged()) return
      if (!column?.visible || !host.displayed(editor.address) || reason) suspendEditor(editor)
    } catch { reason = 'ineligible' }
    if (!unchanged()) return
    if (reason && editor.conflict?.reason !== reason) {
      editor.conflict = Object.freeze({ address: editor.address, reason, currentValue: value })
      emit({ type: 'conflict', state: getState(), conflicts: Object.freeze([editor.conflict]) })
    }
  }

  function disarm(tx: Transaction) {
    if (tx.timer !== undefined) clock.clear(tx.timer)
    tx.timer = undefined
  }

  function notifyRecovery(tx: Transaction) {
    if (!current(tx)) return
    emit({ type: 'recovery', recovery: recovery(tx) })
  }

  function finish(tx: Transaction, result: GridEditCommitResult, close: boolean) {
    if (!current(tx)) return
    disarm(tx)
    if (guarded.get(affectedKey(tx)) === tx) guarded.delete(affectedKey(tx))
    if (transaction === tx) {
      transaction = undefined
      if (close) end('committed')
    }
    tx.settle(result)
    releaseReconciliation(tx, result)
    emit({ type: 'commit', result })
  }

  function enterRecovery(tx: Transaction, cause: Cause) {
    if (!current(tx)) return
    if (tx.phase === 'recovery' && tx.cause === cause) return
    disarm(tx)
    if (tx.phase !== 'abandoned') tx.phase = 'recovery'
    tx.cause = cause
    tx.settle(status(tx))
    notifyRecovery(tx)
  }

  function verify(tx: Transaction) {
    if (!current(tx) || tx.phase === 'saving') return
    const address = tx.request.changes[0].address
    if (tx.phase !== 'abandoned' && !compatible(tx.column, host.column(address.columnKey))) {
      tx.freshAfter = revision
      enterRecovery(tx, 'schema-changed')
      return
    }
    const evidence = tx.evidence
    const freshTag = !!evidence?.tagged && evidence.revision > tx.freshAfter
    if (tx.phase === 'abandoned' || tx.outcome === 'rejected') {
      if (tx.outcome !== 'indeterminate' && freshTag && evidence.sourceKnown) {
        const reopen = tx === transaction && tx.outcome === 'rejected'
        if (reopen && active) active.issues = empty
        finish(tx, { status: 'reconciled', attemptId: tx.request.attemptId }, false)
        if (reopen) recheck()
      }
      return
    }
    if (tx.outcome !== 'accepted') return
    if (evidence?.cause) { enterRecovery(tx, evidence.cause); return }
    if (!freshTag) return
    if (Object.is(evidence.value, tx.receipt?.canonical[0].value)) {
      finish(tx, { status: 'committed', attemptId: tx.request.attemptId }, true)
    } else enterRecovery(tx, 'publication-mismatch')
  }

  function outcome(tx: Transaction, result: unknown, recovered = false) {
    if (!current(tx)) return
    try {
      const candidate = result as Partial<GridEditAccepted> & { reason?: Cause }
      const candidateStatus: unknown = candidate?.status
      if (candidateStatus === 'accepted') {
        const canonical = candidate.canonical
        const value = canonical?.[0]
        const address = tx.request.changes[0].address
        const reportedAddress = value?.address
        const reportedValue = value && Object.getOwnPropertyDescriptor(value, 'value')
        if (!Array.isArray(canonical) || canonical.length !== 1 || !reportedAddress ||
            !sameEditAddress(reportedAddress, address) || !reportedValue || !('value' in reportedValue) ||
            !canEditScalar(tx.column, reportedValue.value)) {
          enterRecovery(tx, 'invalid-receipt')
          return
        }
        if (!current(tx)) return
        tx.outcome = 'accepted'
        tx.receipt = Object.freeze({ status: 'accepted', canonical: Object.freeze([Object.freeze({ address, value: reportedValue.value })]) })
        if (tx.phase !== 'abandoned') tx.phase = 'awaiting-publication'
        if (!recovered) {
          tx.timer = clock.set(() => transact(undefined, () => enterRecovery(tx, 'publication-delayed')), publicationDeadline)
        }
        verify(tx)
        if (current(tx) && tx.phase === 'awaiting-publication') {
          if (recovered) enterRecovery(tx, 'publication-delayed')
          else { tx.settle(status(tx)); notifyRecovery(tx) }
        }
        return
      }
      if (candidateStatus === 'rejected' && tx.outcome !== 'accepted') {
        if (recovered) {
          tx.outcome = 'rejected'
          verify(tx)
          return
        }
        const submitted = tx.request.changes[0]
        if (tx.evidence?.tagged && !tx.evidence.cause && !Object.is(tx.evidence.value, submitted.originalValue)) {
          enterRecovery(tx, 'unconfirmed')
          return
        }
        const issues = rejectionIssues(result, submitted.address)
        const conflicts = (result as { conflicts?: readonly GridEditConflict[] }).conflicts
        const matching = Array.isArray(conflicts) && conflicts.some(conflict => conflict?.address &&
          sameEditAddress(conflict.address, submitted.address))
        if (active) {
          active.issues = issues
          if (matching) active.conflict = Object.freeze({ address: submitted.address, reason: 'server-conflict' })
        }
        retry = { id: tx.request.transactionId, proposed: submitted.proposedValue as Value }
        finish(tx, { status: 'rejected', attemptId: tx.request.attemptId, issues }, false)
        recheck()
        return
      }
      if (!recovered || tx.outcome === 'indeterminate') {
        const causes = ['transport', 'partial-application', 'timeout', 'unconfirmed']
        enterRecovery(tx, candidate?.reason && causes.includes(candidate.reason) ? candidate.reason : 'unconfirmed')
      }
    } catch { enterRecovery(tx, 'invalid-receipt') }
  }

  function commit(): Promise<GridEditCommitResult> {
    return transact(Promise.resolve<GridEditCommitResult>(transaction ? status(transaction) : unavailable), () => {
      if (transaction) return Promise.resolve(status(transaction))
      const editor = active
      if (!editor || !host.displayed(editor.address) || !host.column(editor.address.columnKey)?.visible ||
          guarded.size >= recoveryCapacity) return Promise.resolve(unavailable)
      const observed = revision
      const schema = host.schema?.()
      const config = options
      const unchanged = () => live && editor === active && observed === revision && schema === host.schema?.() && config === options
      recheck()
      if (!unchanged()) return Promise.resolve(unavailable)
      if (editor.conflict) return Promise.resolve({ status: 'conflict', issues: editor.issues, conflicts: [editor.conflict] })
      const column = host.column(editor.address.columnKey)!
      const parsed = parseEditorValue(column, editor.raw)
      if (!unchanged()) return Promise.resolve(unavailable)
      if (!parsed.ok) return Promise.resolve(invalid(editor, [issue(editor.address, parsed.code, parsed.message, 'parse')]))
      const proposed = parsed.value
      const issues = checks(editor, column, proposed)
      if (!unchanged()) return Promise.resolve(unavailable)
      if (issues.length) return Promise.resolve(invalid(editor, issues, proposed))
      if (Object.is(proposed, editor.original)) {
        end('cancelled')
        return Promise.resolve({ status: 'no-changes' })
      }
      editor.proposed = proposed
      editor.issues = empty
      const abort = new AbortController()
      const attemptId = `edit-${generation}-${++sequence}`
      const transactionId = retry && Object.is(retry.proposed, proposed) ? retry.id : attemptId
      const token = Object.freeze({ transactionId, attemptId })
      const request = Object.freeze({ ...token, publicationToken: token, mode: 'inline' as const, scopeKey: config.scopeKey,
        changes: Object.freeze([change(editor, proposed)]), signal: abort.signal })
      let settle!: Transaction['settle']
      const promise = new Promise<GridEditCommitResult>(resolve => { settle = resolve })
      const tx: Transaction = { request, options: config, column, abort, settle,
        freshAfter: -1, phase: 'saving', outcome: 'indeterminate' }
      transaction = tx
      signalChange()
      const reachable = host.displayed(editor.address) && host.column(editor.address.columnKey)?.visible
      if (!current(tx) || !reachable || !unchanged()) {
        if (current(tx)) transaction = undefined
        abort.abort()
        settle({ status: 'superseded', attemptId })
        if (live && active === editor) signalChange()
        return promise
      }
      // Admission linearizes here, after all synchronous notification and
      // preflight hooks. From here on the attempt owns the captured callbacks.
      tx.timer = clock.set(() => transact(undefined, () => {
        if (!current(tx) || tx.phase !== 'saving') return
        enterRecovery(tx, 'timeout')
        tx.abort.abort()
      }), dispatchDeadline)
      let receipt
      allowPublication = true
      try { receipt = config.onCommit(request) }
      catch { receipt = { status: 'indeterminate', reason: 'transport' } }
      finally { allowPublication = false }
      const received = (result: unknown) => transact(undefined, () => {
        if (!current(tx) || tx.phase !== 'saving') return
        disarm(tx)
        outcome(tx, result)
      })
      void Promise.resolve(receipt).then(received, () => received({ status: 'indeterminate', reason: 'transport' }))
      return promise
    })
  }

  function checks(editor: Editor, column: EditingColumn, proposed: Value) {
    const observed = revision
    const schema = host.schema?.()
    const config = options
    const row = host.row(editor.address.rowKey)
    validating = true
    try {
      return validateEdit({
        editor: column, address: editor.address, original: editor.original, proposed,
        row, rules: column.rules, cell: column.validators, rowRules: config.rowValidators,
        hasColumn: key => host.hasColumn?.(key) ?? host.column(key) !== undefined,
        read: key => host.read(row, key),
        current: () => live && editor === active && observed === revision && schema === host.schema?.() && config === options
      })
    } finally { validating = false }
  }

  function invalid(editor: Editor, issues: readonly GridEditIssue[], proposed?: Value): GridEditCommitResult {
    editor.proposed = Object.is(editor.original, proposed) ? undefined : proposed
    editor.issues = Object.freeze([...issues])
    signalChange('validation')
    return { status: 'invalid', issues: editor.issues, conflicts: empty }
  }

  function revalidate() {
    const editor = active
    if (validating || !editor || transaction || editor.conflict ||
        !editor.issues.some(issue => issue.source === 'parse' || issue.source === 'rule' || issue.source === 'validator')) return
    const column = host.column(editor.address.columnKey)
    if (!column) return
    const observed = revision
    const schema = host.schema?.()
    const config = options
    const parsed = parseEditorValue(column, editor.raw)
    const result = parsed.ok ? checks(editor, column, parsed.value) :
      [editingIssue({ kind: 'cell', address: editor.address }, parsed.code, parsed.message, 'parse')]
    if (!live || editor !== active || observed !== revision || schema !== host.schema?.() || config !== options) return
    editor.issues = Object.freeze([...result])
    signalChange('validation')
  }

  function find(publication: GridEditPublication): Transaction | undefined {
    if (transaction?.request.publicationToken === publication.token) return transaction
    for (const tx of guarded.values()) if (tx.request.publicationToken === publication.token) return tx
    return undefined
  }

  function publish(publication: GridEditPublication): boolean {
    if (!live || host.blocked?.() || locked && !allowPublication || publication?.kind !== 'local' || !Array.isArray(publication.data) ||
        descriptors.has(publication) || !find(publication)) return false
    descriptors.add(publication)
    if (locked) {
      allowPublication = false
      try { return host.adopt(publication) } catch { return false } finally { allowPublication = true }
    }
    return transact(false, () => {
      try { return host.adopt(publication) } catch { return false }
    })
  }

  function adopted(publication?: GridEditPublication) {
    if (!live) return
    const before = locked
    locked = true
    try {
      const latest = ++revision
      const tagged = publication && find(publication)
      const transactions = transaction ? [transaction, ...guarded.values()] : guarded.values()
      for (const tx of transactions) {
        if (!current(tx) || latest !== revision) return
        const { address } = tx.request.changes[0]
        const evidence: Evidence = { tagged: tagged === tx, revision: latest, value: undefined }
        try {
          const column = host.column(address.columnKey)
          const row = host.row(address.rowKey)
          evidence.sourceKnown = row !== undefined
          if (!compatible(tx.column, column)) evidence.cause = 'schema-changed'
          else if (!row) evidence.cause = 'row-missing'
          else if (evidence.tagged) {
            const value = readValue(tx.column, row, address.columnKey)
            if (isEditScalar(value)) evidence.value = value
            else evidence.cause = 'publication-mismatch'
          }
        } catch { evidence.cause = 'publication-mismatch' }
        if (!current(tx) || latest !== revision) return
        tx.evidence = evidence
        verify(tx)
      }
      if (latest === revision) {
        recheck()
        revalidate()
      }
    } finally { locked = before }
  }

  function releaseReconciliation(tx: Transaction, result: GridEditCommitResult) {
    const reconcile = tx.reconciliation
    if (!reconcile) return
    tx.reconciliation = undefined
    clock.clear(reconcile.timer)
    reconcile.settle(result)
  }

  function recover(command: { transactionId: string; action: 'reconcile' | 'abandon' }): Promise<GridEditCommitResult> {
    return transact(Promise.resolve<GridEditCommitResult>(unavailable), () => {
      const tx = transaction?.request.transactionId === command.transactionId ? transaction
        : [...guarded.values()].find(entry => entry.request.transactionId === command.transactionId)
      if (!tx) return Promise.resolve(unavailable)
      if (tx.phase === 'saving') return Promise.resolve(status(tx))
      if (command.action === 'abandon') {
        if (tx.phase === 'abandoned') return Promise.resolve(status(tx))
        const reconciliation = tx.reconciliation
        releaseReconciliation(tx, { status: 'superseded', attemptId: tx.request.attemptId })
        disarm(tx)
        tx.phase = 'abandoned'
        tx.freshAfter = revision
        guarded.set(affectedKey(tx), tx)
        transaction = undefined
        const result = status(tx)
        end('cancelled')
        reconciliation?.abort.abort()
        emit({ type: 'abandon', recovery: recovery(tx), changes: tx.request.changes })
        return Promise.resolve(result)
      }
      if (command.action !== 'reconcile' || !tx.options.onReconcile || tx.reconciliation) return Promise.resolve(status(tx))
      if (tx.outcome !== 'accepted') tx.freshAfter = revision
      const abort = new AbortController()
      let settle!: Transaction['settle']
      const promise = new Promise<GridEditCommitResult>(resolve => { settle = resolve })
      const deadline = () => transact(undefined, () => {
        if (!current(tx) || tx.reconciliation?.abort !== abort) return
        clock.clear(tx.reconciliation.timer)
        tx.reconciliation = undefined
        const alreadyFailed = tx.phase === 'recovery' && tx.cause === 'reload-failed'
        enterRecovery(tx, 'reload-failed')
        if (alreadyFailed) notifyRecovery(tx)
        abort.abort()
        settle(status(tx))
      })
      tx.reconciliation = { abort, settle, timer: clock.set(deadline, dispatchDeadline) }
      notifyRecovery(tx)
      if (!current(tx)) return promise
      const complete = (result: unknown, failed = false) => transact(undefined, () => {
        if (!current(tx) || tx.reconciliation?.abort !== abort) return
        if (failed) enterRecovery(tx, 'reload-failed')
        else if (result !== undefined) outcome(tx, result, true)
        else verify(tx)
        if (!current(tx)) return
        releaseReconciliation(tx, status(tx))
        notifyRecovery(tx)
      })
      allowPublication = true
      try { void Promise.resolve(tx.options.onReconcile({ ...tx.request, signal: abort.signal, recovery: recovery(tx) })).then(complete, () => complete(undefined, true)) }
      catch { queueMicrotask(() => complete(undefined, true)) }
      finally { allowPublication = false }
      return promise
    })
  }

  return {
    getState, start, beginEdit: address => start(address, 'api'),
    canStart: (address, column) => transact(false, () => {
      if (guarded.has(address.rowKey)) return false
      try {
        const target = resolve(address, undefined, column)
        return !!target?.column.visible && target.eligible
      } catch { return false }
    }),
    setInput, present: () => live ? active : null,
    configure(next) {
      const previousRules = options.rowValidators
      if (!Object.is(options.scopeKey, next.scopeKey)) {
        this.dispose()
        return
      }
      const rulesChanged = !sameRowRules(previousRules, next.rowValidators)
      if (!rulesChanged && options.rowVersion === next.rowVersion && options.onCommit === next.onCommit &&
          options.onReconcile === next.onReconcile) return
      options = captureOptions(next)
      this.recheck()
      if (rulesChanged) transact(undefined, revalidate)
    },
    recheck() {
      transact(undefined, () => {
        recheck()
        if (transaction) verify(transaction)
      })
    },
    adopted, publish, recover, commitEdit: commit,
    resumeEdit: () => transact(false, () => {
      if (!active?.suspended || transaction && transaction.phase !== 'saving' || !host.displayed(active.address)) return false
      if (!host.column(active.address.columnKey)?.visible || active.conflict) return false
      active.suspended = false
      signalChange()
      return live
    }),
    suspend: () => transact(false, () => !!active && suspendEditor(active)),
    cancelEdit: () => transact(false, () => {
      if (!active || transaction) return false
      end('cancelled')
      return true
    }),
    getPendingChanges: () => active?.proposed === undefined ? empty : Object.freeze([change(active, active.proposed)]),
    revertChange: address => transact(false, () => {
      if (!active || transaction || !sameEditAddress(address, active.address)) return false
      end('cancelled')
      return true
    }),
    resolveConflict: (address, action) => transact(false, () => {
      if (!active?.conflict || transaction || !sameEditAddress(address, active.address)) return false
      if (action === 'discard') { end('cancelled'); return true }
      if (action !== 'rebase') return false
      const editor = active
      const observed = revision
      try {
        const latest = resolve(editor.address, editor.raw)
        if (!latest?.eligible || !compatible(editor.column, latest.column)) return false
        const version = options.rowVersion?.(latest.row)
        if (!live || active !== editor || observed !== revision) return false
        editor.original = latest.original
        editor.rowVersion = version
        editor.conflict = undefined
        editor.issues = empty
        retry = undefined
        signalChange()
        return true
      } catch { return false }
    }),
    dispose() {
      if (!live) return
      live = false
      active = null
      const transactions = transaction ? [transaction, ...guarded.values()] : [...guarded.values()]
      transaction = undefined
      guarded.clear()
      for (const tx of transactions) {
        disarm(tx)
        const result = { status: 'superseded', attemptId: tx.request.attemptId } as const
        const reconciliation = tx.reconciliation
        releaseReconciliation(tx, result)
        tx.settle(result)
        tx.abort.abort()
        reconciliation?.abort.abort()
      }
    }
  }
}
