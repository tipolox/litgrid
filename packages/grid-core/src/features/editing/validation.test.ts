import { describe, expect, it, vi } from 'vitest'
import { createEditingController, type EditingColumn } from './controller.js'
import { parseEditorValue, validateEdit } from './validation.js'
import type { GridBuiltInEditor, GridEditCellValidationContext, GridEditMessage, GridEditValidationContext } from './types.js'

describe('built-in editor inputs', () => {
  it.each([
    ['12junk'], ['1e'], ['1,000'], [' 1'], ['1\n'], ['0x12'], ['.'], [''], ['Infinity'], [Infinity], [NaN], [null]
  ])('rejects the whole numeric input %j', raw => {
    expect(parseEditorValue({ kind: 'number' }, raw).ok).toBe(false)
  })

  it('preserves zero, false and explicit null while distinguishing empty text', () => {
    expect(parseEditorValue({ kind: 'text' }, '')).toEqual({ ok: true, value: '' })
    expect(parseEditorValue({ kind: 'number' }, '0')).toEqual({ ok: true, value: 0 })
    expect(parseEditorValue({ kind: 'number' }, '-.25e2')).toEqual({ ok: true, value: -25 })
    expect(parseEditorValue({ kind: 'number', nullable: true }, '')).toEqual({ ok: true, value: null })
    expect(parseEditorValue({ kind: 'checkbox', nullable: true }, null)).toEqual({ ok: true, value: null })
    expect(parseEditorValue({ kind: 'checkbox' }, false)).toEqual({ ok: true, value: false })
    expect(parseEditorValue({ kind: 'checkbox' }, 'false').ok).toBe(false)
  })

  it('preserves calendar dates without using timezone conversion', () => {
    expect(parseEditorValue({ kind: 'date' }, '2000-02-29')).toEqual({ ok: true, value: '2000-02-29' })
    for (const raw of ['1900-02-29', '2027-04-31', '0000-01-01', '2024-4-01', '2024-01-01T00:00:00Z', '2026-01-01\n']) {
      expect(parseEditorValue({ kind: 'date', nullable: true }, raw).ok).toBe(false)
    }
    expect(parseEditorValue({ kind: 'date', nullable: true }, '')).toEqual({ ok: true, value: null })
  })

  it('matches select values by typed identity and rejects unavailable values', () => {
    const editor: GridBuiltInEditor = { kind: 'select', options: [
      { value: '0', label: 'Text zero' }, { value: 0, label: 'Number zero' }, { value: null, label: 'None' }
    ] }
    for (const raw of ['0', 0, null]) expect(parseEditorValue(editor, raw)).toEqual({ ok: true, value: raw })
    expect(parseEditorValue(editor, false).ok).toBe(false)
    expect(parseEditorValue(editor, NaN).ok).toBe(false)
  })
})

const address = Object.freeze({ rowKey: 1, columnKey: 'stock' })
const row = { id: 1, stock: 2, limit: 5, details: { region: ['APAC'] } }
const fixture = {
  editor: { kind: 'number' } as const, address, original: 2, proposed: 7, row,
  hasColumn: (key: string) => ['stock', 'limit'].includes(key),
  read: (key: string) => Reflect.get(row, key)
}

