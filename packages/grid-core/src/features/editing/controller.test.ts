import { afterEach, describe, expect, it, vi } from 'vitest'
import { createEditingController, type EditingColumn, type EditingController } from './controller.js'
import type { GridEditAddress, GridEditingEvent, GridEditingOptions, GridEditPersistenceOutcome, GridEditPersistRequest, GridEditPublication, GridEditReconcileRequest } from './types.js'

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
  let schema = 0
  let column: EditingColumn = { kind: 'text', editable: true, visible: true }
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
    column: key => key === 'name' ? { ...column, visible } : undefined,
    schema: () => schema,
    read: (row, key) => Reflect.get(row as object, key),
    displayed: () => displayed,
    adopt: publication => {
      if (publication.kind !== 'local') return false
      replace(publication.data, publication)
      return true
    },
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
    config: { mode: 'inline', ...overrides, onCommit } satisfies GridEditingOptions,
    setColumn: (next: EditingColumn) => { column = next; schema++; controller.recheck() },
    setNotify: (next: typeof notify) => { notify = next },
    setVisible: (next: boolean) => { visible = next; controller.recheck() },
    setDisplayed: (next: boolean) => { displayed = next; controller.recheck() },
    getRows: () => rows, request: () => saved!
  }
}

afterEach(() => vi.useRealTimers())

describe('admission reentry', () => {
  for (const change of ['options', 'rules', 'version'] as const) {
    it(`supersedes a validator replacing ${change} and keeps the draft`, async () => {
      const f = fixture()
      const replacement = vi.fn(() => f.accepted())
      let replace = true
      const validate = () => {
        if (!replace) return
        replace = false
        f.controller.configure({
          ...config,
          ...(change === 'options' ? { onCommit: replacement } : change === 'rules' ?
            { rowValidators: { sync: [() => [{ code: 'new-rule', message: 'Blocked by replacement.' }]] } } :
            { rowVersion: () => 'replacement' })
        })
      }
      const config = { ...f.config, rowValidators: { sync: [validate] } }
      f.controller.configure(config)
      f.edit()
      expect((await f.controller.commitEdit()).status).toBe('unavailable')
      expect(f.controller.present()?.raw).toBe('next')
      expect(f.onCommit).not.toHaveBeenCalled()
      expect(replacement).not.toHaveBeenCalled()
      const retry = await f.controller.commitEdit()
      expect(retry.status).toBe(change === 'options' ? 'awaiting-publication' : change === 'rules' ? 'invalid' : 'conflict')
      f.controller.dispose()
    })
  }

  it('allows equivalent option and rule-bundle recreation by reference to the same callbacks', async () => {
    const f = fixture()
    const validate = () => { f.controller.configure({ ...f.config, rowValidators: { columns: ['name'], sync: [validate] } }) }
    f.controller.configure({ ...f.config, rowValidators: { columns: ['name'], sync: [validate] } })
    f.edit()
    expect((await f.controller.commitEdit()).status).toBe('awaiting-publication')
    expect(f.onCommit).toHaveBeenCalledOnce()
    f.controller.dispose()
  })

  it.each(['eligibility', 'notification', 'schema', 'data', 'scope'] as const)(
    'blocks stale admission after synchronous %s reentry', async origin => {
      const f = fixture()
      const nextCommit = vi.fn(() => f.accepted())
      let ready = false
      if (origin === 'eligibility') f.setColumn({ kind: 'text', visible: true, editable: () => {
        if (ready) f.controller.configure({ ...f.config, onCommit: nextCommit })
        return true
      } })
      f.edit()
      ready = true
      f.setNotify(event => {
        if (event.type !== 'change' || event.state.phase !== 'saving') return
        if (origin === 'notification') f.controller.configure({ ...f.config, onCommit: nextCommit })
        if (origin === 'schema') f.setColumn({ kind: 'text', visible: true, editable: false })
        if (origin === 'data') f.replace(data('independent'))
        if (origin === 'scope') f.controller.configure({ ...f.config, scopeKey: 'new' })
      })
      expect((await f.controller.commitEdit()).status).toBe(origin === 'eligibility' ? 'unavailable' : 'superseded')
      expect(f.onCommit).not.toHaveBeenCalled()
      expect(nextCommit).not.toHaveBeenCalled()
      f.controller.dispose()
    })

  it('freezes both callbacks once dispatch starts', async () => {
    let f!: ReturnType<typeof fixture>
    const reconcile = vi.fn(() => { f.publish(data('next')) })
    const next = vi.fn(() => ({ status: 'rejected' } as const))
    f = fixture({ onCommit: () => {
      f.controller.configure({ ...f.config, onCommit: next, onReconcile: next })
      return f.accepted()
    }, onReconcile: reconcile })
    f.edit()
    expect((await f.controller.commitEdit()).status).toBe('awaiting-publication')
    expect((await f.controller.recover({ transactionId: f.request().transactionId, action: 'reconcile' })).status).toBe('committed')
    expect(next).not.toHaveBeenCalled()
    expect(reconcile).toHaveBeenCalledOnce()
  })
})

