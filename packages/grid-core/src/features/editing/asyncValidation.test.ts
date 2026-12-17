import { describe, expect, it, vi } from 'vitest'
import { createEditingController, type EditingColumn, type EditingController } from './controller.js'
import { createGridValidationPool, type GridValidationPool } from './validationPool.js'
import type {
  GridEditAddress, GridEditCellValidationContext, GridEditFeedback, GridEditingEvent, GridEditingOptions,
  GridEditValidationContext, GridValidationValue
} from './types.js'

const a = { rowKey: 0, columnKey: 'a' } as const
const b = { rowKey: 0, columnKey: 'b' } as const
const settled = () => new Promise<void>(resolve => setImmediate(resolve))

function deferredValidator<T>() {
  const jobs: Array<{ context: T; signal: AbortSignal; finish: (result?: GridEditFeedback) => void; fail: (error: unknown) => void }> = []
  const run = vi.fn((context: T, signal: AbortSignal) =>
    new Promise<GridEditFeedback>((finish, fail) => { jobs.push({ context, signal, finish, fail }) }))
  return { run, jobs }
}

function fixture(options: Partial<GridEditingOptions> = {}, fields: Partial<EditingColumn> = {}, pool?: GridValidationPool) {
  let schema = 0
  const events: GridEditingEvent[] = []
  const rows = Array.from({ length: 20 }, (_, id) => ({ id, a: 2, b: 4, details: { values: [6] } }))
  let primary: EditingColumn = { kind: 'number', visible: true, editable: true, ...fields } as EditingColumn
  const other: EditingColumn = { kind: 'number', visible: true, editable: true }
  const onCommit = vi.fn<GridEditingOptions['onCommit']>(request => ({
    status: 'accepted', canonical: request.changes.map(({ address, proposedValue }) => ({ address, value: proposedValue }))
  }))
  const config: GridEditingOptions = { mode: 'inline', ...options, onCommit }
  let controller!: EditingController
  let notify: (event: GridEditingEvent) => void = () => {}
  controller = createEditingController({
    row: key => typeof key === 'number' ? rows[key] : undefined,
    column: key => key === 'a' ? primary : key === 'b' ? other : undefined,
    hasColumn: key => ['a', 'b', 'details'].includes(key),
    schema: () => schema,
    read: (item, key) => Reflect.get(item as object, key),
    displayed: () => true,
    adopt: () => false,
    notify(event) { events.push(event); notify(event) },
    validationPool: pool ? () => pool : undefined
  }, config)
  const edit = async (address: GridEditAddress, value: string) => {
    expect(controller.beginEdit(address)).toBe(true)
    controller.setInput(value)
    return controller.commitEdit()
  }
  return { controller, rows, config, events, edit, onCommit,
    replaceColumn(next: Partial<EditingColumn>) {
      primary = { ...primary, ...next } as EditingColumn
      schema++
      controller.recheck()
    },
    onEvent(handler: typeof notify) { notify = handler }
  }
}

