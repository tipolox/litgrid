import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { chromium, firefox, webkit } from 'playwright'
import { createServer } from 'vite'

const output = resolve(process.argv[2] ?? '.private/community-editing/inline-browser.json')
const server = await createServer({
  configFile: false, server: { host: '127.0.0.1', port: 5230, strictPort: true },
  optimizeDeps: { noDiscovery: true, include: ['@tipolox/litgrid-web'] },
  plugins: [{
    name: 'editing-browser-fixture',
    configureServer(vite) {
      vite.middlewares.use('/inline-editing', (_req, res) => {
        const document = `<!doctype html><title>Inline editing</title>
          <button id="before">Before</button><main></main><button id="after">After</button>
          <script type="module" src="/packages/grid-web/dist/index.js"></script>`
        res.setHeader('content-type', 'text/html')
        res.end(document)
      })
    }
  }]
})
const cases = []
const errors = []
const check = (name, details = {}) => cases.push({ name, ...details })
async function makeGrid(page, kind, enabled = true) {
  await page.evaluate(async ({ kind, enabled }) => {
    document.querySelector('main').replaceChildren()
    const grid = document.createElement('yc-grid')
    grid.style.width = '420px'
    grid.viewportHeight = 160
    grid.screenReaderAnnouncements = false
    grid.config = { selection: { mode: 'multi-row', rowKey: 'id', scopeKey: 'a' } }
    let calls = 0
    const renderer = value => { calls++; return String(value) }
    grid.columns = ['id', 'name', 'other', ...Array.from({ length: 35 }, (_, i) => `wide-${i}`)].map(key => ({
      key, width: 110, render: renderer,
      ...(key === 'name' || key === 'other' ? { edit: { editable: true } } : {})
    }))
    const rows = Object.freeze(Array.from({ length: 200 }, (_, id) => Object.freeze({ id, name: `row ${id}`, other: 'secondary' })))
    grid.data = rows
    const state = window.scenario = { grid, rows, saves: 0, events: [], originalRows: rows, calls: () => calls }
    grid.addEventListener('grid-editing-change', event => state.events.push(event.detail.type))
    if (enabled) grid.editing = {
      mode: 'inline', onCommit(request) {
        state.saves++
        state.request = request
        const [change] = request.changes
        state.publish = () => {
          state.rows = Object.freeze(state.rows.map(row => row.id === change.address.rowKey
            ? Object.freeze({ ...row, [change.address.columnKey]: change.proposedValue }) : row))
          return grid.getEditing()?.publish({ kind: 'local', token: request.publicationToken, data: state.rows })
        }
        const receipt = { status: 'accepted', canonical: [{ address: change.address, value: change.proposedValue }] }
        if (kind === 'deferred') return new Promise(resolve => { state.accept = () => resolve(receipt) })
        if (kind === 'rejected') return { status: 'rejected' }
        state.publish()
        return receipt
      }
    }
    document.querySelector('main').append(grid)
    await grid.updateComplete
  }, { kind, enabled })
}

function cell(page, row, column) {
  return page.locator(`yc-grid [role=gridcell][data-row-index="${row}"][data-column-index="${column}"]`)
}

async function focus(page, row, column) {
  await cell(page, row, column).focus()
  await page.evaluate(() => window.scenario.grid.updateComplete)
}

