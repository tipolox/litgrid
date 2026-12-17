import type { GridRowKey } from '../../model/GridState.js'
import type { GridEditAddress, GridEditIssue, GridValidationValue } from './types.js'
import { editingIssue, validationFailure, validationFeedback, type AsyncValidationPlan } from './validation.js'
import type { GridValidationPool } from './validationPool.js'

type CapturedPlan = Omit<AsyncValidationPlan, 'launch'>
type Entry = {
  plan: CapturedPlan
  current: () => boolean
  active: boolean
  pending: number
  issues: readonly GridEditIssue[]
  feedbackCharacters: number
  truncated?: boolean
  launch?: AsyncValidationPlan['launch']
  jobs: Array<ReturnType<GridValidationPool['enqueue']>>
}
type Row = {
  first?: Entry
  cells?: Map<string, Entry>
  row?: Entry
  dependents?: Map<string, Set<Entry>>
}
const snapshotBudget = 8 * 1024 * 1024
const feedbackBudget = 1_048_576
const empty = Object.freeze([]) as readonly GridEditIssue[]

function equalValue(a: GridValidationValue, b: GridValidationValue): boolean {
  if (Object.is(a, b)) return true
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false
  const keys = Object.keys(a)
  return keys.length === Object.keys(b).length && keys.every(key => Object.hasOwn(b, key) &&
    equalValue((a as Record<string, GridValidationValue>)[key], (b as Record<string, GridValidationValue>)[key]))
}

function samePlan(a: CapturedPlan, b: CapturedPlan): boolean {
  const left = a.snapshot
  const right = b.snapshot
  if (!Object.is(left.original, right.original) || !Object.is(left.proposed, right.proposed) ||
      a.rules.length !== b.rules.length || a.rules.some((rule, index) => rule !== b.rules[index]) ||
      left.values.size !== right.values.size || !equalValue(left.fields, right.fields)) return false
  for (const [column, value] of left.values) {
    if (!right.values.has(column) || !equalValue(value, right.values.get(column))) return false
  }
  return true
}

function columnOf(plan: CapturedPlan) {
  return plan.target.kind === 'cell' ? plan.target.address.columnKey : undefined
}

function cellFor(row: Row | undefined, column: string) {
  return row?.first && columnOf(row.first.plan) === column ? row.first : row?.cells?.get(column)
}

function* rowEntries(row: Row) {
  if (row.row) yield row.row
  if (row.first) yield row.first
  if (row.cells) yield* row.cells.values()
}

