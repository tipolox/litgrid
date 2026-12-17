import type {
  GridBuiltInEditor, GridEditAddress, GridEditCellValidationContext, GridEditIssue, GridEditMessage,
  GridEditRules, GridEditTarget, GridEditValidationContext, GridEditValidators, GridSelectValue, GridValidationValue
} from './types.js'

type ParseResult = { ok: true; value: GridSelectValue } | { ok: false; code: string; message: string }
const numeric = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/
const calendar = /^(\d{4})-(\d{2})-(\d{2})$/
const maxSnapshotDepth = 16
const maxSnapshotEntries = 2048
const maxSnapshotCharacters = 65536
const empty = Object.freeze([]) as readonly never[]

export function isEditScalar(value: unknown): value is GridSelectValue {
  return value === null || typeof value === 'string' || typeof value === 'boolean' ||
    typeof value === 'number' && Number.isFinite(value)
}

function calendarDate(value: string): boolean {
  const parts = calendar.exec(value)
  if (!parts || parts[0] !== value) return false
  const year = Number(parts[1])
  const month = Number(parts[2])
  const day = Number(parts[3])
  if (year === 0 || month < 1 || month > 12 || day < 1) return false
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)
  const days = month === 2 ? (leap ? 29 : 28) : [4, 6, 9, 11].includes(month) ? 30 : 31
  return day <= days
}

export function parseEditorValue(editor: GridBuiltInEditor, raw: unknown): ParseResult {
  if (editor.kind === 'text') {
    return typeof raw === 'string' || raw === null ? { ok: true, value: raw }
      : { ok: false, code: 'text', message: 'Enter text.' }
  }
  if (editor.kind === 'select') {
    return isEditScalar(raw) && editor.options.some(option => Object.is(option.value, raw))
      ? { ok: true, value: raw } : { ok: false, code: 'option', message: 'Choose an available option.' }
  }
  if (editor.nullable && (raw === null || (raw === '' && editor.kind !== 'checkbox'))) return { ok: true, value: null }
  if (editor.kind === 'checkbox') {
    return typeof raw === 'boolean' ? { ok: true, value: raw }
      : { ok: false, code: 'boolean', message: 'Choose a check state.' }
  }
  if (editor.kind === 'number') {
    const parsed = typeof raw === 'number' ? raw : typeof raw === 'string' &&
      numeric.exec(raw)?.[0] === raw ? Number(raw) : NaN
    return Number.isFinite(parsed) ? { ok: true, value: parsed }
      : { ok: false, code: 'number', message: 'Enter a finite number.' }
  }
  return typeof raw === 'string' && calendarDate(raw) ? { ok: true, value: raw }
    : { ok: false, code: 'date', message: 'Enter a valid date in YYYY-MM-DD format.' }
}

export function canEditScalar(editor: GridBuiltInEditor, value: unknown): value is GridSelectValue {
  return editor.kind === 'select' ? isEditScalar(value) : parseEditorValue(editor, value).ok &&
    (value === null || typeof value === (editor.kind === 'checkbox' ? 'boolean' : editor.kind === 'number' ? 'number' : 'string'))
}

export function editingIssue(target: GridEditTarget, code: string, message: string, source: GridEditIssue['source']): GridEditIssue {
  return Object.freeze({ target: Object.freeze(target), code, message, source })
}