async function run(page) {
  const input = page.locator('yc-grid .inline-editor input')
  const counts = []
  for (const enabled of [false, true]) {
    await makeGrid(page, 'success', enabled)
    counts.push(await page.evaluate(() => ({
      renders: window.scenario.calls(), capability: !!window.scenario.grid.getEditing(),
      mounted: !!window.scenario.grid.shadowRoot.querySelector('.inline-editor')
    })))
  }
  assert.equal(counts[0].renders, counts[1].renders)
  assert.deepEqual(counts.map(row => [row.capability, row.mounted]), [[false, false], [true, false]])
  await focus(page, 0, 1)
  const renderCount = await page.evaluate(() => window.scenario.calls())
  await page.keyboard.press('F2')
  await input.waitFor()
  assert.equal(await input.getAttribute('aria-label'), 'name, row 0')
  const originalInput = await input.elementHandle()
  await input.fill('cancelled')
  await page.keyboard.press('Escape')
  assert.equal(await input.count(), 0)
  assert.equal(await originalInput.evaluate(node => node.isConnected), false)
  assert.equal(await page.evaluate(() => window.scenario.calls()), renderCount)
  assert.equal(await page.evaluate(() => window.scenario.saves), 0)
  check('opted-out renderer parity, F2, cancel and exactly one attached input', { counts, targetedRendererCalls: 0 })

  await cell(page, 0, 1).dblclick()
  await input.fill('canonical')
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => window.scenario.grid.getEditing().getState().phase === 'idle')
  assert.match(await cell(page, 0, 1).textContent(), /canonical/)
  assert.equal(await page.evaluate(() => window.scenario.originalRows[0].name), 'row 0')
  assert.equal(await page.evaluate(() => window.scenario.saves), 1)
  check('double-click and Enter use explicit adoption with frozen source rows')

  await focus(page, 0, 1)
  await page.keyboard.press('F2')
  await input.dispatchEvent('compositionstart')
  await page.keyboard.press('Enter')
  assert.equal(await input.count(), 1)
  assert.equal(await page.evaluate(() => window.scenario.saves), 1)
  await input.dispatchEvent('compositionend')
  await input.fill('tabbed')
  await page.keyboard.press('Tab')
  await page.waitForFunction(() => document.querySelector('yc-grid').shadowRoot.activeElement?.dataset.columnIndex === '2')
  await page.keyboard.press('F2')
  await input.fill('shift tab')
  await page.keyboard.press('Shift+Tab')
  await page.waitForFunction(() => document.querySelector('yc-grid').shadowRoot.activeElement?.dataset.columnIndex === '1')
  check('IME, Tab and Shift+Tab with trusted keyboard')

  for (const axis of ['row', 'column']) {
    await page.keyboard.press('F2')
    await input.fill(`${axis} buffer`)
    const originalInput = await input.elementHandle()
    const viewport = page.locator('yc-grid .viewport')
    await viewport.evaluate((node, axis) => {
      if (axis === 'row') node.scrollTop = 1200
      else node.scrollLeft = 1400
    }, axis)
    await page.waitForFunction(() => window.scenario.grid.getEditing().getState().active?.suspended)
    assert.equal(await input.count(), 0)
    assert.equal(await originalInput.evaluate(node => node.isConnected), false)
    await viewport.evaluate(node => { node.scrollTop = 0; node.scrollLeft = 0 })
    await cell(page, 0, 1).waitFor()
    assert.equal(await input.count(), 0)
    assert.equal(await page.evaluate(() => window.scenario.grid.getEditing().resumeEdit()), true)
    assert.equal(await input.inputValue(), `${axis} buffer`)
    await page.keyboard.press('Escape')
  }
  assert.equal(await page.evaluate(() => window.scenario.saves), 3)
  check('both virtual axes suspend and dispose with explicit resume and no writes')

  await makeGrid(page, 'deferred')
  await focus(page, 0, 1)
  await page.keyboard.press('F2')
  await input.fill('late authority')
  await page.keyboard.press('Tab')
  await page.locator('#after').focus()
  assert.equal(await input.count(), 0)
  assert.equal(await page.evaluate(() => { window.scenario.accept(); return window.scenario.publish() }), true)
  await page.waitForFunction(() => window.scenario.grid.getEditing().getState().phase === 'idle')
  assert.equal(await page.evaluate(() => document.activeElement.id), 'after')
  check('external focus wins over delayed authoritative settlement')

  await makeGrid(page, 'deferred')
  await focus(page, 0, 1)
  await page.keyboard.press('F2')
  await input.fill('retired')
  await page.keyboard.press('Enter')
  const isolation = await page.evaluate(async () => {
    const { grid, request, accept } = window.scenario
    const stale = grid.getEditing()
    grid.config = { selection: { rowKey: 'id', scopeKey: 'b' } }
    const during = grid.getEditing()
    grid.data = [{ id: 0, name: 'tenant b' }]
    grid.config = { selection: { rowKey: 'id', scopeKey: 'a' } }
    grid.data = [{ id: 0, name: 'tenant a again' }]
    const published = stale.publish({ kind: 'local', token: request.publicationToken, data: [{ id: 0, name: 'wrong' }] })
    accept()
    await grid.updateComplete
    const current = grid.getEditing()
    return { published, same: current === stale, blockedDuringScope: during === null, aborted: request.signal.aborted,
      phase: current.getState().phase, editor: !!grid.shadowRoot.querySelector('.inline-editor') }
  })
  assert.deepEqual(isolation, { published: false, same: false, blockedDuringScope: true, aborted: true, phase: 'idle', editor: false })
  check('A to B to A scope changes retire editor, token, command and focus generations')

  await makeGrid(page, 'success')
  await page.evaluate(() => {
    const state = window.scenario
    const { grid } = state
    state.options = { ...grid.editing, scopeKey: 'A' }
    grid.editing = state.options
    grid.data = state.rows
    state.stale = grid.getEditing()
    grid.editing = { ...state.options, scopeKey: 'B' }
    grid.editing = undefined
    grid.editing = { ...state.options, scopeKey: 'B' }
    if (grid.getEditing()) throw Error('Re-enabling B unlocked A authority')
    if (!grid.refreshData() || grid.getEditing()) throw Error('Refreshing A unlocked B')
  })
  await focus(page, 0, 1)
  await page.keyboard.press('F2')
  assert.equal(await input.count(), 0)
  const resumedScope = await page.evaluate(async () => {
    const { grid, options, stale } = window.scenario
    const address = { rowKey: 0, columnKey: 'name' }
    grid.selectRowByKey(1)
    let during = false
    grid.addEventListener('selection-change', () => {
      grid.editing = undefined
      grid.editing = { ...options, scopeKey: 'B' }
      during = !grid.getEditing() && !stale.beginEdit(address)
    }, { once: true })
    grid.data = [{ id: 0, name: 'interrupted B data' }]
    const blocked = !grid.getEditing()
    grid.data = [{ id: 0, name: 'fresh B data' }]
    await grid.updateComplete
    return { during, blocked, stale: stale.beginEdit(address), available: !!grid.getEditing() }
  })
  assert.deepEqual(resumedScope, { during: true, blocked: true, stale: false, available: true })
  await focus(page, 0, 1)
  await page.keyboard.press('F2')
  assert.equal(await input.inputValue(), 'fresh B data')
  await page.keyboard.press('Escape')
  assert.equal(await page.evaluate(() => window.scenario.saves), 0)
  check('Scope authority survives disable and re-enable, including synchronous adoption', resumedScope)

  await makeGrid(page, 'success')
  await page.evaluate(async () => {
    const { grid } = window.scenario
    grid.columns = [{ key: 'name', edit: { editable: true } }]
    grid.data = Object.freeze([Object.freeze({ id: 0, name: 'last' })])
    window.scenario.rows = Object.freeze([Object.freeze({ id: 0, name: 'last' })])
    await grid.updateComplete
  })
  await focus(page, 0, 0)
  await page.keyboard.press('F2')
  await input.fill('leave grid')
  await page.keyboard.press('Tab')
  await page.waitForFunction(() => document.activeElement.id === 'after')
  check('forward Tab at the last editable cell hands focus to the next control')

  await makeGrid(page, 'success')
  await page.evaluate(async () => {
    const { grid } = window.scenario
    grid.sortBy('name', 'asc')
    await grid.updateComplete
  })
  await focus(page, 0, 1)
  await page.keyboard.press('F2')
  await input.fill('zzz moves to the end')
  await page.keyboard.press('Tab')
  await page.waitForFunction(() => {
    const { shadowRoot } = window.scenario.grid
    return shadowRoot.activeElement?.dataset.rowIndex === '199' && shadowRoot.activeElement?.dataset.columnIndex === '2'
  })
  check('Tab resolves the keyed neighbor after sorted adoption, including offscreen focus')

  await makeGrid(page, 'success')
  await page.evaluate(async () => {
    const { grid } = window.scenario
    grid.columns = [{ key: 'name', edit: { editable: true } }]
    grid.setFilter({ columnKey: 'name', operator: 'contains', value: 'row' })
    await grid.updateComplete
  })
  await focus(page, 0, 0)
  await page.keyboard.press('F2')
  await input.fill('filtered away')
  await page.keyboard.press('Tab')
  await page.waitForFunction(() => window.scenario.grid.shadowRoot.activeElement?.textContent.includes('row 1'))
  check('filtered adoption restores the previously captured keyed neighbor when the edited row disappears')

  await makeGrid(page, 'success')
  await focus(page, 0, 1)
  const lifecycle = await page.evaluate(() => {
    const { grid, calls, rows } = window.scenario
    const refs = window.editingRetired = []
    const before = calls()
    const address = { rowKey: 0, columnKey: 'name' }
    for (let iteration = 0; iteration < 1000; iteration++) {
      const api = grid.getEditing()
      if (!api.beginEdit(address)) throw Error('Unable to start cycle ' + iteration)
      const hosts = grid.shadowRoot.querySelectorAll('.inline-editor')
      if (hosts.length !== 1) throw Error('Expected one editor host per cycle')
      refs.push(new WeakRef(hosts[0]))
      if (!api.cancelEdit() || hosts[0].isConnected) throw Error('Cancelled host remains attached')
    }
    const targetedRendererCalls = calls() - before
    for (let iteration = 0; iteration < 10; iteration++) {
      const prior = grid.getEditing()
      grid.editing = { ...grid.editing, scopeKey: iteration }
      grid.data = rows
      if (grid.getEditing() === prior || prior.beginEdit(address)) throw Error('Old scope survived')
    }
    return { cycles: refs.length, retiredScopes: 10, targetedRendererCalls }
  })
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('HeapProfiler.collectGarbage')
  await cdp.send('HeapProfiler.collectGarbage')
  const retained = await page.evaluate(() => window.editingRetired.filter(ref => ref.deref()).length)
  await cdp.detach()
  assert.equal(retained, 0)
  assert.equal(lifecycle.targetedRendererCalls, 0)
  check('repeated editing disposal and scope invalidation', { ...lifecycle, retained })
}

