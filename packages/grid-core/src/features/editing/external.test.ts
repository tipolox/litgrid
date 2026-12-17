import { afterEach, describe, expect, it, vi } from 'vitest'
import { createGridEngine } from '../../core/createGridEngine.js'
import type { GridExternalState } from '../../model/GridQuery.js'
import { createEditingController, type EditingColumn, type EditingController } from './controller.js'
import { readGridEditingRow } from './source.js'
import type { GridEditPersistenceOutcome, GridEditPersistRequest, GridEditingOptions } from './types.js'

const a = { rowKey: 1, columnKey: 'stock' } as const
const b = { rowKey: '1', columnKey: 'stock' } as const
const c = { rowKey: 3, columnKey: 'stock' } as const
const row = (id: number | string, stock = 2) => Object.freeze({ id, stock, max: 10, tag: { region: 'A' }, version: 1 })
const accepted = ({ changes }: GridEditPersistRequest) => ({
  status: 'accepted',
  canonical: changes.map(({ address, proposedValue }) => ({ address, value: proposedValue }))
} as const)

function fixture(overrides: Partial<GridEditingOptions> = {}, definitions?: Map<string, EditingColumn>) {
  const config = { queryMode: 'external', selection: { rowKey: 'id' }, pagination: { pageSize: 2 } } as const
  const model = createGridEngine(config)
  const control = createGridEngine(config)
  const options: GridEditingOptions = { mode: 'batch', scopeKey: 'tenant-a', rowVersion: item => (item as ReturnType<typeof row>).version,
    onCommit: request => accepted(request), ...overrides }
  let controller!: EditingController
  const commit = vi.fn(options.onCommit)
  const column: EditingColumn = { kind: 'number', editable: true, visible: true }
  function state(rows: readonly unknown[], override?: Partial<GridExternalState>): GridExternalState {
    return { ...model.getQuery(), rows, total: { kind: 'unknown', hasMore: true }, ...override }
  }
  function pairedInput(input: GridExternalState, adopt: () => boolean): boolean {
    const paired = adopt()
    if (paired !== control.setExternalState(input)) throw Error('Editing changed result acceptance')
    expect(model.getExternalState()).toEqual(control.getExternalState())
    expect(model.getPagination()).toEqual(control.getPagination())
    expect(model.getRows()).toEqual(control.getRows())
    return paired
  }
  controller = createEditingController({
    external: true, row: key => readGridEditingRow(model, key),
    column: key => definitions?.get(key) ?? (['stock', 'max'].includes(key) ? column : undefined),
    displayed: address => model.getDisplayedRowIndexForKey(address.rowKey) !== undefined,
    read: (row, key) => Reflect.get(row as object, key), notify() {},
    adopt: publication => {
      if (publication.kind !== 'external' || !model.setExternalState(publication.state)) return false
      const value = model.getExternalState()
      controller.adopted(publication, !!value && !value.loading && !value.error)
      return true
    }
  }, { ...options, onCommit: commit })
  model.onQueryChange(() => controller.adopted(undefined, false))
  function ordinary(input: GridExternalState) {
    return pairedInput(input, () => {
      if (!model.setExternalState(input)) return false
      const value = model.getExternalState()
      controller.adopted(undefined, !!value && !value.loading && !value.error)
      return true
    })
  }
  function publish(input: GridExternalState, request = commit.mock.calls.at(-1)![0]) {
    return pairedInput(input, () => controller.publish({ kind: 'external', state: input, token: request.publicationToken }))
  }
  function go(page: number) {
    model.setPage(page)
    control.setPage(page)
    expect(model.getQuery()).toEqual(control.getQuery())
    return model.getQuery()
  }
  function refresh() {
    model.refreshQuery()
    control.refreshQuery()
    expect(model.getQuery()).toEqual(control.getQuery())
    return model.getQuery()
  }
  const stage = async (address: typeof a | typeof b | typeof c, value: string) => {
    expect(controller.beginEdit(address)).toBe(true)
    controller.setInput(value)
    expect(await controller.commitEdit()).toEqual({ status: 'staged' })
  }
  ordinary(state([row(1), row('1')]))
  return { controller, options, commit, state, ordinary, publish, go, refresh, stage }
}

afterEach(() => vi.useRealTimers())

