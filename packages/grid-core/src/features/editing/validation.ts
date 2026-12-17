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
const emptyValues: ReadonlyMap<string, GridValidationValue> = new Map()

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
      const keys = Reflect.ownKeys(input)
      if (keys.length > remaining) throw TypeError('Snapshot limit')
      for (const key of keys) {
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
  prepare?(plan: AsyncValidationPlan): void
}

type ValidationTarget = Extract<GridEditTarget, { kind: 'cell' | 'row' }>
interface ValidationValues extends Iterable<[string, GridValidationValue]> {
  readonly size: number
  get(key: string): GridValidationValue
  has(key: string): boolean
  keys(): Iterable<string>
}
class SingleDependency implements ValidationValues {
  readonly size = 1
  constructor(private readonly key: string, private readonly value: GridValidationValue) {}
  has(key: string) { return this.key === key }
  get(key: string) { return this.has(key) ? this.value : undefined }
  *keys() { yield this.key }
  *[Symbol.iterator](): Generator<[string, GridValidationValue]> { yield [this.key, this.value] }
}

type ContextValues = {
  readonly values: ValidationValues
  readonly fields?: GridValidationValue
  readonly original?: GridSelectValue
  readonly proposed?: GridSelectValue
  readonly ownColumn?: string
}
export type AsyncValidationPlan = Readonly<{
  target: ValidationTarget
  rowKey: GridEditAddress['rowKey']
  snapshot: ContextValues
  rules: readonly unknown[]
  size: number
  launch(index: number, signal: AbortSignal): unknown
}>

function contextFor<T extends GridEditValidationContext>(rowKey: GridEditAddress['rowKey'], snapshot: ContextValues,
  extend: (common: GridEditValidationContext) => T) {
  let undeclared = false
  const context = Object.freeze(extend({ rowKey, fields: snapshot.fields, getValue(key) {
    if (typeof key === 'string' && key === snapshot.ownColumn) return snapshot.proposed
    if (!snapshot.values.has(key)) {
      undeclared = true
      throw TypeError('Undeclared validation dependency')
    }
    return snapshot.values.get(key)
  } }))
  return { context, checked(result: unknown) {
    if (undeclared) throw TypeError('Undeclared validation dependency')
    return result
  } }
}

function extendContext<T extends GridEditValidationContext>(
  address?: GridEditAddress, originalValue?: GridSelectValue, proposedValue?: GridSelectValue
) {
  return (common: GridEditValidationContext) =>
    (address ? { ...common, address, originalValue, proposedValue } : common) as T
}

export function validationFailure(target: ValidationTarget): GridEditIssue {
  return editingIssue(target, 'validation-failed', 'This value could not be validated.', 'validator')
}

export function validationFeedback(result: unknown, target: ValidationTarget, rowKey: GridEditAddress['rowKey'],
  hasColumn: (key: string) => boolean): readonly GridEditIssue[] {
  if (result === undefined) return empty
  if (!Array.isArray(result) || result.length > maxSnapshotEntries) throw TypeError('Invalid validation result')
  const issues: GridEditIssue[] = []
  let textLength = 0
  for (const item of result) {
    const code = item && Object.getOwnPropertyDescriptor(item, 'code')?.value
    const message = item && Object.getOwnPropertyDescriptor(item, 'message')?.value
    const column = item && Object.getOwnPropertyDescriptor(item, 'columnKey')
    const columnKey = column?.value
    if (typeof code !== 'string' || !code.trim() || typeof message !== 'string' || !message.trim() ||
        (textLength += code.length + message.length) > maxSnapshotCharacters ||
        column && !('value' in column) || columnKey !== undefined && (typeof columnKey !== 'string' || !hasColumn(columnKey))) {
      throw TypeError('Invalid validation message')
    }
    const affected: GridEditTarget = columnKey === undefined ? target :
      { kind: 'cell', address: Object.freeze({ rowKey, columnKey }) }
    issues.push(editingIssue(affected, code, message, 'validator'))
  }
  return Object.freeze(issues)
}