async function verifyBuiltInEditors(page) {
  await page.evaluate(async () => {
    document.querySelector('main').replaceChildren()
    const grid = document.createElement('yc-grid')
    grid.style.width = '1000px'
    grid.screenReaderAnnouncements = false
    grid.config = { selection: { rowKey: 'id', mode: 'multi-row' } }
    grid.columns = [
      { key: 'name', edit: { editable: true, rules: { required: true, minLength: 2 } } },
      { key: 'stock', edit: { editable: true, editor: { kind: 'number', nullable: true }, rules: { min: 0 } } },
      { key: 'date', edit: { editable: true, editor: { kind: 'date' } } },
      { key: 'enabled', edit: { editable: true, editor: { kind: 'checkbox' } } },
      { key: 'optional', edit: { editable: true, editor: { kind: 'checkbox', nullable: true } } },
      { key: 'choice', edit: { editable: true, editor: { kind: 'select', options: [
        { value: '0', label: 'Text zero' }, { value: 0, label: 'Number zero' }, { value: null, label: 'None' }
      ] } } },
      { key: 'limit', edit: { editable: false } },
      { key: 'conditional', edit: { editable: ({ row }) => !row.locked } }
    ].map(column => ({ width: 110, ...column }))
    let rows = Object.freeze([Object.freeze({ id: 1, name: 'Ada', stock: 2, date: '2024-01-01', enabled: true,
      optional: false, choice: 'unlisted', limit: 5, conditional: 'fixed', locked: true })])
    const values = window.editorValues = []
    grid.editing = {
      mode: 'inline',
      rowValidators: {
        columns: ['stock', 'limit'], sync: [context => context.getValue('stock') > context.getValue('limit')
          ? [{ code: 'stock-limit', message: 'Stock exceeds the limit.', columnKey: 'limit' }] : []]
      },
      onCommit(request) {
        const [change] = request.changes
        values.push([change.address.columnKey, change.proposedValue])
        rows = Object.freeze([Object.freeze({ ...rows[0], [change.address.columnKey]: change.proposedValue })])
        grid.getEditing().publish({ kind: 'local', token: request.publicationToken, data: rows })
        return { status: 'accepted', canonical: [{ address: change.address, value: change.proposedValue }] }
      }
    }
    grid.data = rows
    document.querySelector('main').append(grid)
    await grid.updateComplete
    window.editorGrid = grid
  })
  const grid = page.locator('yc-grid')
  const edit = grid.locator('.inline-editor :is(input, select)')
  const begin = async column => {
    const opened = await page.evaluate(columnKey => window.editorGrid.getEditing().beginEdit({ rowKey: 1, columnKey }), column)
    assert.equal(opened, true)
    await edit.waitFor()
  }
  const assertRejected = async (message, key = 'Enter') => {
    await page.keyboard.press(key)
    await edit.waitFor()
    assert.equal(await edit.getAttribute('aria-invalid'), 'true')
    const labelId = await edit.getAttribute('aria-describedby')
    assert.equal(await grid.locator(`#${labelId}`).textContent(), message)
  }
  const commit = async (key = 'Enter') => {
    await page.keyboard.press(key)
    await edit.waitFor({ state: 'detached' })
  }
  await begin('name')
  await edit.fill(' ')
  await assertRejected('Enter a value.')
  await page.locator('#after').focus()
  await edit.waitFor({ state: 'detached' })
  const message = grid.locator('#litgrid-editing-message')
  assert.equal(await message.textContent(), 'Enter a value.')
  const resumeButton = grid.getByRole('button', { name: 'Resume editing' })
  await resumeButton.focus()
  await page.keyboard.press('Enter')
  assert.equal(await edit.inputValue(), ' ')
  await page.keyboard.press('Escape')
  check('E2 validation remains accessible after suspension and resumes with the raw input')

  await begin('stock')
  await edit.fill('2kg')
  await assertRejected('Enter a finite number.')
  await edit.fill('6')
  await assertRejected('Stock exceeds the limit.')
  assert.deepEqual(await page.evaluate(() => window.editorValues), [])
  await edit.fill('0')
  await commit()
  await begin('stock')
  await edit.fill('')
  await commit()
  await begin('date')
  await edit.fill('2023-02-29')
  await assertRejected('Enter a valid date in YYYY-MM-DD format.')
  await edit.fill('2024-02-29')
  await commit()
  check('E2 numbers, date and cross-field validation gate persistence')

  await begin('enabled')
  assert.equal(await edit.isChecked(), true)
  await page.keyboard.press('Space')
  assert.equal(await edit.isChecked(), false)
  assert.equal(await page.evaluate(() => window.editorGrid.getSelectionSnapshot().rowIndexes.length), 0)
  await commit()
  await begin('optional')
  await edit.selectOption({ label: 'No value' })
  await commit('Tab')
  await begin('choice')
  assert.equal(await edit.inputValue(), 'unavailable')
  await assertRejected('Choose an available option.', 'Control+Enter')
  assert.equal(await edit.evaluate(node => node.getRootNode().activeElement === node), true)
  await edit.selectOption({ label: 'Number zero' })
  await page.keyboard.press('Space')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await page.keyboard.press('Escape')
  assert.equal(await edit.count(), 1, 'Native popup keys leave grid editing active')
  assert.equal(await page.evaluate(() => window.editorValues.length), 5, 'Native popup keys do not persist')
  await edit.selectOption({ label: 'Number zero' })
  await commit('Control+Enter')
  assert.deepEqual(await page.evaluate(() => window.editorValues), [
    ['stock', 0], ['stock', null], ['date', '2024-02-29'], ['enabled', false], ['optional', null], ['choice', 0]
  ])
  check('E2 native checkbox and typed select preserve false, zero and null')
  await begin('choice')
  await edit.selectOption({ label: 'Text zero' })
  await page.keyboard.press('Control+Delete')
  assert.equal(await edit.count(), 0)
  assert.equal(await page.evaluate(() => window.editorValues.length), 6)
  await begin('optional')
  await edit.selectOption({ label: 'Unchecked' })
  await commit('Shift+Tab')
  check('Native pickers own plain Enter and Escape, with explicit commit, cancellation and directional Tab')

  const unavailable = await page.evaluate(() => ['limit', 'conditional'].map(columnKey =>
    window.editorGrid.getEditing().beginEdit({ rowKey: 1, columnKey })))
  assert.deepEqual(unavailable, [false, false])
  const geometries = []
  for (const [theme, height] of [['light', 36], ['dark', 56]]) {
    await page.evaluate(async ({ theme, height }) => {
      const grid = window.editorGrid
      grid.theme = theme
      if (height !== 36) grid.setRowHeight(0, height)
      await grid.updateComplete
    }, { theme, height })
    await begin('name')
    const bounds = await edit.boundingBox()
    const cellBounds = await cell(page, 0, 0).boundingBox()
    assert(bounds.height > 0 && bounds.height <= cellBounds.height)
    assert(bounds.width > 0 && bounds.width <= cellBounds.width)
    assert(bounds.y >= cellBounds.y && bounds.y + bounds.height <= cellBounds.y + cellBounds.height)
    geometries.push({ theme, height: cellBounds.height, editorHeight: bounds.height })
    await page.keyboard.press('Escape')
  }
  assert(geometries[1].editorHeight > geometries[0].editorHeight)
  check('E2 conditional eligibility and geometry with light, dark, fixed and variable rows', { geometries })

  await page.evaluate(() => {
    const grid = window.editorGrid
    window.busySaves = 0
    grid.editing = { ...grid.editing, onCommit: () => {
      window.busySaves++
      return new Promise(() => {})
    } }
  })
  await begin('choice')
  await edit.selectOption({ label: 'Text zero' })
  await page.keyboard.press('Control+Enter')
  assert.equal(await edit.getAttribute('aria-disabled'), 'true')
  const busyValue = await edit.inputValue()
  for (const key of ['Space', 'ArrowDown', 'Enter', 'Escape', 'Control+Enter', 'Control+Delete']) await page.keyboard.press(key)
  assert.equal(await edit.inputValue(), busyValue)
  assert.equal(await page.evaluate(() => window.busySaves), 1)
  check('Busy picker consumes mutation and save keys while its write is in flight')
}