function builtInRules(editor: GridBuiltInEditor, rules: GridEditRules, value: GridSelectValue): GridEditMessage | undefined {
  if (rules.required && (value === null || typeof value === 'string' && !value.trim())) {
    return { code: 'required', message: 'Enter a value.' }
  }
  if (value === null) return undefined
  const compare = (limit: unknown): number => {
    if (typeof value === 'number' && typeof limit === 'number' && Number.isFinite(limit)) return value - limit
    if (editor.kind === 'date' && typeof value === 'string' && typeof limit === 'string' && calendarDate(limit)) {
      return value === limit ? 0 : value < limit ? -1 : 1
    }
    return 0
  }
  if (compare(rules.min) < 0) return { code: 'min', message: `Enter a value of at least ${rules.min}.` }
  if (compare(rules.max) > 0) return { code: 'max', message: `Enter a value no greater than ${rules.max}.` }
  if (typeof value === 'string' && (rules.minLength !== undefined || rules.maxLength !== undefined)) {
    let length = 0
    for (const _ of value) length++
    if (rules.minLength !== undefined && length < rules.minLength) return { code: 'min-length', message: `Enter at least ${rules.minLength} characters.` }
    if (rules.maxLength !== undefined && length > rules.maxLength) return { code: 'max-length', message: `Enter no more than ${rules.maxLength} characters.` }
  }
  return undefined
}

function snapshotter() {
  let remaining = maxSnapshotEntries
  let characters = maxSnapshotCharacters
  const open = new Set<object>()
  function copy(input: unknown, depth = 0): GridValidationValue {
    if (--remaining < 0 || depth > maxSnapshotDepth) throw TypeError('Snapshot limit')
    if (typeof input === 'string' && (characters -= input.length) < 0) throw TypeError('Snapshot text limit')
    if (input === undefined || isEditScalar(input)) return input
    if (!input || typeof input !== 'object' || open.has(input)) throw TypeError('Unsupported snapshot value')
    open.add(input)
    try {
      if (Array.isArray(input)) {
        if (input.length > remaining || Reflect.ownKeys(input).length > input.length + 1) throw TypeError('Unsupported snapshot array')
        const output: GridValidationValue[] = []
        for (let index = 0; index < input.length; index++) {
          const property = Object.getOwnPropertyDescriptor(input, String(index))
          if (!property || !('value' in property)) throw TypeError('Invalid snapshot array item')
          output.push(copy(property.value, depth + 1))
        }
        return Object.freeze(output)
      }
      const prototype = Object.getPrototypeOf(input)
      if (prototype !== null && prototype !== Object.prototype) throw TypeError('Unsupported snapshot record')
      const result: Record<string, GridValidationValue> = Object.create(null)
      for (const key of Reflect.ownKeys(input)) {
        const property = Object.getOwnPropertyDescriptor(input, key)
        if (typeof key !== 'string' || !property || !('value' in property) || (characters -= key.length) < 0) {
          throw TypeError('Unsupported snapshot property')
        }
        result[key] = copy(property.value, depth + 1)
      }
      return Object.freeze(result)
    } finally { open.delete(input) }
  }
  return { copy, size: () => ({ entries: maxSnapshotEntries - remaining, characters: maxSnapshotCharacters - characters }) }
}

export type ValidatorProjection = Pick<GridEditValidators<GridEditValidationContext>, 'columns' | 'project'>
export type RetainedDependencies = Readonly<{
  columns: readonly string[]
  revisions: readonly unknown[]
  project?: ValidatorProjection['project']
  values: ReadonlyMap<string, GridValidationValue>
  fields?: GridValidationValue
  entries: number
  characters: number
}>

export function captureDependencies(rules: ValidatorProjection, row: unknown, read: (key: string) => unknown,
  revision: (key: string) => unknown): RetainedDependencies {
  const snapshot = snapshotter()
  if ((rules.columns?.length ?? 0) > maxSnapshotEntries) throw TypeError('Too many validation dependencies')
  const columns = (rules.columns ?? empty).slice()
  const values = new Map<string, GridValidationValue>()
  for (const key of columns) if (!values.has(key)) {
    snapshot.copy(key)
    values.set(key, snapshot.copy(read(key)))
  }
  const fields = rules.project ? snapshot.copy(rules.project(row)) : undefined
  return { columns, revisions: columns.map(revision), project: rules.project, values, fields, ...snapshot.size() }
}

export function matchesDependencies(rules: ValidatorProjection, retained: RetainedDependencies, revision: (key: string) => unknown) {
  const columns = rules.columns ?? empty
  return rules.project === retained.project && retained.columns.length === columns.length &&
    columns.every((key, index) => key === retained.columns[index] && Object.is(revision(key), retained.revisions[index]))
}