describe('async editing validation', () => {
  it('orders parse, built-in and sync checks before async, and dispatches only after the exact value validates', async () => {
    const validator = deferredValidator<GridEditCellValidationContext>()
    const sync = vi.fn(({ proposedValue }: GridEditCellValidationContext) => proposedValue === 3
      ? [{ code: 'sync-denied', message: 'Choose another value.' }] : undefined)
    const f = fixture({}, { rules: { min: 1 }, validators: { sync: [sync], async: [validator.run] } })
    expect(await f.edit(a, 'bad')).toMatchObject({ status: 'invalid', issues: [{ source: 'parse' }] })
    expect(sync).not.toHaveBeenCalled()
    f.controller.setInput('0')
    expect(await f.controller.commitEdit()).toMatchObject({ status: 'invalid', issues: [{ source: 'rule' }] })
    expect(sync).not.toHaveBeenCalled()
    f.controller.setInput('3')
    expect(await f.controller.commitEdit()).toMatchObject({ status: 'invalid', issues: [{ code: 'sync-denied' }] })
    expect(validator.run).not.toHaveBeenCalled()
    f.controller.setInput('8')
    expect(await f.controller.commitEdit()).toMatchObject({ status: 'validation-pending' })
    expect(await f.controller.commitEdit()).toMatchObject({ status: 'validation-pending' })
    expect(validator.run).toHaveBeenCalledOnce()
    expect(f.onCommit).not.toHaveBeenCalled()
    validator.jobs[0].finish()
    await settled()
    expect(await f.controller.commitEdit()).toMatchObject({ status: 'awaiting-publication' })
    expect(f.onCommit.mock.calls[0][0].changes).toMatchObject([{ originalValue: 2, proposedValue: 8, validation: 'valid' }])
    f.controller.dispose()
  })

  it('invalidates dependent jobs across staged changes and ignores late feedback and announcements', async () => {
    const cell = deferredValidator<GridEditCellValidationContext>()
    const row = deferredValidator<GridEditValidationContext>()
    const f = fixture({ mode: 'batch', rowValidators: { columns: ['a', 'b'], async: [row.run] } },
      { validators: { columns: ['b'], async: [cell.run] } })
    f.controller.beginBatch()
    expect(await f.edit(a, '7')).toEqual({ status: 'staged' })
    expect(cell.jobs[0].context.getValue('b')).toBe(4)
    expect(await f.edit(b, '8')).toEqual({ status: 'staged' })
    expect(cell.jobs[0].signal.aborted).toBe(true)
    expect(row.jobs[0].signal.aborted).toBe(true)
    expect(await f.controller.commitBatch()).toMatchObject({ status: 'validation-pending' })
    expect(f.onCommit).not.toHaveBeenCalled()
    expect(cell.jobs[1].context.getValue('b')).toBe(8)
    expect(row.jobs[1].context.getValue('a')).toBe(7)
    expect(row.jobs[1].context.getValue('b')).toBe(8)
    row.jobs[1].finish()
    cell.jobs[1].finish()
    await settled()
    const count = f.events.length
    cell.jobs[0].finish([{ code: 'stale', message: 'Stale cell error' }])
    row.jobs[0].fail(Error('stale private message'))
    await settled()
    expect(f.events).toHaveLength(count)
    expect(f.controller.getPendingChanges()).toMatchObject([{ validation: 'valid' }, { validation: 'valid' }])
    expect(await f.controller.commitBatch()).toMatchObject({ status: 'awaiting-publication' })
    expect(f.onCommit.mock.calls[0][0].changes).toMatchObject([{ proposedValue: 7 }, { proposedValue: 8 }])
    f.controller.dispose()
  })

  it('detaches recursively frozen dependency snapshots and invalidates reported same-reference nested changes', async () => {
    const validator = deferredValidator<GridEditCellValidationContext>()
    const f = fixture({}, { validators: { columns: ['details'], async: [validator.run] } })
    expect(await f.edit(a, '7')).toMatchObject({ status: 'validation-pending' })
    const before = validator.jobs[0].context.getValue('details') as { values: number[] }
    expect(Object.isFrozen(before)).toBe(true)
    expect(Object.isFrozen(before.values)).toBe(true)
    f.rows[0].details.values[0] = 9
    expect(before.values).toEqual([6])
    f.controller.adopted()
    await settled()
    expect(validator.jobs[0].signal.aborted).toBe(true)
    expect(validator.jobs[1].context.getValue('details')).toEqual({ values: [9] })
    expect(await f.controller.commitEdit()).toMatchObject({ status: 'validation-pending' })
    validator.jobs[0].finish()
    validator.jobs[1].finish([{ code: 'new-value', message: 'Update the proposal.', columnKey: 'b' }])
    await settled()
    expect(await f.controller.commitEdit()).toMatchObject({
      status: 'invalid', issues: [{ code: 'new-value', target: { kind: 'cell', address: b } }]
    })
    expect(f.onCommit).not.toHaveBeenCalled()
    f.controller.dispose()
  })

  it('replaces row and cell rules and ignores old results even when they settle last', async () => {
    const formerCell = deferredValidator<GridEditCellValidationContext>()
    const formerRow = deferredValidator<GridEditValidationContext>()
    const replacement = deferredValidator<GridEditCellValidationContext>()
    const f = fixture({ rowValidators: { columns: ['b'], async: [formerRow.run] } },
      { validators: { async: [formerCell.run] } })
    await f.edit(a, '7')
    f.controller.configure({ ...f.config, rowValidators: undefined })
    f.replaceColumn({ validators: { async: [replacement.run] } })
    await settled()
    expect(formerRow.jobs[0].signal.aborted).toBe(true)
    expect(formerCell.jobs[0].signal.aborted).toBe(true)
    replacement.jobs[0].finish()
    await settled()
    const count = f.events.length
    formerCell.jobs[0].fail(Error('retired cell rule'))
    formerRow.jobs[0].finish([{ code: 'obsolete', message: 'Obsolete row rule.' }])
    await settled()
    expect(f.events).toHaveLength(count)
    expect(await f.controller.commitEdit()).toMatchObject({ status: 'awaiting-publication' })
    expect(f.onCommit).toHaveBeenCalledOnce()
    f.controller.dispose()
  })

  it('coalesces queued revisions and holds all eight live slots across scope retirement and disposal', async () => {
    const pool = createGridValidationPool()
    const oldValidator = deferredValidator<GridEditCellValidationContext>()
    const newerValidator = deferredValidator<GridEditCellValidationContext>()
    const old = fixture({ mode: 'batch', scopeKey: 'A' }, { validators: { async: [oldValidator.run] } }, pool)
    old.controller.beginBatch()
    for (let rowKey = 0; rowKey < 10; rowKey++) await old.edit({ rowKey, columnKey: 'a' }, '7')
    expect(pool.counts()).toEqual({ live: 8, queued: 2 })
    await old.edit({ rowKey: 8, columnKey: 'a' }, '9')
    expect(pool.counts()).toEqual({ live: 8, queued: 2 })
    oldValidator.jobs[0].finish()
    await settled()
    expect(oldValidator.jobs[8].context.address.rowKey).toBe(9)
    expect(pool.counts()).toEqual({ live: 8, queued: 1 })
    const events = old.events.length
    old.controller.dispose()
    expect(pool.counts()).toEqual({ live: 8, queued: 0 })
    const newer = fixture({ scopeKey: 'B' }, { validators: { async: [newerValidator.run] } }, pool)
    expect(await newer.edit(a, '9')).toMatchObject({ status: 'validation-pending' })
    expect(pool.counts()).toEqual({ live: 8, queued: 1 })
    expect(newerValidator.run).not.toHaveBeenCalled()
    oldValidator.jobs[1].fail(Error('late cancelled callback'))
    await settled()
    expect(pool.counts()).toEqual({ live: 8, queued: 0 })
    expect(newerValidator.jobs[0].context.proposedValue).toBe(9)
    expect(old.events).toHaveLength(events)
    newer.controller.dispose()
    for (const job of oldValidator.jobs.slice(2)) job.finish()
    newerValidator.jobs[0].finish()
    await settled()
    expect(pool.counts()).toEqual({ live: 0, queued: 0 })
    expect(old.onCommit).not.toHaveBeenCalled()
    expect(newer.onCommit).not.toHaveBeenCalled()
  })

  it.each([
    ['cycles', () => { const cyclic: unknown[] = []; cyclic.push(cyclic); return cyclic }],
    ['getters', () => Object.defineProperty({}, 'secret', { get: () => { throw Error('Getter ran') } })],
    ['unsupported values', () => new Date()],
    ['oversized projections', () => 'x'.repeat(65_537)]
  ] as const)('rejects %s before invoking async rules', async (_label, project) => {
    const async = vi.fn(async () => undefined)
    const f = fixture({}, { validators: { project: () => project() as GridValidationValue, async: [async] } })
    expect(await f.edit(a, '7')).toMatchObject({ status: 'invalid', issues: [{ code: 'validation-failed' }] })
    expect(async).not.toHaveBeenCalled()
    expect(f.onCommit).not.toHaveBeenCalled()
    f.controller.dispose()
  })

  it.each([
    ['throw', () => { throw Error('private diagnostic') }],
    ['rejection', async () => { throw Error('private diagnostic') }],
    ['malformed', async () => [{ code: 2, message: 'private diagnostic' }]],
    ['unknown target', async () => [{ code: 'target', message: 'private diagnostic', columnKey: 'missing' }]],
    ['undeclared read', async (ctx: GridEditCellValidationContext) => {
      try { ctx.getValue('details') } catch { /* The failed access still invalidates this rule. */ }
    }]
  ] as const)('turns %s into a safe, scoped validation failure', async (_label, validator) => {
    const f = fixture({}, { validators: { async: [validator as NonNullable<NonNullable<EditingColumn['validators']>['async']>[number]] } })
    expect(await f.edit(a, '7')).toMatchObject({ status: 'validation-pending' })
    await settled()
    expect(await f.controller.commitEdit()).toMatchObject({ status: 'invalid', issues: [{
      code: 'validation-failed', message: 'This value could not be validated.', target: { kind: 'cell', address: a }
    }] })
    expect(f.onCommit).not.toHaveBeenCalled()
    f.controller.dispose()
  })

  it('cancels admission if a saving notification changes the validated dependency', async () => {
    const async = vi.fn(async () => undefined)
    const f = fixture({}, { validators: { columns: ['b'], async: [async] } })
    await f.edit(a, '7')
    await settled()
    f.onEvent(event => {
      if (event.type === 'change' && event.state.phase === 'saving') {
        f.rows[0].b = 12
        f.controller.adopted()
      }
    })
    expect(await f.controller.commitEdit()).toMatchObject({ status: 'superseded' })
    expect(f.onCommit).not.toHaveBeenCalled()
    expect(await f.controller.commitEdit()).toMatchObject({ status: 'validation-pending' })
    expect(async).toHaveBeenCalledTimes(2)
    f.controller.dispose()
  })

  it('routes server feedback to valid targets in the submitted scope after async validation', async () => {
    const f = fixture({ mode: 'batch' }, { validators: { async: [async () => {}] } })
    f.onCommit.mockReturnValue({
      status: 'rejected',
      issues: [
        { source: 'validator', target: { kind: 'cell', address: b }, code: 'cross-field', message: 'Correct B.' },
        { source: 'rule', target: { kind: 'row', rowKey: 7 }, code: 'unrelated', message: 'Unrelated row.' },
        { source: 'server', target: { kind: 'batch' }, code: 'policy', message: 'Review the batch.' }
      ]
    })
    f.controller.beginBatch()
    await f.edit(a, '7')
    await settled()
    expect(await f.controller.commitBatch()).toMatchObject({ status: 'rejected', issues: [
      { target: { kind: 'cell', address: b }, code: 'cross-field', source: 'server' },
      { target: { kind: 'batch' }, code: 'policy', source: 'server' }
    ] })
    expect(f.controller.getPendingChanges()).toMatchObject([{ address: a, issues: [{ code: 'cross-field' }] }])
    expect(f.controller.getState().issues).toMatchObject([{ code: 'policy' }])
    f.controller.dispose()
  })
})
