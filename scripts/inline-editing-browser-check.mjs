import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { chromium } from 'playwright'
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

await server.listen()
let browser
try {
  browser = await chromium.launch({ headless: true })
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  page.setDefaultTimeout(8000)
  page.on('pageerror', error => errors.push(error.stack))
  await page.goto('http://127.0.0.1:5230/inline-editing', { timeout: 60_000 })
  await page.waitForFunction(() => !!customElements.get('yc-grid'), { timeout: 30_000 })
  await run(page)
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