type Validation = {
  editor: GridBuiltInEditor
  address: GridEditAddress
  original: GridSelectValue
  proposed: GridSelectValue
  row: unknown
  rules?: GridEditRules
  cell?: GridEditValidators<GridEditCellValidationContext>
  rowRules?: GridEditValidators<GridEditValidationContext>
  hasColumn(key: string): boolean
  read(key: string): unknown
  readStaged?(key: string): GridSelectValue | undefined
  retained?(rules: ValidatorProjection, target: GridEditTarget): RetainedDependencies | undefined
  current?(): boolean
}

export function validateEdit(input: Validation): readonly GridEditIssue[] {
  const cellTarget: GridEditTarget = { kind: 'cell', address: input.address }
  if (input.rules) {
    const message = builtInRules(input.editor, input.rules, input.proposed)
    if (message) return Object.freeze([editingIssue(cellTarget, message.code, message.message, 'rule')])
  }
  if (!input.cell?.sync?.length && !input.rowRules?.sync?.length) return empty
  const issues: GridEditIssue[] = []
  function run<T extends GridEditValidationContext>(
    rules: GridEditValidators<T> | undefined, target: GridEditTarget, context: (common: GridEditValidationContext) => T
  ) {
    if (!rules?.sync?.length) return
    if (input.current?.() === false) return
    try {
      const retained = input.retained?.(rules, target)
      if (input.retained && (rules.columns?.length || rules.project) && !retained) {
        issues.push(editingIssue(target, 'dependency-unavailable', 'Load this row again to validate its changes.', 'rule'))
        return
      }
      const { copy: snapshot } = snapshotter()
      const values = new Map<string, GridValidationValue>()
      if (target.kind === 'cell') values.set(input.address.columnKey, snapshot(input.proposed))
      for (const key of rules.columns ?? empty) {
        if (typeof key !== 'string' || !input.hasColumn(key)) throw TypeError('Unknown validation dependency')
        if (values.has(key)) continue
        if (key === input.address.columnKey) values.set(key, snapshot(input.proposed))
        else if (retained) {
          const staged = input.readStaged?.(key)
          values.set(key, snapshot(staged !== undefined ? staged : retained.values.get(key)))
        } else values.set(key, snapshot(input.read(key)))
      }
      const fields = rules.project ? snapshot(retained ? retained.fields : rules.project(input.row)) : undefined
      const getValue = (key: string) => {
        if (!values.has(key)) throw TypeError('Undeclared validation dependency')
        return values.get(key)
      }
      const captured = Object.freeze(context({ rowKey: input.address.rowKey, getValue, fields }))
      for (const validator of rules.sync) {
        if (input.current?.() === false) return
        const result: unknown = validator(captured)
        if (result === undefined) continue
        if (!Array.isArray(result) || result.length > maxSnapshotEntries) {
          if (result instanceof Promise) void result.catch(() => {})
          throw TypeError('Invalid validation result')
        }
        for (const item of result) {
          if (!item || typeof item.code !== 'string' || !item.code.trim() || typeof item.message !== 'string' ||
              !item.message.trim() || item.columnKey !== undefined &&
              (typeof item.columnKey !== 'string' || !input.hasColumn(item.columnKey))) throw TypeError('Invalid validation message')
          const affected: GridEditTarget = item.columnKey === undefined ? target : {
            kind: 'cell', address: Object.freeze({ rowKey: input.address.rowKey, columnKey: item.columnKey })
          }
          issues.push(editingIssue(affected, item.code, item.message, 'validator'))
        }
      }
    } catch {
      issues.push(editingIssue(target, 'validation-failed', 'This value could not be validated.', 'validator'))
    }
  }
  run(input.cell, cellTarget, common => ({
    ...common, address: input.address, originalValue: input.original, proposedValue: input.proposed
  }))
  run(input.rowRules, { kind: 'row', rowKey: input.address.rowKey }, common => common)
  return Object.freeze(issues)
}
