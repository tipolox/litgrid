import { afterEach, describe, expect, it, vi } from 'vitest'
import { createEditingController, type EditingController } from './controller.js'
import type { GridEditAddress, GridEditingEvent, GridEditingOptions, GridEditPersistRequest, GridEditPublication } from './types.js'

const address: GridEditAddress = { rowKey: 1, columnKey: 'name' }
const data = (name: string) => Object.freeze([{ id: 1, name }].map(Object.freeze)) as unknown as unknown[]

function fixture(overrides: Partial<GridEditingOptions> = {}) {
  let rows = data('original')
  let publish!: (rows: unknown[]) => boolean
  let controller!: EditingController
  let saved: GridEditPersistRequest | undefined
  let notify: ((event: GridEditingEvent) => void) | undefined
  let visible = true
  let displayed = true
  const changes: GridEditingEvent[] = []
  const accepted = (value = 'next') => ({ status: 'accepted', canonical: [{ address, value }] } as const)
  const onCommit = vi.fn<GridEditingOptions['onCommit']>(request => {
    saved = request
    return overrides.onCommit ? overrides.onCommit(request) : accepted()
  })
  function replace(next: unknown[], publication?: GridEditPublication) {
    rows = next
    controller.adopted(publication)
  }
  controller = createEditingController({
    row: key => rows.find(row => (row as { id: unknown }).id === key),
    column: key => key === 'name' ? { kind: 'text', editable: true, visible } : undefined,
    read: (row, key) => Reflect.get(row as object, key),
    displayed: () => displayed,
    adopt: publication => { replace(publication.data, publication); return true },
    notify(event) { changes.push(event); notify?.(event) }
  }, { mode: 'inline', ...overrides, onCommit })
  const marker = (next: unknown[]) => ({ kind: 'local', token: saved!.publicationToken, data: next } as const)
  publish = next => controller.publish(marker(next))
  const edit = (value = 'next', target = address) => {
    expect(controller.beginEdit(target)).toBe(true)
    controller.setInput(value)
  }
  return {
    controller, onCommit, changes, edit, replace, publish, marker, accepted,
    setNotify: (next: typeof notify) => { notify = next },
    setVisible: (next: boolean) => { visible = next; controller.recheck() },
    setDisplayed: (next: boolean) => { displayed = next; controller.recheck() },
    getRows: () => rows, request: () => saved!
  }
}

afterEach(() => vi.useRealTimers())