async function sparseNavigation(page) {
  for (const [fixture, direction] of [['first', 1], ['last', -1], ['ends', 1], ['ends', -1], ['page', 1], ['page', -1]]) {
    const result = await page.evaluate(async ({ fixture, direction }) => {
      const grid = document.createElement('yc-grid')
      grid.style.width = '1000px'
      grid.screenReaderAnnouncements = false
      grid.config = { selection: { rowKey: 'id' }, pagination: { enabled: fixture === 'page', pageSize: 50 } }
      let calls = 0
      grid.columns = [{ key: 'name', width: 120, edit: { editable: ({ row }) => {
        calls++
        return fixture === 'first' ? row.id === 0 : fixture === 'last' ? row.id === 99999
          : fixture === 'page' ? row.id === 0 || row.id === 98 : row.id === 0 || row.id === 99999
      } } }, ...Array.from({ length: 119 }, (_, index) => ({ key: 'c' + index, width: 120 }))]
      grid.data = Array.from({ length: 100000 }, (_, id) => ({ id, name: id % 2 === 0 ? 'even' : 'odd' }))
      grid.editing = { mode: 'inline', onCommit: () => { throw Error('Navigation probe must not save') } }
      if (fixture === 'page') grid.setFilter({ columnKey: 'name', operator: 'equals', value: 'even' })
      document.querySelector('main').replaceChildren(grid)
      await grid.updateComplete
      const rowKey = direction === 1 ? 0 : fixture === 'page' ? 98 : 99999
      const expected = fixture === 'first' || fixture === 'last' ? null : direction === -1 ? 0 : fixture === 'page' ? 98 : 99999
      const samples = []
      const frame = () => new Promise(done => requestAnimationFrame(done))
      for (let trial = 0; trial < 7; trial++) {
        calls = 0
        await frame()
        const start = performance.now()
        const pending = grid.nextEditAddress({ rowKey, columnKey: 'name' }, direction)
        const sync = performance.now() - start
        const address = await pending
        const search = performance.now() - start
        if ((address?.rowKey ?? null) !== expected) throw Error('Skipped or retargeted eligible row')
        await frame()
        await frame()
        if (trial >= 2) samples.push({ sync, search, usableProxy: performance.now() - start, calls })
      }
      window.sparseGrid = { grid, rowKey, expected }
      return { rows: 100000, columns: 120, fixture, direction, expected, samples }
    }, { fixture, direction })
    if (fixture === 'ends' || fixture === 'page') {
      await page.evaluate(() => {
        const { grid, rowKey } = window.sparseGrid
        if (!grid.getEditing().beginEdit({ rowKey, columnKey: 'name' })) throw Error('Could not stage sparse keyboard case')
      })
      await page.locator('yc-grid .inline-editor input').waitFor()
      await page.evaluate(() => {
        window.sparseGrid.grid.addEventListener('keydown', () => { window.sparseGrid.keyStarted = performance.now() }, { capture: true, once: true })
      })
      await page.keyboard.press(direction === 1 ? 'Tab' : 'Shift+Tab')
      await page.waitForFunction(() => {
        const { grid, expected } = window.sparseGrid
        const cell = grid.shadowRoot.activeElement
        return cell?.matches('[role="gridcell"]') && grid.editAddress(Number(cell.dataset.rowIndex), 'name')?.rowKey === expected
      })
      result.trustedFocusMs = await page.evaluate(async () => {
        await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))
        return performance.now() - window.sparseGrid.keyStarted
      })
    }
    check('Sparse navigation', result)
  }
}