export function createAsyncValidation(pool: GridValidationPool, hasColumn: (key: string) => boolean,
  notify: (plan: CapturedPlan) => void) {
  const rows = new Map<GridRowKey, Row>()
  let pending = 0
  let retained = 0
  let feedbackCharacters = 0
  let invalid = 0

  function remove(entry: Entry) {
    if (!entry.active) return
    entry.active = false
    retained -= entry.plan.size
    feedbackCharacters -= entry.feedbackCharacters
    if (entry.issues.length) invalid--
    if (entry.pending) pending--
    const row = rows.get(entry.plan.rowKey)!
    const column = columnOf(entry.plan)
    if (column === undefined) row.row = undefined
    else if (row.first === entry) {
      const next = row.cells?.entries().next().value
      row.first = next?.[1]
      if (next) row.cells?.delete(next[0])
    } else row.cells?.delete(column)
    if (row.dependents) for (const key of entry.plan.snapshot.values.keys()) {
      const entries = row.dependents.get(key)
      entries?.delete(entry)
      if (!entries?.size) row.dependents.delete(key)
    }
    if (!row.row && !row.first) rows.delete(entry.plan.rowKey)
    entry.launch = undefined
    for (const job of entry.jobs) if (job) pool.cancel(job)
    entry.jobs.length = 0
  }

  function index(map: Map<string, Set<Entry>>, entry: Entry) {
    const column = columnOf(entry.plan)
    for (const dependency of entry.plan.snapshot.values.keys()) {
      if (dependency === column) continue
      let entries = map.get(dependency)
      if (!entries) map.set(dependency, entries = new Set())
      entries.add(entry)
    }
  }

  function insert(entry: Entry, column: string | undefined) {
    let row = rows.get(entry.plan.rowKey)
    if (!row) rows.set(entry.plan.rowKey, row = {})
    if (column === undefined) row.row = entry
    else if (!row.first) row.first = entry
    else (row.cells ??= new Map()).set(column, entry)
    if (row.dependents) index(row.dependents, entry)
    else if ((row.cells?.size ?? 0) >= 3) {
      row.dependents = new Map()
      for (const current of rowEntries(row)) index(row.dependents, current)
    }
    retained += entry.plan.size
    pending++
  }

  function start(entry: Entry, index: number, signal: AbortSignal) {
    return entry.active && entry.current() ? entry.launch?.(index, signal) : undefined
  }

  function complete(entry: Entry, index: number, value: unknown, failed: boolean) {
    if (!entry.active) return
    if (!entry.current()) { remove(entry); return }
    const captured = entry.plan
    let feedback: readonly GridEditIssue[]
    try { feedback = failed ? [validationFailure(captured.target)] : validationFeedback(value, captured.target, captured.rowKey, hasColumn) }
    catch { feedback = [validationFailure(captured.target)] }
    if (!entry.active || !entry.current()) return
    const characters = feedback.reduce((sum, issue) => sum + issue.code.length + issue.message.length, 0)
    if (feedbackCharacters + characters <= feedbackBudget) {
      entry.feedbackCharacters += characters
      feedbackCharacters += characters
    } else {
      feedback = entry.truncated ? empty : [validationFailure(captured.target)]
      entry.truncated = true
    }
    if (feedback.length) {
      if (entry.issues.length) entry.issues = Object.freeze([...entry.issues, ...feedback])
      else { invalid++; entry.issues = feedback }
    }
    entry.jobs[index] = undefined
    if (!--entry.pending) {
      pending--
      entry.launch = undefined
      entry.jobs.length = 0
    }
    notify(captured)
  }

  function apply(plan: AsyncValidationPlan, current: () => boolean): Entry | GridEditIssue | undefined {
    const column = columnOf(plan)
    const row = rows.get(plan.rowKey)
    const previous = column === undefined ? row?.row : cellFor(row, column)
    if (previous && samePlan(previous.plan, plan)) {
      previous.current = current
      return previous
    }
    if (previous) remove(previous)
    if (!current()) return undefined
    const capacity = () => editingIssue(plan.target, 'validation-capacity',
      'Validation capacity was reached. Revert some changes and try again.', 'validator')
    if (retained + plan.size > snapshotBudget) return capacity()
    const { launch, ...captured } = plan
    const entry: Entry = { plan: captured, current, active: true, pending: plan.rules.length, issues: empty, feedbackCharacters: 0,
      launch, jobs: new Array(plan.rules.length) }
    insert(entry, column)
    for (let index = 0; index < plan.rules.length; index++) {
      const job = pool.enqueue(entry, index, start, complete)
      if (!job) {
        remove(entry)
        return capacity()
      }
      entry.jobs[index] = job
    }
    return entry
  }

  return {
    apply,
    pending: () => pending > 0,
    invalid: () => invalid > 0,
    has: (rowKey: GridRowKey, columnKey?: string) => {
      const row = rows.get(rowKey)
      return !!(columnKey === undefined ? row?.row : cellFor(row, columnKey))
    },
    view(address: GridEditAddress) {
      const row = rows.get(address.rowKey)
      const cell = cellFor(row, address.columnKey)
      const rowRules = row?.row
      const cellCurrent = cell?.current() ? cell : undefined
      const rowCurrent = rowRules?.current() ? rowRules : undefined
      const result = [...cellCurrent?.issues ?? empty, ...rowCurrent?.issues ?? empty]
      return { checked: !!(cellCurrent || rowCurrent), pending: !!(cellCurrent?.pending || rowCurrent?.pending),
        issues: result.length ? Object.freeze(result) : empty }
    },
    invalidate(address: GridEditAddress, emptyRow = false) {
      const row = rows.get(address.rowKey)
      if (!row) return false
      const cell = cellFor(row, address.columnKey)
      const dependents = row.dependents ? Array.from(row.dependents.get(address.columnKey) ?? []) :
        Array.from(rowEntries(row)).filter(entry => entry.plan.snapshot.values.has(address.columnKey))
      const rowRules = row.row
      if (cell) remove(cell)
      for (const entry of dependents) remove(entry)
      if (emptyRow && rowRules) remove(rowRules)
      return !!(cell || dependents.length || emptyRow && rowRules)
    },
    clearCell(address: GridEditAddress, includeRow: boolean) {
      const row = rows.get(address.rowKey)
      const cell = cellFor(row, address.columnKey)
      const rowRules = row?.row
      if (cell) remove(cell)
      if (includeRow && rowRules) remove(rowRules)
    },
    clearRow(rowKey: GridRowKey) {
      const row = rows.get(rowKey)?.row
      if (row) remove(row)
    },
    clear() {
      for (const row of rows.values()) {
        for (const entry of Array.from(rowEntries(row))) remove(entry)
      }
    }
  }
}
