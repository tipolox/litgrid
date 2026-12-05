import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { cpus, platform, release, totalmem } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const [baselineArg, outputArg, seedArg = '1701', mode] = process.argv.slice(2)
assert(baselineArg && outputArg && (!mode || mode === '--shared-renderer'), 'Usage: node editing-calibration.mjs <baseline checkout> <output JSON> [seed] [--shared-renderer]')
const sharedRenderer = mode === '--shared-renderer'
const baseline = resolve(baselineArg)
const output = resolve(outputArg)
const seed = Number(seedArg)
assert(Number.isSafeInteger(seed) && seed > 0 && seed <= 0xffffffff)
const baselineSha = '2ab7ee2b952f3e3c664b288ecad5912fc0739ad6'
const git = (...args) => execFileSync('git', args, { cwd: baseline, encoding: 'utf8' }).trim()
assert.equal(git('rev-parse', 'HEAD'), baselineSha)
assert.equal(git('status', '--porcelain'), '', 'Baseline checkout must have no source changes')
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const importDependency = file => import(pathToFileURL(join(baseline, 'node_modules', file)))
const { build } = await importDependency('vite/dist/node/index.js')
const { chromium } = await importDependency('playwright/index.mjs')
const buildSettings = { mode: 'production', target: 'es2022', minify: true, modulePreload: false }
const built = await build({
  root: baseline,
  configFile: false,
  mode: buildSettings.mode,
  build: {
    target: buildSettings.target,
    minify: buildSettings.minify,
    modulePreload: buildSettings.modulePreload,
    write: false,
    rollupOptions: { input: join(baseline, 'packages/grid-web/dist/index.js') }
  }
})
const chunks = built.output ?? built[0].output
assert.equal(chunks.length, 1, 'The control must be one self-contained emitted package bundle')
const a = Buffer.from(chunks[0].code)
const b = Buffer.from(a)
assert.deepEqual(a, b)

const localhost = createServer((request, response) => {
  if (request.url === '/a.js' || request.url === '/b.js') {
    response.writeHead(200, { 'Content-Type': 'application/javascript' })
    response.end(request.url === '/a.js' ? a : b)
    return
  }
  response.writeHead(200, { 'Content-Type': 'text/html' })
  if (request.url === '/paired') {
    response.end(`<!doctype html><title>Shared-renderer A/A calibration</title><style>
      iframe { position:absolute; top:0; left:0; transform-origin:top left; transform:scale(.49); border:0; }
      iframe + iframe { left:50%; }
    </style><iframe name="a" src="/a.html" width="1280" height="900"></iframe><iframe name="b" src="/b.html" width="1280" height="900"></iframe>`)
  } else {
    response.end('<!doctype html><title>LitGrid A/A calibration</title><button>Before grid</button><main></main>')
  }
})
await new Promise((done, reject) => localhost.once('error', reject).listen(0, '127.0.0.1', done))
const url = `http://127.0.0.1:${localhost.address().port}`
const viewport = { width: 1280, height: 900 }
const pairsPerSession = 30
const cases = []
for (const rows of [10000, 30000, 100000]) {
  for (const columns of [12, 120]) {
    if (sharedRenderer && columns !== (rows === 100000 ? 120 : 12)) continue
    for (const keyed of [false, true]) cases.push({ rows, columns, keyed })
  }
}

function makeRandom(initial) {
  let state = initial
  return () => {
    state ^= state << 13
    state ^= state >>> 17
    state ^= state << 5
    return (state >>> 0) / 0x100000000
  }
}

function shuffle(items, random) {
  const remaining = [...items]
  const result = []
  while (remaining.length) result.push(...remaining.splice(Math.floor(random() * remaining.length), 1))
  return result
}