async function presentationIsolation(page) {
  const results = await page.evaluate(async () => {
    const grid = document.createElement('yc-grid')
    grid.style.width = '420px'
    grid.viewportHeight = 160
    grid.screenReaderAnnouncements = false
    grid.config = { selection: { rowKey: 'id' } }
    let traces = []
    let rows = Array.from({ length: 100 }, (_, id) => ({ id, name: 'original ' + id, decoration: 'v1' }))
    let disposition = 'rejected'
    let request
    const renderer = key => (value, row, index) => {
      let work = key.length
      for (let iteration = 0; iteration < 500; iteration++) work = Math.imul(work + iteration, 31)
      traces.push({ row: row.id, key, value: String(value), index })
      return `${String(value)} ${row.decoration} ${work}`
    }
    grid.columns = [{ key: 'name', width: 120, render: renderer('name'), edit: { editable: true, rules: { required: true } } },
      ...Array.from({ length: 50 }, (_, index) => ({ key: 'c' + index, width: 120, render: renderer('c' + index) }))]
    grid.data = rows
    grid.editing = { mode: 'inline', onCommit(next) {
      request = next
      return disposition === 'rejected' ? { status: 'rejected' }
        : { status: 'accepted', canonical: [{ address: next.changes[0].address, value: 'proposal' }] }
    } }
    document.querySelector('main').replaceChildren(grid)
    await grid.updateComplete
    const phase = []
    const root = grid.shadowRoot
    const viewport = root.querySelector('.viewport')
    const address = { rowKey: 0, columnKey: 'name' }
    const api = grid.getEditing()
    const input = () => root.querySelector('.inline-editor input')
    const preview = () => root.querySelector('.inline-edit-preview')
    const frame = () => new Promise(done => requestAnimationFrame(done))
    const set = value => {
      const control = input()
      control.value = value
      control.dispatchEvent(new InputEvent('input', { bubbles: true }))
    }
    const assert = (condition, message) => { if (!condition) throw Error(message) }
    const sample = async (label, task, expectedPreview = 0, ordinary = false) => {
      traces = []
      await task()
      await grid.updateComplete
      const proposed = traces.filter(entry => entry.value === 'proposal')
      assert(proposed.length === expectedPreview && proposed.every(entry => entry.row === 0 && entry.key === 'name'), 'Preview renderer mismatch ' + label)
      if (!ordinary) assert(traces.length === expectedPreview,
        'Unrelated presentation renderer work ' + label + ': ' + traces.length)
      phase.push({ label, ordinary, count: traces.length, calls: traces })
    }
    const scroll = async (top, left) => {
      viewport.scrollTop = top
      viewport.scrollLeft = left
      viewport.dispatchEvent(new Event('scroll'))
      await frame()
      await frame()
      await grid.updateComplete
    }
    await frame()
    await frame()
    await grid.updateComplete
    await sample('start', () => api.beginEdit(address))
    await sample('cancel', () => api.cancelEdit())
    await sample('validation rejection', async () => {
      assert(api.beginEdit(address), 'start')
      set('')
      assert((await api.commitEdit()).status === 'invalid', 'invalid')
    })
    await sample('staged rejection', async () => {
      set('proposal')
      assert((await api.commitEdit()).status === 'rejected', 'rejected')
    })
    const retiredVertical = input().parentNode
    await sample('vertical suspension', () => scroll(960, 0), 0, true)
    assert(!retiredVertical.isConnected && api.getState().active.suspended, 'vertical host retained')
    await sample('return with single proposed-value preview', () => scroll(0, 0), 1, true)
    assert(preview()?.closest('[data-row-index]').dataset.rowIndex === '0', 'Preview attached to recycled row')
    await sample('same-reference authoritative presentation', async () => {
      rows[0].decoration = 'v2'
      grid.refreshData()
      await grid.updateComplete
      assert(preview()?.textContent.includes('v2'), 'Same-reference preview retained stale authority')
    }, 1, true)
    await sample('immutable authoritative replacement', async () => {
      rows = rows.map(row => row.id === 0 ? { ...row, decoration: 'v3' } : row)
      grid.data = rows
      await grid.updateComplete
      assert(preview()?.textContent.includes('v3'), 'Replacement preview retained stale row')
    }, 1, true)
    await sample('explicit resume', () => { assert(api.resumeEdit(), 'resume'); assert(!preview(), 'preview overlaps editor') })
    const retiredHorizontal = input().parentNode
    await sample('horizontal suspension', () => scroll(0, 1250), 0, true)
    assert(!retiredHorizontal.isConnected && api.getState().active.suspended, 'horizontal host retained')
    await sample('second return with targeted preview', () => scroll(0, 0), 1, true)
    await sample('resume after horizontal scroll', () => api.resumeEdit())
    disposition = 'accepted'
    await sample('awaiting publication', async () => {
      assert((await api.commitEdit()).status === 'awaiting-publication', 'missing acceptance')
    })
    await sample('mismatched tagged authority enters recovery', async () => {
      api.publish({ kind: 'local', data: rows, token: request.publicationToken })
      assert(api.getState().phase === 'recovery', 'expected mismatch')
    }, 0, true)
    await sample('abandonment and editor disposal', async () => {
      assert((await api.recover({ transactionId: request.transactionId, action: 'abandon' })).status === 'abandoned', 'abandon')
    })
    await sample('scope retirement', () => {
      grid.editing = { ...grid.editing, scopeKey: 'b' }
      assert(!api.beginEdit(address), 'old scope retained')
      assert(!root.querySelector('.inline-editor'), 'old editor retained')
    })
    return phase
  })
  check('Presentation isolation by row and column', { phases: results })
}

async function optionalEditingStyles(page) {
  const result = await page.evaluate(async () => {
    const grid = document.createElement('yc-grid')
    grid.style.width = '400px'
    grid.config = { selection: { rowKey: 'id' } }
    grid.columns = [{ key: 'name', edit: { editable: true } }]
    grid.data = [{ id: 0, name: 'Ada' }]
    document.querySelector('main').replaceChildren(grid)
    await grid.updateComplete
    await grid.updateComplete
    const root = grid.shadowRoot
    const sheets = () => root.adoptedStyleSheets.length + root.querySelectorAll('style').length
    const base = sheets()
    const disabled = !grid.getEditing() && !grid.inlineHost && !grid.editingState
    const disabledRules = [...root.adoptedStyleSheets].some(sheet => [...sheet.cssRules]
      .some(rule => rule.cssText.includes('.inline-editor'))) || !!root.querySelector('style[data-litgrid-editor]')
    grid.editing = { mode: 'inline', onCommit: () => ({ status: 'rejected' }) }
    const idleSheets = sheets()
    const api = grid.getEditing()
    const started = api.beginEdit({ rowKey: 0, columnKey: 'name' })
    const activeSheets = sheets()
    const configured = getComputedStyle(root.querySelector('.inline-editor')).position
    grid.editing = undefined
    const retiredSheets = sheets()
    const retired = !grid.getEditing() && !grid.inlineHost && !grid.editingState &&
      !api.beginEdit({ rowKey: 0, columnKey: 'name' })
    return { disabled, disabledRules, base, idleSheets, activeSheets, retiredSheets, configured, started, retired }
  })
  assert.equal(result.disabled, true)
  assert.equal(result.disabledRules, false)
  assert.equal(result.started, true)
  assert.equal(result.retired, true)
  assert.equal(result.configured, 'absolute')
  assert.equal(result.idleSheets, result.base)
  assert.equal(result.activeSheets, result.base + 1)
  assert.equal(result.retiredSheets, result.base)
  check('Editing bookkeeping and stylesheet allocation follow opt-in and first use', result)
}