describe('external batch editing', () => {
  it('preserves external acceptance rules and requires current successful tagged authority and full canonical coverage', async () => {
    let receipt!: (result: GridEditPersistenceOutcome) => void
    const f = fixture({ onCommit: () => new Promise(resolve => { receipt = resolve }) })
    f.controller.beginBatch()
    await f.stage(a, '7')
    f.go(1)
    f.ordinary(f.state([row('1')]))
    await f.stage(b, '8')
    const pending = f.controller.commitBatch()
    const write = f.commit.mock.calls[0][0]
    const old = f.refresh()
    expect(f.publish(f.state([], { loading: true }))).toBe(true)
    expect(f.publish(f.state([], { error: 'service unavailable' }))).toBe(true)
    expect(f.publish(f.state([row('1', 8)]))).toBe(false)
    f.go(0)
    expect(f.publish(f.state([row('1', 8)], old))).toBe(false)
    expect(f.publish(f.state([row(1, 7)]))).toBe(true)
    f.go(1)
    receipt(accepted(write))
    expect(await pending).toMatchObject({ status: 'awaiting-publication' })
    expect(f.publish(f.state([row('1', 9)]))).toBe(true)
    expect(f.controller.getState().phase).toBe('recovery')
    f.refresh()
    expect(f.publish(f.state([row('1', 8)]))).toBe(true)
    expect(f.controller.getState()).toMatchObject({ phase: 'idle', dirtyCellCount: 0 })
  })

  it('requires all canonical addresses when participants are absent and keeps an accepted write out of replay', async () => {
    const f = fixture({ allowIdempotentRetry: true, onCommit: request => ({
      status: 'accepted', canonical: accepted(request).canonical.slice(0, 1)
    }) })
    f.controller.beginBatch()
    await f.stage(a, '7')
    await f.stage(b, '8')
    f.go(1)
    expect(await f.controller.commitBatch()).toMatchObject({
      status: 'recovery', recovery: { outcome: 'accepted', cause: 'invalid-receipt' }
    })
    const transactionId = f.commit.mock.calls[0][0].transactionId
    f.publish(f.state([row(3)]))
    expect(await f.controller.recover({ transactionId, action: 'retry' })).toMatchObject({ status: 'recovery' })
    expect(f.commit).toHaveBeenCalledOnce()
    f.controller.dispose()
  })

  it('validates detached declared values for unloaded participants and blocks replaced dependencies', async () => {
    const project = (item: unknown) => (item as ReturnType<typeof row>).tag
    const check = vi.fn(({ fields, getValue }) => {
      expect(fields).toEqual({ region: 'A' })
      expect(Object.isFrozen(fields)).toBe(true)
      expect(getValue('max')).toBe(10)
    })
    const rowValidators = { columns: ['max'], project, sync: [check] }
    const f = fixture({ rowValidators })
    const first = row(1)
    f.refresh()
    f.ordinary(f.state([first]))
    f.controller.beginBatch()
    await f.stage(a, '7')
    f.go(1)
    first.tag.region = 'mutated without adoption'
    check.mockClear()
    expect(await f.controller.commitBatch()).toMatchObject({ status: 'awaiting-publication' })
    expect(check).toHaveBeenCalledOnce()
    f.publish(f.state([row(3)]))
    f.go(0)
    f.ordinary(f.state([row(1)]))
    f.controller.beginBatch()
    await f.stage(a, '6')
    f.go(1)
    f.controller.configure({ ...f.options, onCommit: f.commit, rowValidators: { ...rowValidators, project: item => project(item) } })
    expect(await f.controller.commitBatch()).toMatchObject({ status: 'invalid', issues: [{ code: 'dependency-unavailable' }] })
    expect(f.commit).toHaveBeenCalledOnce()
    f.controller.dispose()
  })

  it('blocks unloaded predicate eligibility and restores it through an explicit reload', async () => {
    const column = { kind: 'number', visible: true, editable: ({ row }) => !!row } satisfies EditingColumn
    const f = fixture({}, new Map([['stock', column]]))
    f.controller.beginBatch()
    await f.stage(a, '7')
    f.go(1)
    expect(await f.controller.commitBatch()).toMatchObject({ status: 'invalid', issues: [{ code: 'dependency-unavailable' }] })
    expect(f.commit).not.toHaveBeenCalled()
    f.go(0)
    f.ordinary(f.state([row(1)]))
    expect(await f.controller.commitBatch()).toMatchObject({ status: 'awaiting-publication' })
    f.controller.dispose()
  })

  it('keeps async snapshots detached and validates against projected authority after remote navigation', async () => {
    const settle: Array<() => void> = []
    const fields: unknown[] = []
    const f = fixture({ rowValidators: {
      columns: ['stock', 'max'],
      project: item => (item as ReturnType<typeof row>).tag,
      async: [async context => {
        await new Promise<void>(resolve => { settle.push(resolve) })
        fields.push(context.fields)
        expect(context.getValue('stock')).toBe(7)
        expect(context.getValue('max')).toBe(10)
      }]
    } })
    const source = row(1)
    f.refresh()
    f.ordinary(f.state([source]))
    f.controller.beginBatch()
    await f.stage(a, '7')
    f.go(1)
    source.tag.region = 'unreported change'
    f.ordinary(f.state([row(3)]))
    expect(await f.controller.commitBatch()).toMatchObject({ status: 'validation-pending' })
    expect(f.commit).not.toHaveBeenCalled()
    expect(settle).toHaveLength(1)
    settle[0]()
    await new Promise<void>(resolve => setImmediate(resolve))
    expect(fields).toEqual([{ region: 'A' }])
    expect(await f.controller.commitBatch()).toMatchObject({ status: 'awaiting-publication' })
    f.publish(f.state([row(3)], { requestId: 50 }))
    expect(f.controller.getState().phase).toBe('idle')
  })

  it('reloads accepted writes with the original token and never invokes persistence when reload fails', async () => {
    const reload = vi.fn(async () => { throw Error('reload failed') })
    const f = fixture({ allowIdempotentRetry: true, onReconcile: reload })
    f.controller.beginBatch()
    await f.stage(a, '7')
    expect(await f.controller.commitBatch()).toMatchObject({ status: 'awaiting-publication' })
    const write = f.commit.mock.calls[0][0]
    expect(await f.controller.recover({ transactionId: write.transactionId, action: 'reconcile' }))
      .toMatchObject({ status: 'recovery', recovery: { cause: 'reload-failed', outcome: 'accepted' } })
    expect(reload.mock.calls).toHaveLength(1)
    expect(reload).toHaveBeenCalledWith(expect.objectContaining({ publicationToken: write.publicationToken }))
    expect(await f.controller.recover({ transactionId: write.transactionId, action: 'retry' })).toMatchObject({ status: 'recovery' })
    expect(f.commit).toHaveBeenCalledOnce()
    f.refresh()
    f.publish(f.state([row(1, 7)]))
    expect(f.controller.getState().phase).toBe('idle')
  })

  it('replays an explicitly eligible timed-out write with one frozen change set and new attempt capabilities', async () => {
    vi.useFakeTimers()
    let respond: ((receipt: GridEditPersistenceOutcome) => void) | undefined
    let resolveReconcile!: () => void
    const reconcile = vi.fn(() => new Promise<void>(resolve => { resolveReconcile = resolve }))
    const f = fixture({ allowIdempotentRetry: true, onReconcile: reconcile,
      onCommit: request => respond ? accepted(request) : new Promise(resolve => { respond = resolve })
    })
    f.controller.beginBatch()
    await f.stage(a, '7')
    const result = f.controller.commitBatch()
    const first = f.commit.mock.calls[0][0]
    await vi.advanceTimersByTimeAsync(30_000)
    expect(await result).toMatchObject({ status: 'recovery', recovery: { cause: 'timeout' } })
    const recovering = f.controller.recover({ transactionId: first.transactionId, action: 'reconcile' })
    expect(await f.controller.recover({ transactionId: first.transactionId, action: 'retry' })).toMatchObject({ status: 'recovery' })
    expect(f.commit).toHaveBeenCalledOnce()
    resolveReconcile()
    await recovering
    expect(await f.controller.recover({ transactionId: first.transactionId, action: 'retry' })).toMatchObject({ status: 'awaiting-publication' })
    const second = f.commit.mock.calls[1][0]
    expect(second.transactionId).toBe(first.transactionId)
    expect(second.changes).toBe(first.changes)
    expect(second.attemptId).not.toBe(first.attemptId)
    expect(second.signal).not.toBe(first.signal)
    expect(first.signal.aborted).toBe(true)
    expect(second.publicationToken).not.toBe(first.publicationToken)
    f.refresh()
    const terminal = f.state([row(1, 7)])
    expect(f.controller.publish({ kind: 'external', state: terminal, token: first.publicationToken })).toBe(false)
    expect(respond).toBeDefined()
    respond?.({ status: 'rejected' })
    await Promise.resolve()
    expect(f.publish(terminal, second)).toBe(true)
    expect(f.controller.getState().phase).toBe('idle')
    expect(f.commit).toHaveBeenCalledTimes(2)
  })

  it('keeps partial writes guarded until explicit app remediation and leaves unrelated drafts intact', async () => {
    let recoverStatus: 'unconfirmed' | 'partial-reconciled' = 'unconfirmed'
    const f = fixture({
      allowIdempotentRetry: true,
      onCommit: () => ({ status: 'indeterminate', reason: 'partial-application' }),
      onReconcile: () => recoverStatus === 'unconfirmed' ? { status: 'indeterminate', reason: 'unconfirmed' } :
        { status: 'partial-reconciled' }
    })
    f.controller.beginBatch()
    await f.stage(a, '7')
    await f.stage(b, '8')
    const result = await f.controller.commitBatch()
    expect(result).toMatchObject({ status: 'recovery', recovery: { cause: 'partial-application' } })
    const transactionId = f.commit.mock.calls[0][0].transactionId
    await f.controller.recover({ transactionId, action: 'reconcile' })
    expect(await f.controller.recover({ transactionId, action: 'retry' })).toMatchObject({ status: 'recovery' })
    await f.controller.recover({ transactionId, action: 'abandon' })
    f.controller.beginBatch()
    expect(f.controller.beginEdit(a)).toBe(false)
    expect(f.controller.beginEdit(b)).toBe(false)
    f.go(1)
    f.ordinary(f.state([row(3)]))
    await f.stage(c, '9')
    recoverStatus = 'partial-reconciled'
    await f.controller.recover({ transactionId, action: 'reconcile' })
    expect(f.controller.getState().recovery).toHaveLength(1)
    f.refresh()
    f.publish(f.state([row(3)]))
    expect(f.controller.getState()).toMatchObject({ recovery: [], batchOpen: true, dirtyCellCount: 1 })
    expect(f.controller.getPendingChanges()[0]).toMatchObject({ address: c, proposedValue: 9 })
    expect(f.commit).toHaveBeenCalledOnce()
    f.controller.dispose()
  })
})