const raw = {
  baselineSha, seed, viewport, buildSettings, pairsPerSession, cases, sharedRenderer,
  fixture: { rowHeight: 36, height: 400, width: 1000, rowOverscan: 3, columnOverscan: 1, transforms: 'none', renderer: 'counting formatter' },
  artifacts: { a: { bytes: a.length, sha256: hash(a) }, b: { bytes: b.length, sha256: hash(b) }, lockfile: hash(readFileSync(join(baseline, 'pnpm-lock.yaml'))) },
  environment: { node: process.version, platform: platform(), release: release(), cpu: cpus()[0]?.model, logicalCpus: cpus().length, memoryBytes: totalmem(), chromium: [] },
  observations: { js: 'synchronous command or dispatch', rendered: 'Lit updateComplete with DOM/state assertion', usableProxy: 'two animation frames plus a trusted focus and keyboard smoke per variant/session', allocation: 'separate CDP allocation profile and DOM counters; sampled bytes are estimates', pageLayout: sharedRenderer ? 'two visible half-scale iframes with unchanged logical dimensions in one Chromium page' : 'one foreground tab per variant, switched outside timed phases' },
  samples: [], allocations: [], errors: []
}
mkdirSync(dirname(output), { recursive: true })
const save = () => writeFileSync(output, JSON.stringify(raw, null, 2) + '\n')

async function importGrid(surface, variant) {
  await surface.evaluate(async modulePath => {
    await import(modulePath)
    await customElements.whenDefined('yc-grid')
  }, `/${variant}.js`)
}

async function preparePages(browser) {
  const open = async (pathname, variant) => {
    const page = await browser.newPage({ viewport })
    page.on('pageerror', error => raw.errors.push({ variant, message: error.message }))
    await page.goto(url + pathname)
    return page
  }
  if (sharedRenderer) {
    const page = await open('/paired', 'shared-renderer')
    const a = page.frame({ name: 'a' })
    const b = page.frame({ name: 'b' })
    assert(a && b, 'Both visible frames must be ready')
    await importGrid(a, 'a')
    await importGrid(b, 'b')
    return { a: { page, surface: a }, b: { page, surface: b } }
  }
  const prepare = async variant => {
    const page = await open('/', variant)
    await importGrid(page, variant)
    return { page, surface: page }
  }
  return { a: await prepare('a'), b: await prepare('b') }
}

async function runWorkload(page, workload) {
  return page.evaluate(async ({ rows, columns, keyed }) => {
    const frame = () => new Promise(resolve => requestAnimationFrame(resolve))
    const paint = async () => { await frame(); await frame() }
    const host = document.querySelector('main')
    const grid = document.createElement('yc-grid')
    const data = window.fixtureData ??= new Map()
    if (!data.has(rows)) {
      data.set(rows, [0, 1].map(generation => Array.from({ length: rows }, (_, id) => ({ id, label: `row ${id} version ${generation}` }))))
    }
    const [initial, replacement] = data.get(rows)
    const selection = keyed ? { mode: 'multi-row', rowKey: 'id' } : { mode: 'multi-row' }
    let rendererCalls = 0
    grid.config = { selection }
    grid.style.width = '1000px'
    grid.viewportHeight = 400
    grid.virtualRowHeight = 36
    grid.overscanCount = 3
    grid.columnOverscanCount = 1
    grid.columns = Array.from({ length: columns }, (_, column) => ({
      key: `column-${column}`, width: 120,
      accessor: row => row.label,
      render: value => { rendererCalls++; return `${value} / ${column}` }
    }))
    const cell = (rowIndex, columnIndex) => grid.shadowRoot.querySelector(`[role="gridcell"][data-row-index="${rowIndex}"][data-column-index="${columnIndex}"]`)
    const assert = (condition, message) => { if (!condition) throw new Error(message) }
    const measure = async (action, check, afterFrames = false) => {
      rendererCalls = 0
      await frame()
      const start = performance.now()
      action()
      const js = performance.now() - start
      if (afterFrames) await frame()
      await grid.updateComplete
      const rendered = performance.now() - start
      check()
      const calls = rendererCalls
      const mountedCells = grid.shadowRoot.querySelectorAll('[role="gridcell"]').length
      await paint()
      const usableProxy = performance.now() - start
      return { js, rendered, usableProxy, rendererCalls: calls, mountedCells }
    }
    try {
      const mount = await measure(() => { grid.data = initial; host.append(grid) }, () => {
        assert(cell(0, 0)?.textContent.includes('version 0'), 'Expected mounted initial data')
      })
      const dataSync = await measure(() => { grid.data = replacement }, () => {
        assert(cell(0, 0)?.textContent.includes('version 1'), 'Expected adopted replacement data')
      })
      const configSync = await measure(() => { grid.config = { selection: { ...selection, checkboxes: true } } }, () => {
        assert(grid.shadowRoot.querySelector('.selection-checkbox'), 'Expected configured selection checkboxes')
      })
      const selectionChange = await measure(() => grid.selectRow(0), () => {
        assert(grid.getSelectionSnapshot().rowIndexes.includes(0), 'Expected selected row 0')
      })
      const refresh = await measure(() => {
        const refreshed = keyed ? grid.refreshRow(0, { mode: 'render-only' }) : grid.refreshRange({ start: 0, endExclusive: 1 }, { mode: 'render-only' })
        assert(refreshed, 'Expected B1 refresh to use the mounted row')
      }, () => assert(cell(0, 0)?.textContent.includes('version 1'), 'Expected refreshed data'))
      const viewport = grid.shadowRoot.querySelector('.viewport')
      const scroll = await measure(() => {
        viewport.scrollTop = 72 * 36
        viewport.scrollLeft = 3 * 120
        viewport.dispatchEvent(new Event('scroll'))
      }, () => assert(cell(73, 4), 'Expected both virtual axes to reach the requested cell'), true)
      return { mount, dataSync, configSync, selectionChange, refresh, scroll }
    } finally {
      grid.remove()
    }
  }, workload)
}