async function batchEditing(page) {
  const target = (row, key) => ({ rowKey: row, columnKey: key })
  await makeGrid(page, 'accepted', false)
  await page.evaluate(async () => {
    const s = window.scenario
    const { grid } = s
    grid.config = { selection: { rowKey: 'id' }, pagination: { enabled: true, pageSize: 25 } }
    grid.editing = { mode: 'batch', onCommit(request) {
      s.saves++
      s.request = request
      return { status: 'accepted', canonical: request.changes.map(({ address, proposedValue }) => ({ address, value: proposedValue })) }
    } }
    s.api = grid.getEditing()
    if (!s.api.beginBatch()) throw Error('Batch failed to open')
    await grid.updateComplete
    await new Promise(requestAnimationFrame)
    await grid.updateComplete
  })
  const input = page.locator('yc-grid .inline-editor input')
  const stage = async (row, column, value, key) => {
    await focus(page, row, column)
    await page.keyboard.press('F2')
    await input.fill(value)
    await page.keyboard.press(key)
    await input.waitFor({ state: 'detached' })
  }
  const baseline = await page.evaluate(() => window.scenario.calls())
  await stage(0, 1, 'zz staged', 'Enter')
  const after = await page.evaluate(() => window.scenario.calls())
  assert.equal(after - baseline, 1, 'Stage invokes just the edited renderer')
  assert.equal(await cell(page, 0, 1).locator('.inline-edit-preview').textContent(), 'zz staged')
  await stage(0, 2, 'other staged', 'Shift+Tab')
  assert.equal(await cell(page, 0, 1).evaluate(node => node.getRootNode().activeElement === node), true)
  assert.equal(await page.evaluate(() => window.scenario.saves), 0)
  assert.equal(await page.evaluate(() => window.scenario.rows[0].name), 'row 0')
  const review = page.getByText('Review changes (2 cells, 1 row)', { exact: true })
  await review.focus()
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: /Revert name, row 0/i }).waitFor({ state: 'visible' })
  await page.evaluate(async () => {
    const { grid } = window.scenario
    grid.sortBy('name', 'asc')
    await grid.updateComplete
    if (grid.shadowRoot.querySelector('.inline-edit-preview')?.textContent !== 'zz staged') {
      throw Error('The proposed value changed committed ordering')
    }
    grid.setQuickSearch('zz staged')
    await grid.updateComplete
  })
  assert.equal(await page.locator('yc-grid .inline-edit-preview').count(), 0)
  await page.getByRole('button', { name: /Revert Other, row 0/i }).click()
  assert.equal(await page.evaluate(() => window.scenario.api.getPendingChanges().length), 1)
  await page.evaluate(async () => {
    const { grid } = window.scenario
    grid.clearQuickSearch()
    grid.clearSort()
    grid.setPage(1)
    await grid.updateComplete
  })
  assert.equal(await page.locator('yc-grid .inline-edit-preview').count(), 0)
  await page.evaluate(async () => {
    const { grid } = window.scenario
    grid.setPage(0)
    await grid.updateComplete
  })
  assert.equal(await cell(page, 0, 1).locator('.inline-edit-preview').textContent(), 'zz staged')
  const viewport = page.locator('yc-grid .viewport')
  for (const axis of ['row', 'column']) {
    await viewport.evaluate(async (node, axis) => {
      if (axis === 'row') node.scrollTop = 550
      else node.scrollLeft = 900
      node.dispatchEvent(new Event('scroll'))
      await new Promise(requestAnimationFrame)
      await node.getRootNode().host.updateComplete
    }, axis)
    assert.equal(await page.locator('yc-grid .inline-edit-preview').count(), 0)
    await viewport.evaluate(async node => {
      node.scrollTop = node.scrollLeft = 0
      node.dispatchEvent(new Event('scroll'))
      await new Promise(requestAnimationFrame)
      await node.getRootNode().host.updateComplete
    })
    assert.equal(await cell(page, 0, 1).locator('.inline-edit-preview').textContent(), 'zz staged')
  }
  await page.getByRole('button', { name: 'Save batch' }).click()
  const persisted = await page.evaluate(async address => {
    const { grid, request, api, rows, saves } = window.scenario
    const saved = Object.freeze(rows.map(row => row.id === address.rowKey
      ? Object.freeze({ ...row, name: request.changes[0].proposedValue }) : row))
    const published = api.publish({ kind: 'local', data: saved, token: request.publicationToken })
    await grid.updateComplete
    return { saves, published, batchOpen: api.getState().batchOpen, original: rows[0].name,
      mountedEditors: grid.shadowRoot.querySelectorAll('.inline-editor input').length }
  }, target(0, 'name'))
  assert.deepEqual(persisted, { saves: 1, published: true, batchOpen: false, original: 'row 0', mountedEditors: 0 })
  check('Batch keyboard, renderer isolation, committed search and order, summary, pagination and both-axis virtualization',
    { targetedRendererCalls: after - baseline, ...persisted })
}