describe('recovery reentry', () => {
  it('retires a dispatch when persistence changes scope before publishing', async () => {
    let f!: ReturnType<typeof fixture>
    f = fixture({ onCommit: () => {
      f.controller.configure({ ...f.config, scopeKey: 'b' })
      expect(f.publish(data('wrong tenant'))).toBe(false)
      return f.accepted()
    } })
    f.edit()
    expect((await f.controller.commitEdit()).status).toBe('superseded')
    expect(f.request().signal.aborted).toBe(true)
    expect(f.getRows()).toEqual(data('original'))
    expect(f.changes.some(event => event.type === 'commit')).toBe(false)
  })

  it.each(['timeout', 'abandon', 'scope'] as const)('retires reconciliation after %s and ignores late outcomes', async action => {
    vi.useFakeTimers()
    let complete!: (outcome: GridEditPersistenceOutcome) => void
    let request!: GridEditReconcileRequest
    const f = fixture({
      onCommit: () => ({ status: 'indeterminate', reason: 'transport' }),
      onReconcile: next => { request = next; return new Promise(done => { complete = done }) }
    })
    f.edit()
    expect((await f.controller.commitEdit()).status).toBe('recovery')
    const reconcile = { transactionId: f.request().transactionId, action: 'reconcile' } as const
    const pending = f.controller.recover(reconcile)
    if (action === 'timeout') vi.advanceTimersByTime(30_000)
    else if (action === 'abandon') await f.controller.recover({ ...reconcile, action: 'abandon' })
    else f.controller.configure({ ...f.config, scopeKey: 'other' })
    await pending
    expect(request.signal.aborted).toBe(true)
    complete(f.accepted())
    await Promise.resolve()
    expect(f.controller.getState().recovery[0]?.outcome).toBe(action === 'scope' ? undefined : 'indeterminate')
    if (action === 'timeout') {
      const last = f.changes.at(-1)
      expect(last).toMatchObject({ type: 'recovery', recovery: { reconciling: false, cause: 'reload-failed' } })
    }
    expect(f.onCommit).toHaveBeenCalledOnce()
    f.controller.dispose()
  })

  it('keeps a contradictory rejection in recovery and rejects malformed canonical values', async () => {
    let f!: ReturnType<typeof fixture>
    f = fixture({ onCommit: () => {
      expect(f.publish(data('next'))).toBe(true)
      return { status: 'rejected' }
    }, onReconcile: () => ({ status: 'accepted', canonical: [{ address, value: {} }] }) })
    f.edit()
    const result = await f.controller.commitEdit()
    expect(result).toMatchObject({ status: 'recovery', recovery: { outcome: 'indeterminate', cause: 'unconfirmed' } })
    expect((await f.controller.recover({ transactionId: f.request().transactionId, action: 'reconcile' })))
      .toMatchObject({ status: 'recovery', recovery: { outcome: 'indeterminate', cause: 'invalid-receipt' } })
    expect(f.onCommit).toHaveBeenCalledOnce()
  })

  it('retains the accepted receipt through schema changes and requires a fresh compatible tag', async () => {
    const f = fixture()
    f.edit()
    expect((await f.controller.commitEdit()).status).toBe('awaiting-publication')
    f.setColumn({ kind: 'text', visible: true, editable: true, revision: 2 })
    expect(f.publish(data('next'))).toBe(true)
    expect(f.controller.getState().recovery[0]).toMatchObject({ cause: 'schema-changed', outcome: 'accepted' })
    f.setColumn({ kind: 'text', visible: true, editable: true })
    expect(f.controller.getState().phase).toBe('recovery')
    expect(f.publish(data('next'))).toBe(true)
    expect(f.controller.getState().phase).toBe('idle')
    expect(f.onCommit).toHaveBeenCalledOnce()
  })

  it('blocks an old reconciliation callback after scope retirement and ignores its receipt', async () => {
    let f!: ReturnType<typeof fixture>
    f = fixture({ onReconcile: request => {
      expect(request.signal.aborted).toBe(false)
      f.controller.configure({ ...f.config, scopeKey: 'b' })
      expect(request.signal.aborted).toBe(true)
      expect(f.publish(data('wrong tenant'))).toBe(false)
      return f.accepted()
    } })
    f.edit()
    await f.controller.commitEdit()
    const result = await f.controller.recover({ transactionId: f.request().transactionId, action: 'reconcile' })
    expect(result.status).toBe('superseded')
    expect(f.getRows()).toEqual(data('original'))
    expect(f.changes.at(-1)?.type).toBe('recovery')
    expect(f.onCommit).toHaveBeenCalledOnce()
  })

  it('recovers an older guarded row without changing another active draft or losing another guard', async () => {
    let f!: ReturnType<typeof fixture>
    const rows = [1, 2, 3].map(id => Object.freeze({ id, name: 'original' }))
    f = fixture({
      onCommit: request => ({ status: 'accepted', canonical: request.changes.map(change =>
        ({ address: change.address, value: 'next' })) }),
      onReconcile: request => {
        void expect(f.controller.recover({ transactionId: request.transactionId, action: 'abandon' }))
          .resolves.toEqual({ status: 'unavailable' })
        expect(f.controller.cancelEdit()).toBe(false)
        expect(f.controller.publish({ kind: 'local', token: request.publicationToken, data: rows })).toBe(true)
      }
    })
    f.replace(rows)
    const ids: string[] = []
    for (const rowKey of [1, 2]) {
      f.edit('next', { rowKey, columnKey: 'name' })
      expect((await f.controller.commitEdit()).status).toBe('awaiting-publication')
      const transactionId = f.request().transactionId
      ids.push(transactionId)
      await f.controller.recover({ transactionId, action: 'abandon' })
    }
    f.edit('third draft', { rowKey: 3, columnKey: 'name' })
    const result = await f.controller.recover({ transactionId: ids[0], action: 'reconcile' })
    expect(result.status).toBe('reconciled')
    expect(f.controller.getState().recovery.map(item => item.transactionId)).toEqual([ids[1]])
    expect(f.controller.present()).toMatchObject({ address: { rowKey: 3 }, raw: 'third draft' })
    expect(f.changes.slice(-2).map(event => event.type)).toEqual(['recovery', 'commit'])
    expect(f.onCommit).toHaveBeenCalledTimes(2)
    f.controller.dispose()
  })
})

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
