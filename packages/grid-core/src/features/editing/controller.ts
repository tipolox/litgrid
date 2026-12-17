import type { GridRowKey } from '../../model/GridState.js'
import type {
  GridBuiltInEditor, GridCellChange, GridEditAccepted, GridEditAddress, GridEditCommitResult, GridEditConflict,
  GridEditIssue, GridEditMode, GridEditingApi, GridEditingEvent, GridEditingOptions, GridEditingState,
  GridEditPersistRequest, GridEditPublication, GridEditReason, GridEditRecoveryCommand, GridEditRecoveryState, GridEditValueOptions
} from './types.js'
import {
  canEditScalar, captureDependencies, editingIssue, isEditScalar, matchesDependencies, parseEditorValue, validateEdit,
  type ValidatorProjection
} from './validation.js'
import { createRemoteDependencies } from './remoteDependencies.js'

type Value = string | number | boolean | null
type Cause = GridEditRecoveryState['cause']
type Clock = { set(task: () => void, delay: number): unknown; clear(timer: unknown): void }
type Change = {
  address: GridEditAddress
  column: EditingColumn
  original: Value
  rowVersion?: GridRowKey
  proposed?: Value
  issues: readonly GridEditIssue[]
  conflict?: GridEditConflict
}
type Editor = Change & { raw: unknown; suspended: boolean }
type Draft = Change & { proposed: Value }
type IndexedDraft = Draft & { index: number }
type Batch = {
  rows: Map<GridRowKey, Map<string, IndexedDraft>>
  entries: IndexedDraft[]
  issues: readonly GridEditIssue[]
  conflictCount: number
}
type Evidence = {
  values?: readonly (Value | undefined)[]
  tagged: boolean
  revision: number
  cause?: Cause
  sourceKnown: boolean
  absent?: boolean
}
type Transaction = {
  request: GridEditPersistRequest
  options: GridEditingOptions
  columns: readonly EditingColumn[]
  affectedRows: readonly GridRowKey[]
  abort: AbortController
  settle: (result: GridEditCommitResult) => void
  timer?: unknown
  phase: 'saving' | GridEditRecoveryState['phase']
  outcome: GridEditRecoveryState['outcome']
  partial?: boolean
  receipt?: GridEditAccepted
  cause?: Cause
  evidence?: Evidence
  freshAfter: number
  reconciliation?: { abort: AbortController; timer: unknown; settle: (result: GridEditCommitResult) => void }
}

export type EditingColumn = GridEditValueOptions & GridBuiltInEditor & { visible: boolean }
type Host = {
  external?: boolean
  row(key: GridRowKey): unknown
  column(key: string): EditingColumn | undefined
  read(row: unknown, key: string): unknown
  hasColumn?(key: string): boolean
  dependencyRevision?(key: string): unknown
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
  draft(address: GridEditAddress): Readonly<Draft> | undefined
  canRetry(transactionId: string): boolean
  reviewChanges(offset: number, limit: number): readonly GridCellChange[]
  configure(options: GridEditingOptions): void
  recheck(): void
  adopted(publication?: GridEditPublication, authoritative?: boolean): void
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
const batchCapacity = 10_000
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
  const { mode, scopeKey, rowVersion, rowValidators, onCommit, onReconcile, allowIdempotentRetry } = options
  return { mode, scopeKey, rowVersion, onCommit, onReconcile, allowIdempotentRetry, rowValidators: rowValidators && {
    project: rowValidators.project, columns: rowValidators.columns?.slice(), sync: rowValidators.sync?.slice()
  } }
}

