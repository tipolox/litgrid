import { describe, expect, it, vi } from 'vitest'
import { createEditingController, type EditingColumn, type EditingController } from './controller.js'
import type {
  GridEditAddress, GridEditingEvent, GridEditingOptions, GridEditPersistRequest, GridEditPublication
} from './types.js'

const a = { rowKey: 1, columnKey: 'a' } as const
const b = { rowKey: 1, columnKey: 'b' } as const
const stringKey = { rowKey: '1', columnKey: 'a' } as const
const initial = Object.freeze([
  Object.freeze({ id: 1, a: 2, b: 4, version: 1 }),
  Object.freeze({ id: '1', a: 3, b: 5, version: 1 })
])
type Row = Readonly<{ id: string | number; a: number; b: number; version: number }>
const accepted = ({ changes }: GridEditPersistRequest) => ({
  status: 'accepted',
  canonical: changes.map(({ address, proposedValue }) => ({ address, value: proposedValue })).reverse()
} as const)

function fixture(overrides: Partial<GridEditingOptions> = {}, source: readonly Row[] = initial) {
  let rows = new Map(source.map(row => [row.id, row]))
  let schema = 0
  let notify: (event: GridEditingEvent) => void = () => {}
  let shown = new Set(rows.keys())
  let controller!: EditingController
  const definition: EditingColumn = { kind: 'number', visible: true, editable: true }
  const columns = new Map<string, EditingColumn>([['a', definition], ['b', definition]])
  const row = vi.fn((key: string | number) => rows.get(key))
  const onCommit = vi.fn<GridEditingOptions['onCommit']>(request => overrides.onCommit?.(request) ?? accepted(request))
  const options: GridEditingOptions = { mode: 'batch', rowVersion: row => (row as Row).version, ...overrides, onCommit }
  const replace = (next: readonly Row[], marker?: GridEditPublication) => {
    rows = new Map(next.map(row => [row.id, row]))
    controller.adopted(marker)
  }
  controller = createEditingController({
    row, column: key => columns.get(key), schema: () => schema,
    read: (row, key) => Reflect.get(row as Row, key),
    displayed: address => shown.has(address.rowKey),
    adopt: marker => {
      if (marker.kind !== 'local') return false
      replace(marker.data as Row[], marker)
      return true
    },
    notify: event => notify(event)
  }, options)
  const stage = async (address: GridEditAddress, input: string) => {
    expect(controller.beginEdit(address)).toBe(true)
    controller.setInput(input)
    return controller.commitEdit()
  }
  const publish = (next: readonly Row[], request = onCommit.mock.calls.at(-1)![0]) =>
    controller.publish({ kind: 'local', token: request.publicationToken, data: next as Row[] })
  return {
    controller, stage, onCommit, options, row, replace, publish,
    show(...keys: (string | number)[]) { shown = new Set(keys); controller.recheck() },
    onEvent(listener: typeof notify) { notify = listener },
    column(key: string, value: Partial<EditingColumn>) {
      columns.set(key, { ...definition, ...value } as EditingColumn)
      schema++
      controller.recheck()
    }
  }
}