async function keyboardSmoke({ page, surface }) {
  await surface.evaluate(async () => {
    const grid = document.createElement('yc-grid')
    grid.columns = [{ key: 'name' }]
    grid.data = [{ name: 'Ada' }, { name: 'Grace' }]
    document.querySelector('main').append(grid)
    await grid.updateComplete
  })
  try {
    await surface.locator('yc-grid [role=gridcell]').first().click()
    await page.keyboard.press('ArrowDown')
    assert(await surface.locator('yc-grid').evaluate(grid => grid.shadowRoot.activeElement?.closest('[data-row-index]')?.dataset.rowIndex === '1'))
  } finally {
    await surface.locator('yc-grid').evaluate(grid => grid.remove())
  }
}

async function collectAllocations({ page, surface }, session, variant, workload) {
  const cdp = await page.context().newCDPSession(page)
  try {
    await cdp.send('HeapProfiler.collectGarbage')
    const before = await cdp.send('Memory.getDOMCounters')
    await cdp.send('HeapProfiler.startSampling', { samplingInterval: 16384, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true })
    await runWorkload(surface, workload)
    const { profile } = await cdp.send('HeapProfiler.stopSampling')
    await cdp.send('HeapProfiler.collectGarbage')
    const after = await cdp.send('Memory.getDOMCounters')
    raw.allocations.push({ session, variant, ...workload, before, after, sampledBytes: profile.samples.reduce((sum, item) => sum + item.size, 0), sampledObjects: profile.samples.length })
  } finally {
    await cdp.detach()
  }
}

try {
  const random = makeRandom(seed)
  for (let session = 0; session < 3; session++) {
    const browser = await chromium.launch({ headless: true })
    try {
      raw.environment.chromium.push(browser.version())
      const pages = await preparePages(browser)
      for (const variant of ['a', 'b']) await keyboardSmoke(pages[variant])
      for (const workload of shuffle(cases, random)) {
        for (const variant of ['a', 'b']) {
          const { page, surface } = pages[variant]
          if (!sharedRenderer) await page.bringToFront()
          for (let warmup = 0; warmup < 3; warmup++) await runWorkload(surface, workload)
        }
        for (let pair = 0; pair < pairsPerSession; pair++) {
          const order = (pair + session) % 2 ? ['b', 'a'] : ['a', 'b']
          for (const variant of order) {
            const { page, surface } = pages[variant]
            if (!sharedRenderer) await page.bringToFront()
            raw.samples.push({ session, pair, variant, ...workload, operations: await runWorkload(surface, workload) })
          }
        }
        console.log(`session ${session + 1}: ${workload.rows} rows, ${workload.columns} columns, ${workload.keyed ? 'keyed' : 'unkeyed'}`)
        save()
      }
      for (const workload of cases) {
        for (const variant of ['a', 'b']) {
          if (!sharedRenderer) await pages[variant].page.bringToFront()
          await collectAllocations(pages[variant], session, variant, workload)
        }
      }
    } finally {
      await browser.close()
    }
  }
  assert.deepEqual(raw.errors, [])
} catch (error) {
  raw.errors.push({ message: error.stack })
  throw error
} finally {
  save()
  localhost.close()
}