export function createEditingController(host: Host, options: GridEditingOptions, clock = defaultClock): EditingController {
  options = captureOptions(options)
  const generation = ++nextGeneration
  const guarded = new Map<GridRowKey, Transaction>()
  const retained = new Map<string, Transaction>()
  const remote = host.external ? createRemoteDependencies() : undefined
  const dependencyRevision = host.dependencyRevision ?? (key => host.column(key)?.revision)
  const descriptors = new WeakSet<GridEditPublication>()
  let active: Editor | null = null
  let batch: Batch | undefined
  let mode: GridEditMode = options.mode
  let transaction: Transaction | undefined
  let retry: { id: string; proposed: Value } | undefined
  let live = true
  let locked = false
  let allowPublication = false
  let validating = false
  let revision = 0
  let sequence = 0
  let guardedCells = 0
  let lastCheckedSchema = host.schema?.()

  const transact = <T>(fallback: T, work: () => T): T => {
    if (!live || locked || host.blocked?.()) return fallback
    locked = true
    try { return work() } finally { locked = false }
  }
  const emit = (event: GridEditingEvent) => { if (live) host.notify(event) }
  const signalChange = (type: 'change' | 'validation' = 'change', address = active?.address) =>
    emit({ type, address, state: getState() })
  const current = (tx: Transaction) => live && (tx === transaction || retained.get(tx.request.transactionId) === tx)
  const draft = (address: GridEditAddress) => batch?.rows.get(address.rowKey)?.get(address.columnKey)

  function effectiveValue(rowKey: GridRowKey, row: unknown, columnKey: string): unknown {
    const staged = batch?.rows.get(rowKey)?.get(columnKey)
    return staged ? staged.proposed : host.read(row, columnKey)
  }

  function setDraft(address: GridEditAddress, next?: Draft) {
    if (!batch) return
    let row = batch.rows.get(address.rowKey)
    const previous = row?.get(address.columnKey)
    if (previous?.conflict) batch.conflictCount--
    if (next) {
      if (!row) batch.rows.set(address.rowKey, row = new Map())
      const indexed = { ...next, index: previous?.index ?? batch.entries.length }
      row.set(address.columnKey, indexed)
      batch.entries[indexed.index] = indexed
      if (next.conflict) batch.conflictCount++
    } else if (previous && row) {
      row.delete(address.columnKey)
      remote?.delete(address.rowKey, address.columnKey, !row.size)
      if (!row.size) batch.rows.delete(address.rowKey)
      const last = batch.entries.pop()!
      if (last !== previous) {
        last.index = previous.index
        batch.entries[last.index] = last
      }
    }
  }

  function applyRequestedMode() {
    if (!active && !batch && !transaction) mode = options.mode
  }

  function resolveBatchConflict(address: GridEditAddress, action: 'discard' | 'rebase'): boolean {
    const session = batch
    const staged = draft(address)
    if (!session || !staged?.conflict || transaction) return false
    if (action === 'discard') setDraft(address)
    else if (action === 'rebase') {
      const observed = revision
      const config = options
      const schema = host.schema?.()
      try {
        const latest = resolve(staged.address, staged.proposed)
        if (!latest?.eligible || !compatible(staged.column, latest.column)) return false
        const rowVersion = config.rowVersion?.(latest.row)
        const diverges = !Object.is(staged.proposed, latest.original)
        const rebased = { ...staged, original: latest.original, column: latest.column, rowVersion, conflict: undefined }
        const issues = diverges ? checks(rebased, latest.column, staged.proposed) : empty
        if (!live || batch !== session || observed !== revision || config !== options || schema !== host.schema?.()) return false
        if (diverges && remote) {
          const validation = captureRemoteValidation(latest.row, latest.column.validators)
          if (!captureRemoteRow(address.rowKey, latest.row, config, () =>
            live && batch === session && observed === revision && config === options && schema === host.schema?.())) return false
          remote.setCell(address.rowKey, address.columnKey, validation)
        }
        setDraft(address, diverges ? { ...rebased, issues } : undefined)
      } catch { return false }
    } else return false
    session.issues = empty
    if (active && sameEditAddress(active.address, staged.address)) end('cancelled')
    else signalChange('change', staged.address)
    return true
  }

  function recovery(tx: Transaction): GridEditRecoveryState {
    return Object.freeze({
      transactionId: tx.request.transactionId, attemptId: tx.request.attemptId,
      phase: tx.phase === 'saving' ? 'recovery' : tx.phase,
      outcome: tx.outcome, receipt: tx.receipt, cause: tx.cause,
      affectedRows: tx.affectedRows, reconciling: !!tx.reconciliation
    })
  }

  function status(tx: Transaction): GridEditCommitResult {
    return tx.phase === 'saving' ? { status: 'saving', attemptId: tx.request.attemptId }
      : { status: tx.phase, recovery: recovery(tx) }
  }

  function getState(): GridEditingState {
    if (!live || (!active && !batch && !retained.size && mode === 'inline')) return idle
    const phase = transaction?.phase === 'abandoned' ? 'recovery' : transaction?.phase
    const dirty = active?.proposed !== undefined ? 1 : 0
    return Object.freeze({
      ...idle, mode, requestedMode: options.mode === mode ? undefined : options.mode, batchOpen: !!batch,
      active: active && Object.freeze({ address: active.address, suspended: active.suspended }),
      phase: phase ?? (active?.conflict || batch?.conflictCount ? 'conflicted' : active || batch ? 'editing' : 'idle'),
      dirtyCellCount: batch?.entries.length ?? dirty, dirtyRowCount: batch?.rows.size ?? dirty,
      issues: active?.issues.length ? active.issues : batch?.issues ?? empty,
      recovery: Object.freeze([
        ...(transaction && transaction.phase !== 'saving' ? [recovery(transaction)] : []),
        ...Array.from(retained.values(), recovery)
      ])
    })
  }

  function change(editor: Change, proposed: Value): GridCellChange {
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
      getValue: (key: string) => key === address.columnKey ? effective : effectiveValue(address.rowKey, row, key)
    })) === true : column.editable === true
    return { column, row, original, eligible }
  }

  function start(address: GridEditAddress, reason: GridEditReason): boolean {
    return transact(false, () => {
      if (active || transaction || mode === 'batch' && !batch || guarded.has(address.rowKey) || !host.displayed(address)) return false
      const stable = Object.freeze({ rowKey: address.rowKey, columnKey: address.columnKey })
      let next
      const observed = revision
      const schema = host.schema?.()
      const config = options
      try {
        const staged = draft(stable)
        const value = resolve(stable, staged?.proposed)
        if (!value?.eligible || !value.column.visible) return false
        next = staged ? { ...staged, raw: staged.proposed, suspended: false } : { address: stable, column: value.column, original: value.original,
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

  function end(reason: 'staged' | 'committed' | 'cancelled' | 'invalidated') {
    const editor = active
    active = null
    retry = undefined
    applyRequestedMode()
    if (editor) emit({ type: 'end', address: editor.address, reason })
  }

  function suspendEditor(editor: Editor) {
    if (editor.suspended) return false
    editor.suspended = true
    emit({ type: 'end', address: editor.address, reason: 'suspended' })
    return true
  }

  function closeBatch(action: 'discarded' | 'committed') {
    batch = undefined
    remote?.clear()
    end(action === 'committed' ? 'committed' : 'cancelled')
    emit({ type: 'batch', action })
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
      else if (!row && host.external) { if (unchanged()) suspendEditor(editor); return }
      else if (!row) reason = 'row-missing'
      else if (!transaction) {
        const parsed = parseEditorValue(column!, editor.raw)
        const result = resolve(editor.address, parsed.ok ? parsed.value : undefined)
        value = result?.original
        if (!result) reason = 'value-changed'
        else if (!Object.is(value, editor.original)) reason = 'value-changed'
        else if (!Object.is(config.rowVersion?.(row), editor.rowVersion)) reason = 'version-changed'
        else if (!result.eligible) reason = 'ineligible'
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

  function captureRemoteValidation(row: unknown, rules?: ValidatorProjection) {
    if (!rules?.project && !rules?.columns?.length) return undefined
    try {
      return captureDependencies(rules, row, key => {
        if (!(host.hasColumn?.(key) ?? host.column(key) !== undefined)) throw TypeError('Unknown validation dependency')
        return host.read(row, key)
      }, dependencyRevision)
    } catch { return undefined }
  }

  function captureRemoteRow(key: GridRowKey, row: unknown, config: GridEditingOptions, current: () => boolean) {
    if (!remote || !row) return current()
    try {
      const version = config.rowVersion?.(row)
      const validation = captureRemoteValidation(row, config.rowValidators)
      if (!current()) return false
      remote.setRow(key, config.rowVersion, version, validation)
      return true
    } catch {
      if (!current()) return false
      remote.setRow(key, undefined, undefined)
      return true
    }
  }

  function refreshRemoteDependencies(latest: number) {
    const session = batch
    if (!remote || !session) return
    const schema = host.schema?.()
    const config = options
    const current = () => live && revision === latest && session === batch && schema === host.schema?.() && config === options
    for (const [key, cells] of session.rows) {
      const row = host.row(key)
      if (!row) continue
      if (!captureRemoteRow(key, row, config, current)) return
      for (const columnKey of cells.keys()) {
        const validation = captureRemoteValidation(row, host.column(columnKey)?.validators)
        if (!current()) return
        remote.setCell(key, columnKey, validation)
      }
    }
  }

  function inspectDraft(staged: Draft, config: GridEditingOptions): GridEditConflict | undefined {
    const { address } = staged
    let reason: GridEditConflict['reason']
    let value: Value | undefined
    try {
      const column = host.column(address.columnKey)
      const row = host.row(address.rowKey)
      if (!compatible(staged.column, column)) reason = 'schema-changed'
      else if (row === null && remote) {
        const version = remote.get(address.rowKey)
        if (version && version.versionRule === config.rowVersion && !Object.is(version.version, staged.rowVersion)) reason = 'version-changed'
        else if (column!.editable === false) reason = 'ineligible'
        else return staged.conflict
      } else if (!row) reason = remote ? 'ineligible' : 'row-missing'
      else {
        const latest = resolve(address, staged.proposed, column)
        value = latest?.original
        if (!latest || !Object.is(value, staged.original)) reason = 'value-changed'
        else if (!Object.is(config.rowVersion?.(row), staged.rowVersion)) reason = 'version-changed'
        else if (!latest.eligible) reason = 'ineligible'
        else return staged.conflict?.reason === 'ineligible' ? undefined : staged.conflict
      }
    } catch { reason = 'ineligible' }
    return Object.freeze({ address, reason, currentValue: value })
  }

  function reconcileDrafts() {
    if (!batch || transaction) return
    const session = batch
    const observed = revision
    const config = options
    const schema = host.schema?.()
    const conflicts: GridEditConflict[] = []
    for (const staged of session.entries) {
      const conflict = inspectDraft(staged, config)
      if (!live || batch !== session || observed !== revision || schema !== host.schema?.() || config !== options) return
      if (conflict?.reason !== staged.conflict?.reason || !Object.is(conflict?.currentValue, staged.conflict?.currentValue)) {
        setDraft(staged.address, { ...staged, conflict })
        if (conflict) conflicts.push(conflict)
      }
    }
    if (conflicts.length) emit({ type: 'conflict', state: getState(), conflicts: Object.freeze(conflicts) })
  }

  function rejectBatch(tx: Transaction, result: unknown): readonly GridEditIssue[] {
    const incoming = result as { issues?: readonly GridEditIssue[]; conflicts?: readonly GridEditConflict[] }
    const session = batch!
    const issues: GridEditIssue[] = []
    const byDraft = new Map<Draft, GridEditIssue[]>()
    for (const reported of Array.isArray(incoming.issues) ? incoming.issues : empty) {
      if (!reported || typeof reported.code !== 'string' || !reported.code.trim() ||
          typeof reported.message !== 'string' || !reported.message.trim()) continue
      const target = reported.target
      let targets: Iterable<IndexedDraft>
      let sanitized: GridEditIssue
      if (target?.kind === 'cell') {
        const staged = target.address && draft(target.address)
        if (!staged) continue
        targets = [staged]
        sanitized = issue(staged.address, reported.code, reported.message, 'server')
      } else if (target?.kind === 'row') {
        const row = session.rows.get(target.rowKey)
        if (!row) continue
        targets = row.values()
        sanitized = editingIssue({ kind: 'row', rowKey: target.rowKey }, reported.code, reported.message, 'server')
      } else if (target?.kind === 'batch') {
        targets = empty
        sanitized = editingIssue({ kind: 'batch' }, reported.code, reported.message, 'server')
      } else continue
      issues.push(sanitized)
      for (const staged of targets) {
        const entry = byDraft.get(staged)
        if (entry) entry.push(sanitized)
        else byDraft.set(staged, [sanitized])
      }
    }
    const conflicts = new Set<Draft>()
    for (const reported of Array.isArray(incoming.conflicts) ? incoming.conflicts : empty) {
      const staged = reported?.address && draft(reported.address)
      if (staged) conflicts.add(staged)
    }
    if (!current(tx) || batch !== session) return empty
    for (const staged of session.entries) {
      const messages = byDraft.get(staged)
      if (messages || conflicts.has(staged)) {
        const conflict = conflicts.has(staged) ? Object.freeze({ address: staged.address, reason: 'server-conflict' as const }) : staged.conflict
        setDraft(staged.address, { ...staged, issues: messages ? Object.freeze(messages) : staged.issues, conflict })
      }
    }
    if (!issues.length) issues.push(editingIssue({ kind: 'batch' }, 'rejected', 'The application rejected this batch.', 'server'))
    session.issues = Object.freeze(issues.filter(item => item.target.kind === 'batch'))
    return Object.freeze(issues)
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
    if (retained.delete(tx.request.transactionId)) {
      for (const key of tx.affectedRows) if (guarded.get(key) === tx) guarded.delete(key)
      guardedCells -= tx.request.changes.length
    }
    if (transaction === tx) {
      transaction = undefined
      if (close) {
        if (tx.request.mode === 'batch') closeBatch('committed')
        else end('committed')
      }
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
    if (tx.phase !== 'abandoned' && tx.request.changes.some(({ address }, index) =>
      !compatible(tx.columns[index], host.column(address.columnKey)))) {
      tx.freshAfter = revision
      enterRecovery(tx, 'schema-changed')
      return
    }
    const evidence = tx.evidence
    const freshTag = !!evidence?.tagged && evidence.revision > tx.freshAfter
    if (tx.phase === 'abandoned' || tx.outcome === 'rejected') {
      if (tx.outcome !== 'indeterminate' && freshTag && evidence.sourceKnown &&
          (!evidence.absent || tx.outcome !== 'accepted' || tx.receipt)) {
        const reopen = tx === transaction && tx.outcome === 'rejected'
        if (reopen && active) active.issues = empty
        finish(tx, { status: 'reconciled', attemptId: tx.request.attemptId }, false)
        if (reopen) { recheck(); reconcileDrafts() }
      }
      return
    }
    if (tx.outcome !== 'accepted') return
    if (evidence?.cause) { enterRecovery(tx, evidence.cause); return }
    if (!freshTag) return
    if (evidence.values && tx.receipt?.canonical.every(({ value }, index) => {
      const adopted = evidence.values![index]
      return adopted === undefined && host.external || Object.is(adopted, value)
    })) {
      finish(tx, { status: 'committed', attemptId: tx.request.attemptId }, true)
    } else enterRecovery(tx, 'publication-mismatch')
  }

  function captureReceipt(tx: Transaction, canonical: unknown): GridEditAccepted | undefined {
    if (!Array.isArray(canonical) || canonical.length !== tx.request.changes.length) return undefined
    const positions = new Map<GridRowKey, Map<string, number>>()
    tx.request.changes.forEach(({ address }, index) => {
      let row = positions.get(address.rowKey)
      if (!row) positions.set(address.rowKey, row = new Map())
      row.set(address.columnKey, index)
    })
    const captured: GridEditAccepted['canonical'][number][] = new Array(canonical.length)
    for (const entry of canonical) {
      const address = entry && Object.getOwnPropertyDescriptor(entry, 'address')?.value
      const value = entry && Object.getOwnPropertyDescriptor(entry, 'value')
      const index = address && positions.get(address.rowKey)?.get(address.columnKey)
      if (typeof index !== 'number' || captured[index] || !value || !('value' in value) ||
          !canEditScalar(tx.columns[index], value.value)) return undefined
      captured[index] = Object.freeze({ address: tx.request.changes[index].address, value: value.value })
    }
    return Object.freeze({ status: 'accepted', canonical: Object.freeze(captured) })
  }

  function outcome(tx: Transaction, result: unknown, recovered = false) {
    if (!current(tx)) return
    try {
      const candidate = result as { status?: unknown; canonical?: unknown; reason?: Cause }
      const candidateStatus: unknown = candidate?.status
      if (tx.partial) {
        if (recovered && tx.phase === 'abandoned' && candidateStatus === 'partial-reconciled') {
          tx.outcome = 'partial-reconciled'
          verify(tx)
        }
        return
      }
      if (candidateStatus === 'accepted') {
        const receipt = captureReceipt(tx, candidate.canonical)
        if (!current(tx)) return
        if (host.external) tx.outcome = 'accepted'
        if (!receipt) { enterRecovery(tx, 'invalid-receipt'); return }
        tx.outcome = 'accepted'
        tx.receipt = receipt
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
        const evidence = tx.evidence
        if (evidence?.tagged && evidence.values && tx.request.changes.some((item, index) => {
          const adopted = evidence.values![index]
          return adopted !== undefined && !Object.is(adopted, item.originalValue)
        })) {
          enterRecovery(tx, 'unconfirmed')
          return
        }
        if (tx.request.mode === 'batch') {
          const issues = rejectBatch(tx, result)
          finish(tx, { status: 'rejected', attemptId: tx.request.attemptId, issues }, false)
          reconcileDrafts()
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
        if (candidate?.reason === 'partial-application') tx.partial = true
        enterRecovery(tx, candidate?.reason && causes.includes(candidate.reason) ? candidate.reason : 'unconfirmed')
      }
    } catch { enterRecovery(tx, 'invalid-receipt') }
  }

  function commit(): Promise<GridEditCommitResult> {
    return transact(Promise.resolve<GridEditCommitResult>(transaction ? status(transaction) : unavailable), () => {
      if (transaction) return Promise.resolve(status(transaction))
      if (batch) return Promise.resolve(stage())
      const editor = active
      if (!editor || !host.displayed(editor.address) || !host.column(editor.address.columnKey)?.visible ||
          retained.size >= recoveryCapacity || guardedCells >= batchCapacity) return Promise.resolve(unavailable)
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
      return dispatch([change(editor, proposed)], [column], [editor.address.rowKey], config,
        () => !!host.displayed(editor.address) && !!host.column(editor.address.columnKey)?.visible && unchanged(),
        retry && Object.is(retry.proposed, proposed) ? retry.id : undefined)
    })
  }

  function dispatch(changes: readonly GridCellChange[], columns: readonly EditingColumn[], affectedRows: readonly GridRowKey[],
    config: GridEditingOptions, admissible: () => boolean, logicalId?: string, previous?: Transaction): Promise<GridEditCommitResult> {
    const abort = new AbortController()
    const attemptId = `edit-${generation}-${++sequence}`
    const transactionId = logicalId ?? attemptId
    const token = Object.freeze({ transactionId, attemptId })
    const request = Object.freeze({ ...token, publicationToken: token, mode, scopeKey: config.scopeKey,
      changes: Object.freeze(changes), signal: abort.signal })
    let settle!: Transaction['settle']
    const promise = new Promise<GridEditCommitResult>(resolve => { settle = resolve })
    const tx: Transaction = { request, options: config, columns, affectedRows: Object.freeze(affectedRows), abort, settle,
      freshAfter: -1, phase: 'saving', outcome: 'indeterminate' }
    transaction = tx
    signalChange()
    if (previous && current(tx) && admissible()) previous.abort.abort()
    if (!current(tx) || !admissible()) {
      if (current(tx)) transaction = previous
      abort.abort()
      settle({ status: 'superseded', attemptId })
      signalChange()
      return promise
    }
    // Application notifications may synchronously change preconditions.
    invoke(tx)
    return promise
  }

  function invoke(tx: Transaction) {
    tx.timer = clock.set(() => transact(undefined, () => {
      if (!current(tx) || tx.phase !== 'saving') return
      enterRecovery(tx, 'timeout')
      tx.abort.abort()
    }), dispatchDeadline)
    let receipt
    allowPublication = true
    try { receipt = tx.options.onCommit(tx.request) }
    catch { receipt = { status: 'indeterminate', reason: 'transport' } }
    finally { allowPublication = false }
    const received = (result: unknown) => transact(undefined, () => {
      if (!current(tx) || tx.phase !== 'saving') return
      disarm(tx)
      outcome(tx, result)
    })
    void Promise.resolve(receipt).then(received, () => received({ status: 'indeterminate', reason: 'transport' }))
  }

  function checks(editor: Change, column: EditingColumn, proposed: Value, includeRow = true) {
    const observed = revision
    const schema = host.schema?.()
    const config = options
    const row = host.row(editor.address.rowKey)
    const parsed = parseEditorValue(column, proposed)
    if (!parsed.ok) return Object.freeze([issue(editor.address, parsed.code, parsed.message, 'rule')])
    const unloaded = row === null && !!remote
    const cached = unloaded ? remote?.get(editor.address.rowKey) : undefined
    if (unloaded && (column.editable !== true || config.rowVersion && cached?.versionRule !== config.rowVersion)) {
      return Object.freeze([issue(editor.address, 'dependency-unavailable', 'Load this row again before saving its changes.', 'rule')])
    }
    validating = true
    try {
      return validateEdit({
        editor: column, address: editor.address, original: editor.original, proposed,
        row, rules: column.rules, cell: column.validators, rowRules: includeRow ? config.rowValidators : undefined,
        hasColumn: key => host.hasColumn?.(key) ?? host.column(key) !== undefined,
        read: key => effectiveValue(editor.address.rowKey, row, key),
        readStaged: unloaded ? key => batch?.rows.get(editor.address.rowKey)?.get(key)?.proposed : undefined,
        retained: unloaded ? (rules, target) => {
          const dependencies = target.kind === 'cell' ? cached?.cells.get(editor.address.columnKey) : cached?.validation
          return dependencies && matchesDependencies(rules, dependencies, dependencyRevision) ? dependencies : undefined
        } : undefined,
        current: () => live && observed === revision && schema === host.schema?.() && config === options
      })
    } finally { validating = false }
  }

  function stage(): GridEditCommitResult {
    const editor = active
    const session = batch
    if (!editor || !session) return unavailable
    const { address } = editor
    const column = host.column(address.columnKey)
    if (!column?.visible || !host.displayed(address)) return unavailable
    const config = options
    const observed = revision
    const schema = host.schema?.()
    const unchanged = () => live && batch === session && active === editor &&
      revision === observed && host.schema?.() === schema && options === config
    recheck()
    if (!unchanged()) return unavailable
    if (editor.conflict) return { status: 'conflict', issues: editor.issues, conflicts: [editor.conflict] }
    const parsed = parseEditorValue(column, editor.raw)
    if (!parsed.ok) return invalid(editor, [issue(address, parsed.code, parsed.message, 'parse')])
    const proposed = parsed.value
    const prior = draft(address)
    const diverges = !Object.is(proposed, editor.original)
    if (diverges && !prior && session.entries.length >= batchCapacity) {
      return invalid(editor, [issue(address, 'batch-limit', 'Save or revert changes before adding more cells.', 'rule')])
    }
    const issues = diverges ? checks(editor, column, proposed) : empty
    if (!unchanged()) return unavailable
    if (diverges) {
      if (remote) {
        const row = host.row(address.rowKey)
        const validation = captureRemoteValidation(row, column.validators)
        if (!unchanged() || !captureRemoteRow(address.rowKey, row, config, unchanged)) return unavailable
        remote.setCell(address.rowKey, address.columnKey, validation)
      }
      setDraft(address, { address, original: editor.original, column, proposed, rowVersion: editor.rowVersion, issues })
    } else setDraft(address)
    session.issues = empty
    end('staged')
    return { status: diverges || prior ? 'staged' : 'no-changes' }
  }

  function commitBatch(): Promise<GridEditCommitResult> {
    const fallback = transaction ? status(transaction) : unavailable
    return transact(Promise.resolve<GridEditCommitResult>(fallback), () => {
      if (transaction) return Promise.resolve(status(transaction))
      const session = batch
      if (!session) return Promise.resolve(unavailable)
      if (active) {
        const result = stage()
        if (result.status !== 'staged' && result.status !== 'no-changes') return Promise.resolve(result)
      }
      if (!live || batch !== session) return Promise.resolve(unavailable)
      if (!session.entries.length) {
        closeBatch('committed')
        return Promise.resolve({ status: 'no-changes' })
      }
      if (retained.size >= recoveryCapacity || guardedCells + session.entries.length > batchCapacity) {
        const issues = Object.freeze([editingIssue({ kind: 'batch' }, 'recovery-limit',
          'Reconcile a previous save before saving this batch.', 'rule')])
        session.issues = issues
        signalChange('validation')
        return Promise.resolve({ status: 'invalid', issues, conflicts: empty })
      }
      const config = options
      const observed = revision
      const schema = host.schema?.()
      const unchanged = () => live && batch === session && revision === observed &&
        host.schema?.() === schema && options === config
      const changes: GridCellChange[] = []
      const columns: EditingColumn[] = []
      const issues: GridEditIssue[] = []
      const conflicts: GridEditConflict[] = []
      for (const cells of session.rows.values()) {
        let checkRow = true
        for (const staged of cells.values()) {
          const conflict = inspectDraft(staged, config)
          if (!unchanged()) return Promise.resolve(unavailable)
          if (conflict) {
            conflicts.push(conflict)
            setDraft(staged.address, { ...staged, conflict })
            continue
          }
          if (staged.conflict) setDraft(staged.address, { ...staged, conflict: undefined })
          const column = host.column(staged.address.columnKey)!
          const messages = checks(staged, column, staged.proposed, checkRow)
          if (!unchanged()) return Promise.resolve(unavailable)
          if (messages !== staged.issues) setDraft(staged.address, { ...staged, issues: messages, conflict: undefined })
          for (const message of messages) issues.push(message)
          changes.push(change({ ...staged, issues: messages }, staged.proposed))
          columns.push(column)
          checkRow = false
        }
      }
      if (conflicts.length) {
        const frozen = Object.freeze(conflicts)
        emit({ type: 'conflict', state: getState(), conflicts: frozen })
        return Promise.resolve({ status: 'conflict', issues: Object.freeze(issues), conflicts: frozen })
      }
      if (issues.length) {
        signalChange('validation')
        return Promise.resolve({ status: 'invalid', issues: Object.freeze(issues), conflicts: empty })
      }
      session.issues = empty
      return dispatch(changes, columns, [...session.rows.keys()], config, unchanged)
    })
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
    const tx = retained.get(publication.token?.transactionId)
    return tx?.request.publicationToken === publication.token ? tx : undefined
  }

  function publish(publication: GridEditPublication): boolean {
    const applicable = host.external ? publication?.kind === 'external' && !!publication.state
      : publication?.kind === 'local' && Array.isArray(publication.data)
    if (!live || host.blocked?.() || locked && !allowPublication || !applicable ||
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

  function adopted(publication?: GridEditPublication, authoritative = true) {
    if (!live) return
    const before = locked
    locked = true
    try {
      const latest = ++revision
      if (!authoritative) {
        if (transaction) transaction.evidence = undefined
        for (const tx of retained.values()) tx.evidence = undefined
        if (active) suspendEditor(active)
        return
      }
      const tagged = publication && find(publication)
      const transactions = transaction ? [transaction, ...retained.values()] : retained.values()
      for (const tx of transactions) {
        if (!current(tx) || latest !== revision) return
        const evidence: Evidence = { tagged: tagged === tx, revision: latest, sourceKnown: true }
        try {
          const values: (Value | undefined)[] | undefined = evidence.tagged ? new Array(tx.request.changes.length) : undefined
          for (let index = 0; index < tx.request.changes.length; index++) {
            const { address } = tx.request.changes[index]
            const row = host.row(address.rowKey)
            if (row === undefined) evidence.sourceKnown = false
            if (!compatible(tx.columns[index], host.column(address.columnKey))) evidence.cause = 'schema-changed'
            else if (row === null && host.external) evidence.absent = true
            else if (!row) evidence.cause ??= host.external ? 'publication-mismatch' : 'row-missing'
            else if (values) {
              const value = readValue(tx.columns[index], row, address.columnKey)
              if (isEditScalar(value)) values[index] = value
              else evidence.cause ??= 'publication-mismatch'
            }
            if (!current(tx) || latest !== revision) return
          }
          if (!evidence.cause) evidence.values = values
        } catch { evidence.cause = 'publication-mismatch' }
        if (!current(tx) || latest !== revision) return
        tx.evidence = evidence
        verify(tx)
      }
      if (latest === revision) {
        refreshRemoteDependencies(latest)
        if (latest !== revision || !live) return
        recheck()
        revalidate()
        reconcileDrafts()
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

  function canRetry(transactionId: string) {
    const tx = transaction
    return !!(live && tx && tx.request.transactionId === transactionId && tx.phase === 'recovery' &&
      tx.outcome === 'indeterminate' && !tx.partial && !tx.reconciliation && tx.options.allowIdempotentRetry &&
      tx.request.changes.every(({ address }, index) => compatible(tx.columns[index], host.column(address.columnKey))))
  }

  function recover(command: GridEditRecoveryCommand): Promise<GridEditCommitResult> {
    return transact(Promise.resolve<GridEditCommitResult>(unavailable), () => {
      const tx = transaction?.request.transactionId === command.transactionId ? transaction
        : retained.get(command.transactionId)
      if (!tx) return Promise.resolve(unavailable)
      if (tx.phase === 'saving') return Promise.resolve(status(tx))
      if (command.action === 'retry') {
        if (!canRetry(command.transactionId)) return Promise.resolve(status(tx))
        const observed = revision
        const schema = host.schema?.()
        return dispatch(tx.request.changes, tx.columns, tx.affectedRows, tx.options,
          () => live && observed === revision && schema === host.schema?.() && !host.blocked?.(),
          tx.request.transactionId, tx)
      }
      if (command.action === 'abandon') {
        if (tx.phase === 'abandoned') return Promise.resolve(status(tx))
        const reconciliation = tx.reconciliation
        releaseReconciliation(tx, { status: 'superseded', attemptId: tx.request.attemptId })
        disarm(tx)
        tx.phase = 'abandoned'
        tx.freshAfter = revision
        retained.set(tx.request.transactionId, tx)
        for (const key of tx.affectedRows) guarded.set(key, tx)
        guardedCells += tx.request.changes.length
        transaction = undefined
        const result = status(tx)
        if (tx.request.mode === 'batch') closeBatch('discarded')
        else end('cancelled')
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
        const target = resolve(address, draft(address)?.proposed, column)
        return !!target?.column.visible && target.eligible
      } catch { return false }
    }),
    setInput, present: () => live ? active : null, draft, canRetry,
    reviewChanges: (offset, limit) => batch?.entries.slice(offset, offset + limit)
      .map(staged => change(staged, staged.proposed)) ?? empty,
    configure(next) {
      const previousRules = options.rowValidators
      if (!Object.is(options.scopeKey, next.scopeKey)) {
        this.dispose()
        return
      }
      const rulesChanged = !sameRowRules(previousRules, next.rowValidators)
      if (next.mode === options.mode && !rulesChanged && options.rowVersion === next.rowVersion && options.onCommit === next.onCommit &&
          options.onReconcile === next.onReconcile && options.allowIdempotentRetry === next.allowIdempotentRetry) return
      options = captureOptions(next)
      applyRequestedMode()
      this.recheck()
      if (rulesChanged) transact(undefined, revalidate)
      if (batch && !locked) signalChange()
    },
    recheck() {
      transact(undefined, () => {
        recheck()
        if (transaction) verify(transaction)
        else if (batch && lastCheckedSchema !== host.schema?.()) {
          lastCheckedSchema = host.schema?.()
          reconcileDrafts()
        }
      })
    },
    adopted, publish, recover, commitEdit: commit, commitBatch,
    beginBatch: () => transact(false, () => {
      if (mode !== 'batch' || batch || active || transaction) return false
      batch = { rows: new Map(), entries: [], issues: empty, conflictCount: 0 }
      emit({ type: 'batch', action: 'opened' })
      return live && !!batch
    }),
    discardBatch: () => transact(false, () => {
      if (!batch || transaction) return false
      closeBatch('discarded')
      return true
    }),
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
    getPendingChanges: () => batch ? Object.freeze(batch.entries.map(staged => change(staged, staged.proposed))) :
      active?.proposed === undefined ? empty : Object.freeze([change(active, active.proposed)]),
    revertChange: address => transact(false, () => {
      if (batch) {
        if (transaction || !draft(address)) return false
        setDraft(address)
        batch.issues = empty
        if (active && sameEditAddress(active.address, address)) end('cancelled')
        else signalChange('change', address)
        return true
      }
      if (!active || transaction || !sameEditAddress(address, active.address)) return false
      end('cancelled')
      return true
    }),
    resolveConflict: (address, action) => transact(false, () => {
      if (batch && draft(address)) return resolveBatchConflict(address, action)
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
      batch = undefined
      remote?.clear()
      const transactions = transaction ? [transaction, ...retained.values()] : [...retained.values()]
      transaction = undefined
      guarded.clear()
      retained.clear()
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