describe('local batches', () => {
  it('keeps typed addresses and a cancelled raw buffer separate from sparse changes', async () => {
    const f = fixture()
    expect(f.controller.beginEdit(a)).toBe(false)
    expect(f.controller.beginBatch()).toBe(true)
    expect(f.controller.beginBatch()).toBe(false)
    expect(await f.stage(a, '7')).toEqual({ status: 'staged' })
    expect(await f.stage(stringKey, '8')).toEqual({ status: 'staged' })
    expect(f.controller.getState()).toMatchObject({ dirtyRowCount: 2, dirtyCellCount: 2 })
    expect(f.controller.beginEdit(a)).toBe(true)
    f.controller.setInput('bad')
    expect(await f.controller.commitEdit()).toMatchObject({ status: 'invalid' })
    expect(f.controller.getPendingChanges()).toMatchObject([
      { address: a, originalValue: 2, proposedValue: 7, originalRowVersion: 1 },
      { address: stringKey, originalValue: 3, proposedValue: 8, originalRowVersion: 1 }
    ])
    expect(f.controller.cancelEdit()).toBe(true)
    await f.stage(a, '2')
    f.show(1)
    expect(f.controller.beginEdit(stringKey)).toBe(false)
    expect(f.controller.revertChange(stringKey)).toBe(true)
    expect(await f.controller.commitBatch()).toEqual({ status: 'no-changes' })
    expect(f.controller.getState()).toMatchObject({ batchOpen: false, dirtyCellCount: 0 })
    expect(f.onCommit).not.toHaveBeenCalled()
    expect(initial.map(row => row.a)).toEqual([2, 3])
  })

  it('checks effective dependency values during staging and evaluates a dirty row once on save', async () => {
    const rowCheck = vi.fn(({ getValue }: { getValue: (key: string) => unknown }) =>
      Number(getValue('a')) > Number(getValue('b')) ? [{ code: 'order', message: 'A must be at most B.' }] : undefined)
    const f = fixture({ rowValidators: { columns: ['a', 'b'], sync: [rowCheck] } })
    f.controller.beginBatch()
    await f.stage(a, '7')
    expect(f.controller.getPendingChanges()[0].issues).toMatchObject([{ code: 'order' }])
    expect(await f.controller.commitBatch()).toMatchObject({ status: 'invalid', issues: [{ code: 'order' }] })
    expect(f.onCommit).not.toHaveBeenCalled()
    await f.stage(b, '8')
    rowCheck.mockClear()
    expect(await f.controller.commitBatch()).toMatchObject({ status: 'awaiting-publication' })
    expect(rowCheck).toHaveBeenCalledOnce()
    const [request] = f.onCommit.mock.calls[0]
    expect(Object.isFrozen(request)).toBe(true)
    expect(Object.isFrozen(request.changes)).toBe(true)
    expect(request.changes.every(item => Object.isFrozen(item) && Object.isFrozen(item.address))).toBe(true)
    expect(request.mode).toBe('batch')
    expect(f.publish([{ ...initial[0], a: 7, b: 8 }, initial[1]])).toBe(true)
    expect(f.controller.getState()).toMatchObject({ batchOpen: false, dirtyCellCount: 0 })
  })

  it('requires one tagged adoption of all canonical values and captures publications before receipts', async () => {
    let finish!: (result: ReturnType<typeof accepted>) => void
    const f = fixture({ onCommit: () => new Promise(resolve => { finish = resolve }) })
    f.controller.beginBatch()
    await f.stage(a, '7')
    await f.stage(stringKey, '8')
    const dispatched = f.controller.commitBatch()
    const request = f.onCommit.mock.calls[0][0]
    f.publish([{ ...initial[0], a: 7 }, initial[1]])
    f.publish([initial[0], { ...initial[1], a: 8 }])
    finish(accepted(request))
    expect(await dispatched).toMatchObject({ status: 'recovery', recovery: { cause: 'publication-mismatch' } })
    expect(f.controller.getState().dirtyCellCount).toBe(2)
    expect(await f.controller.commitBatch()).toMatchObject({ status: 'recovery' })
    expect(f.onCommit).toHaveBeenCalledOnce()
    f.publish([{ ...initial[0], a: 7 }, { ...initial[1], a: 8 }])
    expect(f.controller.getState()).toMatchObject({ phase: 'idle', batchOpen: false })
  })

  it.each([false, true])('handles receipt after full tagged publication with newer untagged authority = %s', async superseded => {
    let finish!: (result: ReturnType<typeof accepted>) => void
    const f = fixture({ onCommit: () => new Promise(resolve => { finish = resolve }) })
    f.controller.beginBatch()
    await f.stage(a, '7')
    await f.stage(b, '8')
    const dispatched = f.controller.commitBatch()
    const request = f.onCommit.mock.calls[0][0]
    const adopted = [{ ...initial[0], a: 7, b: 8 }, initial[1]]
    expect(f.publish(adopted)).toBe(true)
    if (superseded) f.replace(adopted)
    finish(accepted(request))
    expect(await dispatched).toMatchObject({ status: superseded ? 'awaiting-publication' : 'committed' })
    expect(f.controller.getState().batchOpen).toBe(superseded)
    if (superseded) f.controller.dispose()
  })

  it('requires explicit rebase for changed authority, preserves the proposal, and reports deletion', async () => {
    const f = fixture()
    f.controller.beginBatch()
    await f.stage(a, '7')
    f.replace([{ ...initial[0], a: 6, version: 2 }, initial[1]])
    expect(await f.controller.commitBatch()).toMatchObject({ status: 'conflict', conflicts: [{ reason: 'value-changed' }] })
    expect(f.controller.resolveConflict(a, 'rebase')).toBe(true)
    expect(f.controller.getPendingChanges()).toMatchObject([{ originalValue: 6, originalRowVersion: 2, proposedValue: 7 }])
    f.replace([initial[1]])
    expect(await f.controller.commitBatch()).toMatchObject({ status: 'conflict', conflicts: [{ reason: 'row-missing' }] })
    expect(f.controller.resolveConflict(a, 'rebase')).toBe(false)
    expect(f.controller.resolveConflict(a, 'discard')).toBe(true)
    expect(f.onCommit).not.toHaveBeenCalled()
  })

  it('defers a mode change through an open session and blocks stale or incompatible admission', async () => {
    const f = fixture()
    f.controller.beginBatch()
    await f.stage(a, '7')
    f.controller.configure({ ...f.options, mode: 'inline' })
    expect(f.controller.getState()).toMatchObject({ mode: 'batch', requestedMode: 'inline', batchOpen: true })
    const replacement = vi.fn(accepted)
    f.onEvent(event => {
      if (event.type === 'change' && event.state.phase === 'saving') {
        f.controller.configure({ ...f.options, mode: 'inline', onCommit: replacement })
      }
    })
    expect(await f.controller.commitBatch()).toMatchObject({ status: 'superseded' })
    expect(f.onCommit).not.toHaveBeenCalled()
    expect(replacement).not.toHaveBeenCalled()
    f.column('a', { revision: 2 })
    expect(await f.controller.commitBatch()).toMatchObject({ status: 'conflict', conflicts: [{ reason: 'schema-changed' }] })
    expect(f.controller.discardBatch()).toBe(true)
    expect(f.controller.getState()).toMatchObject({ mode: 'inline', batchOpen: false })
  })

  it('guards every abandoned participant and reconciles independently of another open batch', async () => {
    const third = Object.freeze({ id: 2, a: 9, b: 11, version: 1 })
    const f = fixture({}, [...initial, third])
    f.controller.beginBatch()
    await f.stage(a, '7')
    await f.stage(stringKey, '8')
    expect(await f.controller.commitBatch()).toMatchObject({ status: 'awaiting-publication' })
    const [request] = f.onCommit.mock.calls[0]
    expect(await f.controller.recover({ transactionId: request.transactionId, action: 'abandon' }))
      .toMatchObject({ status: 'abandoned', recovery: { affectedRows: [1, '1'] } })
    f.controller.beginBatch()
    expect(f.controller.beginEdit(a)).toBe(false)
    expect(f.controller.beginEdit(stringKey)).toBe(false)
    await f.stage({ rowKey: 2, columnKey: 'a' }, '10')
    f.publish([{ ...initial[0], a: 7 }, { ...initial[1], a: 8 }, third], request)
    expect(f.controller.getState()).toMatchObject({ recovery: [], batchOpen: true, dirtyCellCount: 1 })
    expect(f.controller.getPendingChanges()[0].address.rowKey).toBe(2)
    f.controller.dispose()
  })

  it.each([1_000, 10_000])('stages and discards %i scalar cells with bounded lookups per stage', async count => {
    const source = Object.freeze(Array.from({ length: count }, (_, id) => Object.freeze({ id, a: 1, b: 2, version: 1 })))
    const f = fixture({}, source)
    f.controller.beginBatch()
    for (let id = 0; id < count; id++) {
      expect(f.controller.beginEdit({ rowKey: id, columnKey: 'a' })).toBe(true)
      f.controller.setInput('3')
      await f.controller.commitEdit()
    }
    expect(f.row.mock.calls.length).toBeLessThanOrEqual(count * 5)
    expect(f.controller.getState()).toMatchObject({ dirtyRowCount: count, dirtyCellCount: count })
    expect(f.controller.getPendingChanges()).toHaveLength(count)
    expect(f.controller.discardBatch()).toBe(true)
    expect(f.controller.getState()).toMatchObject({ dirtyRowCount: 0, dirtyCellCount: 0 })
    expect(source.every(row => row.a === 1)).toBe(true)
  })
})