describe('keyed local inline editing', () => {
  it.each(['receipt', 'publication'] as const)('confirms only when the %s arrives first and both agree', async first => {
    let resolve!: (receipt: ReturnType<ReturnType<typeof fixture>['accepted']>) => void
    const f = fixture({ onCommit: () => new Promise(done => { resolve = done }) })
    const rows = f.getRows()
    f.edit()
    const pending = f.controller.commitEdit()
    expect(f.controller.getState().phase).toBe('saving')
    if (first === 'receipt') {
      resolve(f.accepted())
      expect((await pending).status).toBe('awaiting-publication')
    }
    expect(f.publish(data('intermediate'))).toBe(true)
    expect(f.publish(data('next'))).toBe(true)
    if (first === 'publication') {
      expect(f.controller.getState().phase).toBe('saving')
      resolve(f.accepted())
      expect((await pending).status).toBe('committed')
    }
    expect(f.controller.getState().phase).toBe('idle')
    expect(f.onCommit).toHaveBeenCalledOnce()
    expect(rows).toEqual([{ id: 1, name: 'original' }])
    expect(Object.isFrozen(f.request().changes[0])).toBe(true)
    expect(Object.isFrozen(f.request().changes[0].address)).toBe(true)
    expect(f.publish(data('stale'))).toBe(false)
  })

  it('uses only the latest reported adoption, rejects wrong and duplicate markers, and captures same-reference values', async () => {
    const f = fixture()
    f.edit()
    const pending = f.controller.commitEdit()
    const mutable = [{ id: 1, name: 'next' }]
    const marker = f.marker(mutable)
    expect(f.controller.publish({ ...marker, token: { ...marker.token } })).toBe(false)
    expect(f.controller.publish(marker)).toBe(true)
    expect(f.controller.publish(marker)).toBe(false)
    f.replace(mutable)
    expect((await pending).status).toBe('awaiting-publication')
    mutable[0].name = 'wrong'
    expect(f.publish(mutable)).toBe(true)
    expect(f.controller.getState().recovery[0].cause).toBe('publication-mismatch')
    mutable[0].name = 'next'
    expect(f.controller.getState().phase).toBe('recovery')
    expect(f.publish(mutable)).toBe(true)
    expect(f.controller.getState().phase).toBe('idle')
  })

  it('retains the accepted receipt through timeout and reload, without resending', async () => {
    vi.useFakeTimers()
    let f!: ReturnType<typeof fixture>
    const reload = vi.fn(() => { f.publish(data('next')) })
    f = fixture({ onReconcile: reload })
    f.edit()
    expect((await f.controller.commitEdit()).status).toBe('awaiting-publication')
    vi.advanceTimersByTime(9_999)
    expect(f.controller.getState().phase).toBe('awaiting-publication')
    vi.advanceTimersByTime(1)
    const state = f.controller.getState().recovery[0]
    expect(state.cause).toBe('publication-delayed')
    expect((await f.controller.commitEdit()).status).toBe('recovery')
    expect((await f.controller.recover({ transactionId: state.transactionId, action: 'reconcile' })).status).toBe('committed')
    expect(reload).toHaveBeenCalledOnce()
    expect(f.onCommit).toHaveBeenCalledOnce()
  })

  it('ignores a late persistence result after the dispatch deadline and requires fresh matching recovery', async () => {
    vi.useFakeTimers()
    let resolve!: (result: ReturnType<ReturnType<typeof fixture>['accepted']>) => void
    let f!: ReturnType<typeof fixture>
    f = fixture({
      onCommit: () => new Promise(done => { resolve = done }),
      onReconcile: () => { f.publish(data('server-value')); return { status: 'rejected' } }
    })
    f.edit()
    const pending = f.controller.commitEdit()
    f.publish(data('original'))
    vi.advanceTimersByTime(30_000)
    const recovery = f.controller.getState().recovery[0]
    expect((await pending).status).toBe('recovery')
    expect(recovery.cause).toBe('timeout')
    expect(f.request().signal.aborted).toBe(true)
    resolve(f.accepted())
    await Promise.resolve()
    expect(f.controller.getState().phase).toBe('recovery')
    expect((await f.controller.recover({ transactionId: recovery.transactionId, action: 'reconcile' })).status).toBe('reconciled')
    expect(f.controller.getState().phase).toBe('conflicted')
    expect(f.onCommit).toHaveBeenCalledOnce()
  })

  it('permits an unchanged retry after confirmed rejection with a fresh attempt', async () => {
    const f = fixture({ onCommit: () => ({ status: 'rejected' }) })
    f.edit()
    expect((await f.controller.commitEdit()).status).toBe('rejected')
    const first = f.request()
    expect((await f.controller.commitEdit()).status).toBe('rejected')
    const second = f.request()
    expect(second.transactionId).toBe(first.transactionId)
    expect(second.attemptId).not.toBe(first.attemptId)
    expect(f.controller.publish({ kind: 'local', token: first.publicationToken, data: data('next') })).toBe(false)
  })

  it('keeps an open buffer across equivalent options and captures the newest commit callback', async () => {
    const f = fixture()
    const replacement = vi.fn(() => f.accepted())
    f.edit()
    f.controller.configure({ mode: 'inline', onCommit: replacement })
    expect(f.controller.present()?.raw).toBe('next')
    expect((await f.controller.commitEdit()).status).toBe('awaiting-publication')
    expect(replacement).toHaveBeenCalledOnce()
    expect(f.onCommit).not.toHaveBeenCalled()
    f.controller.dispose()
  })

  it('requires an adoption newer than abandonment before releasing an accepted row guard', async () => {
    const f = fixture()
    f.edit()
    expect((await f.controller.commitEdit()).status).toBe('awaiting-publication')
    const stale = f.marker(data('old authoritative'))
    expect(f.controller.publish(stale)).toBe(true)
    const id = f.request().transactionId
    expect((await f.controller.recover({ transactionId: id, action: 'abandon' })).status).toBe('abandoned')
    expect(f.controller.beginEdit(address)).toBe(false)
    expect(f.controller.publish(stale)).toBe(false)
    expect(f.publish(data('fresh authority'))).toBe(true)
    expect(f.controller.beginEdit(address)).toBe(true)
    expect(f.controller.present()?.original).toBe('fresh authority')
    expect(f.onCommit).toHaveBeenCalledOnce()
  })

  it('guards abandoned rows, rejects writes at capacity and retains each unresolved record', async () => {
    const f = fixture({ onCommit: () => ({ status: 'indeterminate', reason: 'transport' }) })
    const rows = Array.from({ length: 33 }, (_, index) => ({ id: index + 1, name: 'original' }))
    f.replace(rows)
    const markers: GridEditPublication[] = []
    for (const row of rows.slice(0, 32)) {
      const address = { rowKey: row.id, columnKey: 'name' }
      f.edit('next', address)
      expect((await f.controller.commitEdit()).status).toBe('recovery')
      markers.push(f.marker(rows))
      expect((await f.controller.recover({ transactionId: f.request().transactionId, action: 'abandon' })).status).toBe('abandoned')
      expect(f.controller.beginEdit(address)).toBe(false)
    }
    f.edit('next', { rowKey: 33, columnKey: 'name' })
    expect(await f.controller.commitEdit()).toEqual({ status: 'unavailable' })
    expect(f.controller.getState().recovery).toHaveLength(32)
    expect(f.controller.publish(markers[0])).toBe(true)
    expect(f.controller.getState().recovery).toHaveLength(32)
    expect(f.onCommit).toHaveBeenCalledTimes(32)
  })

  it('prevents event reentry from dispatching or touching a disposed generation', async () => {
    const f = fixture()
    f.edit()
    f.setNotify(event => {
      if (event.type !== 'change') return
      expect(f.controller.cancelEdit()).toBe(false)
      void expect(f.controller.commitEdit()).resolves.toMatchObject({ status: 'saving' })
      f.controller.dispose()
    })
    expect((await f.controller.commitEdit()).status).toBe('superseded')
    expect(f.onCommit).not.toHaveBeenCalled()
    expect(f.controller.getState().phase).toBe('idle')
    expect(f.controller.beginEdit(address)).toBe(false)
  })

  it('lets a suspended buffer commit only against a reachable compatible column', async () => {
    const f = fixture()
    f.edit()
    f.setDisplayed(false)
    expect(f.controller.getState().active?.suspended).toBe(true)
    expect((await f.controller.commitEdit()).status).toBe('unavailable')
    f.setDisplayed(true)
    f.setVisible(false)
    expect(f.controller.resumeEdit()).toBe(false)
    expect((await f.controller.commitEdit()).status).toBe('unavailable')
    f.setVisible(true)
    expect((await f.controller.commitEdit()).status).toBe('awaiting-publication')
  })
})