async function externalBatchEditing(page) {
  await page.evaluate(async () => {
    const { syncGridEditing } = await import('/packages/grid-web/dist/index.js')
    const grid = document.createElement('yc-grid')
    grid.style.width = '420px'
    grid.columns = [{ key: 'name', header: 'Name', edit: { editable: true } }]
    const config = scopeKey => ({ queryMode: 'external', selection: { rowKey: 'id', scopeKey }, pagination: { pageSize: 2 } })
    grid.config = config('a')
    const state = (rows, status) => ({ ...grid.getQuery(), rows, total: { kind: 'unknown', hasMore: true }, ...status })
    const s = window.scenario = { grid, state, config, syncGridEditing, writes: [] }
    const options = scopeKey => ({ mode: 'batch', scopeKey,
      onCommit(request) { s.writes.push(request); return new Promise(resolve => { s.accept = resolve }) }
    })
    s.options = options
    grid.editing = options()
    document.querySelector('main').replaceChildren(grid)
    if (grid.getEditing()) throw Error('External editing enabled without an explicit scope')
    grid.editing = options('a')
    grid.externalState = state([{ id: 1, name: 'Alpha' }])
    s.api = grid.getEditing()
    if (!s.api?.beginBatch()) throw Error('External batch failed to open')
    await grid.updateComplete
  })
  await focus(page, 0, 0)
  await page.keyboard.press('F2')
  const input = page.locator('yc-grid .inline-editor input')
  await input.fill('Alpha staged')
  await page.keyboard.press('Enter')
  await input.waitFor({ state: 'detached' })
  const stages = await page.evaluate(async () => {
    const { api, grid, state, writes } = window.scenario
    grid.setPage(1)
    grid.externalState = state([{ id: '1', name: 'Beta' }])
    await grid.updateComplete
    return { writes: writes.length, dirty: api.getState().dirtyCellCount, unknown: grid.getPagination().totalKnown === false }
  })
  assert.deepEqual(stages, { writes: 0, dirty: 1, unknown: true })
  await page.getByRole('button', { name: 'Save batch' }).click()
  const result = await page.evaluate(async () => {
    const s = window.scenario
    const { api, grid, state, options, syncGridEditing, writes } = s
    const write = writes[0]
    const token = write.publicationToken
    const terminal = state([{ id: '1', name: 'Beta' }])
    const paired = { kind: 'external', token, state: terminal }
    const unpaired = syncGridEditing(grid, grid.editing, paired, [], true, { ...terminal })
    grid.refreshQuery()
    const loading = state([], { loading: true })
    const loadingPaired = syncGridEditing(grid, grid.editing, { kind: 'external', token, state: loading }, [], true, loading)
    const whileLoading = api.getState().phase
    const fresh = state([{ id: '1', name: 'Beta' }])
    const confirmed = syncGridEditing(grid, grid.editing, { kind: 'external', token, state: fresh }, [], true, fresh)
    s.accept({ status: 'accepted', canonical: [{ address: write.changes[0].address, value: 'Alpha staged' }] })
    await Promise.resolve()
    const committed = api.getState().phase === 'idle'
    grid.config = s.config('b')
    grid.editing = options('b')
    const oldResultBlocked = syncGridEditing(grid, grid.editing, { kind: 'external', token, state: fresh }, [], true, fresh) &&
      !grid.externalState && !grid.getEditing()
    grid.editing = undefined
    grid.externalState = state([], { loading: true })
    grid.editing = options('b')
    const loadingKeepsScopeBlocked = !grid.getEditing()
    grid.editing = undefined
    grid.externalState = state([{ id: 1, name: 'Tenant B' }])
    grid.editing = options('b')
    const b = grid.getEditing()
    grid.config = s.config('a')
    grid.editing = options('a')
    grid.externalState = state([{ id: 1, name: 'Tenant A again' }])
    const retired = !api.beginBatch() && !b?.beginBatch() && !!grid.getEditing()?.beginBatch()
    return { unpaired, loadingPaired, whileLoading, confirmed, committed, oldResultBlocked, loadingKeepsScopeBlocked, retired,
      writes: writes.length, value: grid.externalState.rows[0].name }
  })
  assert.deepEqual(result, { unpaired: false, loadingPaired: true, whileLoading: 'saving', confirmed: true, committed: true,
    oldResultBlocked: true, loadingKeepsScopeBlocked: true, retired: true, writes: 1, value: 'Tenant A again' })
  check('External batches pair exact terminal input, retain unknown-total drafts and retire scope A to B to A', result)
}

async function asyncEditing(page) {
  await makeGrid(page, 'accepted', false)
  await page.evaluate(async () => {
    const s = window.scenario
    const { grid } = s
    s.jobs = []
    const validate = (context, signal) => new Promise(resolve => s.jobs.push({ context, signal, resolve }))
    grid.columns = [{ key: 'id' }, { key: 'name', edit: { editable: true, validators: { async: [validate] } } }, { key: 'other' }]
    s.options = { mode: 'inline', onCommit(request) {
      s.saves++
      const change = request.changes[0]
      grid.getEditing().publish({ kind: 'local', token: request.publicationToken, data: s.rows.map(row =>
        row.id === change.address.rowKey ? Object.freeze({ ...row, name: change.proposedValue }) : row) })
      return { status: 'accepted', canonical: request.changes.map(({ address, proposedValue }) => ({ address, value: proposedValue })) }
    } }
    grid.editing = s.options
    await grid.updateComplete
  })
  await focus(page, 0, 1)
  await page.keyboard.press('F2')
  const editor = page.locator('yc-grid .inline-editor input')
  await editor.fill('superseded')
  await page.keyboard.press('Enter')
  await page.locator('yc-grid #litgrid-editing-message').getByText('Validation is pending.').waitFor()
  assert.equal(await editor.getAttribute('aria-busy'), 'true')
  await editor.fill('current')
  await page.keyboard.press('Enter')
  const inline = await page.evaluate(() => {
    const s = window.scenario
    const [old, current] = s.jobs
    old.resolve([{ code: 'stale', message: 'Old feedback must not appear.' }])
    current.resolve([{ code: 'current', message: 'Choose another label.' }])
    return { aborted: old.signal.aborted, proposed: current.context.proposedValue, saves: s.saves }
  })
  assert.deepEqual(inline, { aborted: true, proposed: 'current', saves: 0 })
  await page.locator('yc-grid #litgrid-editing-message').getByText('Choose another label.').waitFor()
  assert.equal(await editor.getAttribute('aria-invalid'), 'true')
  assert.equal(await editor.getAttribute('aria-describedby'), 'litgrid-editing-message')
  assert.equal(await page.getByText('Old feedback must not appear.', { exact: true }).count(), 0)
  await editor.fill('saved')
  await page.keyboard.press('Enter')
  await page.evaluate(() => window.scenario.jobs[2].resolve())
  await page.waitForFunction(() => !window.scenario.grid.shadowRoot.querySelector('.inline-editor input')?.hasAttribute('aria-busy'))
  await page.keyboard.press('Enter')
  await editor.waitFor({ state: 'detached' })
  assert.equal(await page.evaluate(() => window.scenario.saves), 1)
  await page.evaluate(async () => {
    const { grid, options } = window.scenario
    grid.editing = { ...options, mode: 'batch' }
    if (!grid.getEditing().beginBatch()) throw Error('Failed to open batch')
    await grid.updateComplete
  })
  await focus(page, 0, 1)
  await page.keyboard.press('F2')
  await editor.fill('batch proposal')
  await page.keyboard.press('Enter')
  await editor.waitFor({ state: 'detached' })
  await page.getByText('Review changes (1 cell, 1 row)', { exact: true }).click()
  await page.locator('yc-grid .batch-edit-summary li').getByText('Validation pending.', { exact: false }).waitFor()
  const pending = await page.evaluate(async () => {
    const s = window.scenario
    const result = await s.grid.getEditing().commitBatch()
    return { status: result.status, saves: s.saves }
  })
  assert.deepEqual(pending, { status: 'validation-pending', saves: 1 })
  await page.evaluate(() => window.scenario.jobs[3].resolve([{ code: 'batch', message: 'Review this batch value.' }]))
  await page.locator('yc-grid .batch-edit-summary li').getByText('Review this batch value.', { exact: false }).waitFor()
  assert.equal(await page.locator('yc-grid .batch-edit-summary [role=status]').textContent(),
    'Some changes need attention. Review changes for details.')
  const visible = await page.evaluate(async () => {
    const { grid, jobs, options } = window.scenario
    grid.getEditing().discardBatch()
    grid.editing = options
    const api = grid.getEditing()
    const frame = () => new Promise(requestAnimationFrame)
    const pending = []
    const settled = []
    for (let index = 0; index < 12; index++) {
      if (!api.beginEdit({ rowKey: 0, columnKey: 'name' })) throw Error('Unable to start timing sample')
      await grid.updateComplete
      const editor = grid.shadowRoot.querySelector('.inline-editor input')
      editor.value = `sample ${index}`
      editor.dispatchEvent(new Event('input'))
      const start = performance.now()
      if ((await api.commitEdit()).status !== 'validation-pending') throw Error('Expected pending timing sample')
      await frame()
      if (editor.getAttribute('aria-busy') !== 'true') throw Error('Pending state failed to render')
      pending.push(performance.now() - start)
      const resolve = performance.now()
      jobs.at(-1).resolve()
      await frame()
      if (editor.hasAttribute('aria-busy')) throw Error('Settlement state failed to render')
      settled.push(performance.now() - resolve)
      api.cancelEdit()
    }
    return { pendingMs: pending, settledMs: settled }
  })
  check('Async validation keeps focus, exposes pending/error feedback and rejects retired work', { inline, batch: pending, visible })
}