function prepareAsync<T extends GridEditValidationContext>(
  target: ValidationTarget, rowKey: GridEditAddress['rowKey'], snapshot: ContextValues,
  validators: NonNullable<GridEditValidators<T>['async']>, extend: (common: GridEditValidationContext) => T, size: number
): AsyncValidationPlan {
  const rules = validators.slice()
  return { target, rowKey, snapshot, rules, size, launch(index, signal) {
    const captured = contextFor(rowKey, snapshot, extend)
    return Promise.resolve(rules[index](captured.context, signal)).then(captured.checked)
  } }
}

export function validateEdit(input: Validation): readonly GridEditIssue[] {
  const cellTarget = Object.freeze({ kind: 'cell', address: input.address } as const)
  if (input.rules) {
    const message = builtInRules(input.editor, input.rules, input.proposed)
    if (message) return Object.freeze([editingIssue(cellTarget, message.code, message.message, 'rule')])
  }
  if (!input.cell?.sync?.length && !input.rowRules?.sync?.length &&
      !(input.prepare && (input.cell?.async?.length || input.rowRules?.async?.length))) return empty
  const issues: GridEditIssue[] = []
  let plans: AsyncValidationPlan[] | undefined
  function run<T extends GridEditValidationContext>(
    rules: GridEditValidators<T> | undefined, target: ValidationTarget
  ) {
    const asyncRules = input.prepare ? rules?.async : undefined
    if (!rules?.sync?.length && !asyncRules?.length) return
    if (input.current?.() === false) return
    try {
      if (asyncRules && asyncRules.length > 32) throw TypeError('Too many asynchronous validation rules')
      if ((rules!.columns?.length ?? 0) > maxSnapshotEntries) throw TypeError('Too many validation dependencies')
      const retained = input.retained?.(rules!, target)
      if (input.retained && (rules!.columns?.length || rules!.project) && !retained) {
        issues.push(editingIssue(target, 'dependency-unavailable', 'Load this row again to validate its changes.', 'rule'))
        return
      }
      const { copy: snapshot, size } = snapshotter()
      const ownColumn = target.kind === 'cell' ? input.address.columnKey : undefined
      let values: Map<string, GridValidationValue> | undefined
      let single: SingleDependency | undefined
      for (const key of rules!.columns ?? empty) {
        if (typeof key !== 'string' || !input.hasColumn(key)) throw TypeError('Unknown validation dependency')
        if (ownColumn === key || values?.has(key) || single?.has(key)) continue
        const staged = retained ? input.readStaged?.(key) : undefined
        const value = snapshot(key === input.address.columnKey ? input.proposed : retained ?
          staged !== undefined ? staged : retained.values.get(key) : input.read(key))
        if (values) values.set(key, value)
        else if (single) {
          values = new Map(single)
          values.set(key, value)
        } else single = new SingleDependency(key, value)
      }
      const fields = rules!.project ? snapshot(retained ? retained.fields : rules!.project(input.row)) : undefined
      const original = target.kind === 'cell' ? snapshot(input.original) as GridSelectValue : undefined
      const proposed = target.kind === 'cell' ? snapshot(input.proposed) as GridSelectValue : undefined
      const address = target.kind === 'cell' ? target.address : undefined
      const rowKey = input.address.rowKey
      const detached: ContextValues = { values: values ?? single ?? emptyValues, fields, original, proposed, ownColumn }
      const extend = extendContext<T>(address, original, proposed)
      for (const validator of rules!.sync ?? empty) {
        if (input.current?.() === false) return
        const captured = contextFor(rowKey, detached, extend)
        const result: unknown = validator(captured.context)
        if (result && typeof result === 'object' && !Array.isArray(result)) void Promise.resolve(result).catch(() => {})
        for (const issue of validationFeedback(captured.checked(result), target, rowKey, input.hasColumn)) issues.push(issue)
      }
      if (asyncRules?.length) {
        const { entries, characters } = size()
        plans ??= []
        plans.push(prepareAsync(target, rowKey, detached, asyncRules, extend, entries * 48 + characters * 2))
      }
    } catch {
      issues.push(validationFailure(target))
    }
  }
  run(input.cell, cellTarget)
  run(input.rowRules, Object.freeze({ kind: 'row', rowKey: input.address.rowKey }))
  if (issues.length) return Object.freeze(issues)
  if (plans && input.current?.() !== false) for (const plan of plans) input.prepare?.(plan)
  return empty
}