describe('synchronous editing validation', () => {
  it('runs built-in rules before the callbacks and counts string code points', () => {
    const validator = vi.fn()
    expect(validateEdit({ ...fixture, rules: { max: 5 }, cell: { sync: [validator] } })[0].code).toBe('max')
    expect(validator).not.toHaveBeenCalled()
    expect(validateEdit({ ...fixture, editor: { kind: 'text' }, proposed: '😀', rules: { minLength: 2 } })[0].code).toBe('min-length')
    expect(validateEdit({ ...fixture, editor: { kind: 'text' }, proposed: '  ', rules: { required: true } })[0].code).toBe('required')
    expect(validateEdit({ ...fixture, editor: { kind: 'checkbox' }, proposed: false, rules: { required: true } })).toEqual([])
    expect(validateEdit({ ...fixture, editor: { kind: 'date' }, proposed: '2026-12-05', rules: { min: '2026-12-06' } })[0].code).toBe('min')
  })

  it('provides detached frozen projected fields and effective dependency values to both rule kinds', () => {
    let context!: GridEditValidationContext
    const validator = vi.fn((values: GridEditCellValidationContext) => {
      expect(values.getValue('stock')).toBe(7)
      expect(values.getValue('limit')).toBe(5)
      expect(values.originalValue).toBe(2)
    })
    const evaluated = validateEdit({
      ...fixture, cell: { columns: ['limit'], sync: [validator] },
      rowRules: {
        columns: ['stock', 'limit'],
        project: () => row.details,
        sync: [values => {
          context = values
          return Number(values.getValue('stock')) > Number(values.getValue('limit'))
            ? [{ code: 'over-limit', message: 'Stock exceeds the limit.', columnKey: 'limit' }] : []
        }]
      }
    })
    expect(validator).toHaveBeenCalledOnce()
    expect(evaluated).toEqual([{ code: 'over-limit', message: 'Stock exceeds the limit.', source: 'validator',
      target: { kind: 'cell', address: { rowKey: 1, columnKey: 'limit' } } }])
    const fields = context.fields as typeof row.details
    expect(fields).not.toBe(row.details)
    expect(Object.isFrozen(fields.region)).toBe(true)
    expect(fields.region).toEqual(['APAC'])
    expect(() => context.getValue('details')).toThrow()
  })

  it('blocks throws, malformed and unknown targets, undeclared reads and unsafe projections', () => {
    const cycle: Record<string, unknown> = {}
    cycle.own = cycle
    const cases = [
      { sync: [() => { throw Error('private diagnostic') }] },
      { sync: [() => 'not feedback' as unknown as readonly GridEditMessage[]] },
      { sync: [() => [{ columnKey: 'missing', code: 'bad', message: 'bad' }]] },
      { sync: [(context: GridEditValidationContext) => { context.getValue('limit') }] },
      { project: () => cycle as never, sync: [() => undefined] },
      { project: () => ({ get value(): string { throw Error('must not access') } }), sync: [() => undefined] },
      { project: () => Array.from({ length: 2049 }, () => undefined), sync: [() => undefined] }
    ]
    for (const rowRules of cases) {
      expect(validateEdit({ ...fixture, rowRules })[0]).toMatchObject({
        code: 'validation-failed', message: 'This value could not be validated.', source: 'validator'
      })
    }
  })

  it('blocks invalid persistence and rechecks the effective value after authoritative adoption', async () => {
    let authority: Readonly<{ id: number; stock: number; limit: number }> = Object.freeze({ id: 1, stock: 2, limit: 5 })
    const onCommit = vi.fn(() => ({ status: 'rejected' } as const))
    const column: EditingColumn = { kind: 'number', editable: true, visible: true,
      validators: { columns: ['limit'], sync: [context => Number(context.proposedValue) > Number(context.getValue('limit'))
        ? [{ code: 'limit', message: 'Stock exceeds the limit.' }] : []] } }
    const controller = createEditingController({
      row: () => authority, column: key => key === 'stock' ? column : undefined,
      hasColumn: key => key === 'stock' || key === 'limit',
      read: (row, key) => Reflect.get(row as object, key), displayed: () => true, adopt: () => false, notify: () => {}
    }, { mode: 'inline', onCommit })
    expect(controller.beginEdit(address)).toBe(true)
    controller.setInput('7')
    expect((await controller.commitEdit()).status).toBe('invalid')
    expect(onCommit).not.toHaveBeenCalled()
    expect(controller.getState().issues[0].code).toBe('limit')
    authority = Object.freeze({ ...authority, limit: 8 })
    controller.adopted()
    expect(controller.getState().issues).toEqual([])
    expect((await controller.commitEdit()).status).toBe('rejected')
    expect(onCommit).toHaveBeenCalledOnce()
    expect(authority.stock).toBe(2)
  })
})