async function batchWorkloads(page) {
  const results = await page.evaluate(async () => {
    const results = []
    const sampleP95 = samples => samples.slice().sort((a, b) => a - b)[Math.ceil(samples.length * 0.95) - 1]
    const frame = () => new Promise(requestAnimationFrame)
    for (const count of [1_000, 10_000]) {
      for (const [pattern, width] of [['clustered', 5], ['wide', 125], ['mixed', 1]]) {
        const grid = document.createElement('yc-grid')
        const pageSize = 250
        let writes = 0
        grid.style.width = '420px'
        grid.viewportHeight = 160
        grid.config = { selection: { rowKey: 'id' }, pagination: { enabled: true, pageSize } }
        const columns = Array.from({ length: width }, (_, index) => ({ key: `c${index}`, width: 95,
          edit: { editor: { kind: 'number' }, editable: true } }))
        const rows = Object.freeze(Array.from({ length: Math.ceil(count / width) }, (_, id) =>
          Object.freeze({ id, ...Object.fromEntries(columns.map(column => [column.key, 0])) })))
        grid.columns = columns
        grid.data = rows
        grid.editing = { mode: 'batch', onCommit() { writes++; return { status: 'rejected' } } }
        document.querySelector('main').replaceChildren(grid)
        await grid.updateComplete
        await frame()
        await grid.updateComplete
        const api = grid.getEditing()
        if (!api.beginBatch()) throw Error('Batch failed to open')
        // Drive the same controller used by keyboard staging without a scroll-to-cell on every input.
        const controller = grid.inlineHost.controller
        const times = []
        let maxEditors = 0
        for (let startRow = 0; startRow < rows.length; startRow += pageSize) {
          grid.setPage(startRow / pageSize)
          await grid.updateComplete
          for (let offset = 0; offset < pageSize && startRow + offset < rows.length; offset++) {
            const rowKey = startRow + offset
            const work = []
            for (const { key: columnKey } of columns) {
              if (!controller.beginEdit({ rowKey, columnKey })) throw Error('Cannot stage keyed cell')
              if (times.length % 100 === 0) {
                maxEditors = Math.max(maxEditors, grid.shadowRoot.querySelectorAll('.inline-editor input').length)
              }
              controller.setInput('1')
              const start = performance.now()
              work.push(controller.commitEdit())
              times.push(performance.now() - start)
            }
            if ((await Promise.all(work)).some(result => result.status !== 'staged')) throw Error('Cell failed to stage')
          }
        }
        const start = performance.now()
        const snapshot = api.getPendingChanges()
        const snapshotMs = performance.now() - start
        if (snapshot.length !== count || rows.some(row => columns.some(column => row[column.key] !== 0))) {
          throw Error('Incorrect draft count or source mutated')
        }
        grid.setPage(0)
        await grid.updateComplete
        const viewport = grid.shadowRoot.querySelector('.viewport')
        const previews = grid.shadowRoot.querySelectorAll('.inline-edit-preview').length
        if (!previews || previews >= count || maxEditors > 1) throw Error('Batch mounted presentation exceeded its viewport')
        if (width === 125) {
          viewport.scrollLeft = 5000
          viewport.dispatchEvent(new Event('scroll'))
          await frame()
          await grid.updateComplete
          if (!grid.shadowRoot.querySelector('.inline-edit-preview')) throw Error('Wide batch lost proposals after horizontal scrolling')
        }
        const discard = performance.now()
        if (!api.discardBatch()) throw Error('Unable to discard workload')
        const discardMs = performance.now() - discard
        await grid.updateComplete
        if (writes || grid.shadowRoot.querySelector('.inline-editor')) throw Error('Discard retained editing hosts or dispatched a write')
        results.push({ count, pattern, mountedPreviews: previews, maxEditors, stageP95Ms: sampleP95(times), snapshotMs, discardMs })
        grid.remove()
      }
    }
    return results
  })
  check('Mounted and off-page batch workloads across clustered, wide, and cross-row changes', { results })
}

await server.listen()
let browser
try {
  const engine = process.argv.find(arg => arg.startsWith('--engine='))?.split('=')[1] ?? 'chromium'
  const launcher = { chromium, firefox, webkit }[engine]
  assert(launcher, 'Unknown browser engine')
  browser = await launcher.launch({ headless: true })
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  page.setDefaultTimeout(8000)
  page.on('pageerror', error => errors.push(error.stack))
  await page.goto('http://127.0.0.1:5230/inline-editing', { timeout: 60_000 })
  await page.waitForFunction(() => !!customElements.get('yc-grid'), { timeout: 30_000 })
  if (process.argv.includes('--batch-workloads')) await batchWorkloads(page)
  else if (process.argv.includes('--async-only')) await asyncEditing(page)
  else if (process.argv.includes('--external-batch-only')) await externalBatchEditing(page)
  else if (process.argv.includes('--batch-only')) await batchEditing(page)
  else if (process.argv.includes('--navigation-benchmark')) await sparseNavigation(page)
  else if (process.argv.includes('--native-only')) await verifyBuiltInEditors(page)
  else {
    await run(page)
    if (process.argv.includes('--built-in')) {
      await verifyBuiltInEditors(page)
      await presentationIsolation(page)
      await optionalEditingStyles(page)
    }
    if (process.argv.includes('--batch')) await batchEditing(page)
    if (process.argv.includes('--external-batch')) await externalBatchEditing(page)
    if (process.argv.includes('--async')) await asyncEditing(page)
  }
  assert.deepEqual(errors, [])
} catch (error) {
  errors.push(error.stack)
  throw error
} finally {
  mkdirSync(dirname(output), { recursive: true })
  writeFileSync(output, JSON.stringify({ browser: browser?.version(), cases, errors }, null, 2) + '\n')
  await browser?.close()
  await server.close()
}
