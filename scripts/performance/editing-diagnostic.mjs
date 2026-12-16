import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { cpus, platform, release } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { brotliCompressSync, gzipSync } from 'node:zlib'
import { chromium } from 'playwright'
import { build } from 'vite'

const [baselineArg, outputArg, candidateArg, mode] = process.argv.slice(2)
assert(baselineArg && outputArg, 'Usage: node editing-diagnostic.mjs <baseline> <output> [candidate]')
const baseline = resolve(baselineArg)
const candidate = candidateArg ? resolve(candidateArg) : baseline
const control = !candidateArg
const revisionOne = mode === '--r1'
const output = resolve(outputArg)
const sha = root => execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim()
const hash = value => createHash('sha256').update(value).digest('hex')
const identity = root => ({
  sha: sha(root), lockfile: hash(readFileSync(join(root, 'pnpm-lock.yaml'))),
  dirty: execFileSync('git', ['status', '--porcelain', '--untracked-files=no'], { cwd: root, encoding: 'utf8' }).trim()
})
const baselineIdentity = identity(baseline)
const candidateIdentity = identity(candidate)
assert.equal(baselineIdentity.sha, '2ab7ee2b952f3e3c664b288ecad5912fc0739ad6')
assert(!baselineIdentity.dirty && (control || !candidateIdentity.dirty), 'Build inputs require clean tracked source')
const buildSettings = { target: 'es2022', minify: true, modulePreload: false }
const bundleModules = {}
async function bundle(root, variant) {
  const result = await build({ root, configFile: false, mode: 'production', build: {
    ...buildSettings, write: false, rollupOptions: { input: join(root, 'packages/grid-web/dist/index.js') }
  } })
  const chunks = result.output ?? result[0].output
  assert.equal(chunks.length, 1)
  if (revisionOne) bundleModules[variant] = Object.entries(chunks[0].modules).map(([id, module]) => ({
    module: id.replaceAll('\\', '/').replace(root.replaceAll('\\', '/') + '/', ''),
    renderedLength: module.renderedLength, originalLength: module.originalLength, exports: module.renderedExports
  })).sort((left, right) => right.renderedLength - left.renderedLength)
  return Buffer.from(chunks[0].code)
}
const a = await bundle(baseline, 'baseline')
const b = control ? Buffer.from(a) : await bundle(candidate, 'candidate')
const ref = { baseline: a, candidate: b }
const artifactInfo = bytes => ({ bytes: bytes.length, sha256: hash(bytes),
  ...(revisionOne ? { gzipBytes: gzipSync(bytes).length, brotliBytes: brotliCompressSync(bytes).length } : {}) })
const raw = {
  environment: { node: process.version, platform: platform(), release: release(), cpu: cpus()[0]?.model,
    logicalCpus: cpus().length, cpuSpeedMHz: [], chromium: [], power: process.env.LITGRID_POWER_SCHEME ?? 'not recorded' },
  source: { baseline: baselineIdentity, candidate: candidateIdentity },
  artifacts: { baseline: artifactInfo(a), candidate: artifactInfo(b) },
  buildSettings, control, bundleModules, protocol: { sessions: revisionOne ? 3 : 4, pairs: 30, warmups: 8, gc: 'one forced collection after workload warmups', seed: 7341,
    viewport: { width: 1280, height: 900 }, frame: 'real requestAnimationFrame, two-frame usable proxy', injectedJsMs: control ? 4 : 0 },
  timing: [], counters: [], errors: []
}
const server = createServer((req, res) => {
  const url = new URL(req.url, 'http://loopback')
  if (url.pathname === '/entry.js') {
    const name = url.searchParams.get('artifact')
    if (name === 'baseline' || name === 'candidate') {
      res.writeHead(200, { 'content-type': 'application/javascript', ...(revisionOne ? { 'cache-control': 'no-store' } : {}) })
      res.end(ref[name])
      return
    }
  }
  res.writeHead(200, { 'content-type': 'text/html' })
  res.end('<!doctype html><title>LitGrid calibration</title><button>Before grid</button><main></main>')
})
await new Promise((done, reject) => server.once('error', reject).listen(0, '127.0.0.1', done))
const serverUrl = `http://127.0.0.1:${server.address().port}`
function random(seed) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 0x100000000)
}
const nextRandom = random(raw.protocol.seed)
let cases = (control ? [[10000, 12], [100000, 120]]
  : [10000, 30000, 100000].flatMap(rows => [12, 120].map(columns => [rows, columns])))
  .flatMap(([rows, columns]) => [false, true].map(keyed => ({ rows, columns, keyed, fixed: true })))
if (!control) cases.push({ rows: 30000, columns: 120, keyed: true, fixed: false })
if (revisionOne) cases = cases.filter(({ rows, columns, keyed, fixed }) =>
  !keyed && (rows === 10000 || rows === 30000 && columns === 12) ||
  keyed && (rows === 10000 && columns === 12 || rows === 100000 && columns === 120 || !fixed))

async function measure(realm, config) {
  return realm.evaluate(async ({ rows, columns, keyed, inject, positive, fixed, editing, transformed }) => {
    const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve))
    const grid = document.createElement('yc-grid')
    grid.style.width = '1000px'
    grid.viewportHeight = 400
    grid.screenReaderAnnouncements = false
    const selection = { mode: 'multi-row', ...(keyed ? { rowKey: 'id' } : {}) }
    grid.config = { selection }
    let renderers = 0
    let validationCallbacks = 0
    let validationCallbackMs = 0
    let appCallbackMs = 0
    grid.columns = Array.from({ length: columns }, (_, index) => ({
      key: 'name' + index, width: 120, accessor: row => row.name, render: value => { renderers++; return value },
      ...(editing && index === 0 ? { edit: { editable: true, read: row => row.name,
        validators: { sync: [({ proposedValue }) => {
          const started = performance.now()
          validationCallbacks++
          const issue = proposedValue === 'invalid' ? [{ code: 'fixture', message: 'Enter a usable value.' }] : undefined
          validationCallbackMs += performance.now() - started
          return issue
        }] }
      } } : {})
    }))
    if (editing) grid.editing = { mode: 'inline', onCommit: () => {
      const started = performance.now()
      const rejected = { status: 'rejected' }
      appCallbackMs += performance.now() - started
      return rejected
    } }
    if (!fixed) grid.setRowHeight(0, 48)
    const data = window.fixture ??= new Map()
    if (!data.has(rows)) {
      const initial = Array.from({ length: rows }, (_, id) => ({ id, name: 'row ' + id }))
      data.set(rows, [initial, [{ id: 0, name: 'replacement' }, ...initial.slice(1)]])
    }
    const timings = {}
    async function operation(name, fn, verify, delay = 0, scroll = false) {
      renderers = 0
      validationCallbacks = 0
      validationCallbackMs = 0
      appCallbackMs = 0
      const frame = await nextFrame()
      const start = performance.now()
      const result = fn()
      if (delay) {
        const until = performance.now() + delay
        while (performance.now() < until) { /* Positive control inside the benchmark only. */ }
      }
      const js = performance.now() - start
      await result
      if (scroll) await nextFrame()
      await grid.updateComplete
      const rendered = performance.now() - start
      if (!verify()) throw Error('Missing expected DOM/state for ' + name)
      const calls = renderers
      const first = await nextFrame()
      const second = await nextFrame()
      timings[name] = { js, rendered, usable: performance.now() - start, calls, validationCallbacks,
        validationCallbackMs, appCallbackMs, frameOffset: start - frame, frameInterval: second - first }
    }
    const cell = () => grid.shadowRoot.querySelector('[role="gridcell"][data-row-index="0"][data-column-index="0"]')
    try {
      const [initial, replacement] = data.get(rows)
      await operation('mount', () => { grid.data = initial; document.body.append(grid) }, () => !!cell(), inject)
      const viewport = grid.shadowRoot.querySelector('.viewport')
      const scroll = () => {
        viewport.scrollTop = 72 * 36
        viewport.scrollLeft = 360
        viewport.dispatchEvent(new Event('scroll'))
      }
      const scrolled = () => !!grid.shadowRoot.querySelector('[role="gridcell"][data-row-index="73"][data-column-index="4"]')
      if (editing) {
        const api = grid.getEditing()
        const input = () => grid.shadowRoot.querySelector('.inline-editor input')
        const start = () => api.beginEdit({ rowKey: 0, columnKey: 'name0' })
        const setInput = raw => {
          input().value = raw
          input().dispatchEvent(new InputEvent('input', { bubbles: true }))
        }
        await operation('start', start, () => !!input())
        setInput('invalid')
        await operation('validation', () => api.commitEdit(), () => input()?.getAttribute('aria-invalid') === 'true')
        setInput('valid')
        await operation('stage', () => api.commitEdit(), () => api.getPendingChanges()[0]?.proposedValue === 'valid')
        await operation('activeScroll', scroll, () => scrolled() && api.getState().active?.suspended === true, 0, true)
        await operation('returnScroll', () => {
          viewport.scrollTop = 0
          viewport.scrollLeft = 0
          viewport.dispatchEvent(new Event('scroll'))
        }, () => !!cell() && !input(), 0, true)
        await operation('resume', () => api.resumeEdit(), () => input()?.value === 'valid')
        await operation('cancel', () => api.cancelEdit(), () => !input())
      }
      if (!positive) {
        await operation('data', () => { grid.data = replacement }, () => cell()?.textContent.includes('replacement'))
        await operation('config', () => { grid.config = { selection: { ...selection, checkboxes: true } } },
          () => !!grid.shadowRoot.querySelector('.selection-checkbox'))
        await operation('selection', () => grid.selectRow(0), () => grid.getSelectionSnapshot().rowIndexes.includes(0))
        await operation('refresh', () => keyed ? grid.refreshRow(0, { mode: 'render-only' })
          : grid.refreshRange({ start: 0, endExclusive: 1 }, { mode: 'render-only' }),
        () => cell()?.textContent.includes('replacement'))
        await operation('scroll', scroll, scrolled, 0, true)
        if (transformed) {
          viewport.scrollTop = viewport.scrollLeft = 0
          viewport.dispatchEvent(new Event('scroll'))
          await nextFrame()
          await nextFrame()
          await grid.updateComplete
          await operation('sort', () => grid.sortBy('name', 'desc'), () => cell()?.textContent.includes('row'))
          await operation('filter', () => grid.setFilter({ columnKey: 'name', operator: 'contains', value: 'row 1' }),
            () => cell()?.textContent.includes('row 1'))
          await operation('search', () => grid.setQuickSearch('row 10'), () => cell()?.textContent.includes('row 10'))
          await operation('transformedData', () => { grid.data = initial }, () => cell()?.textContent.includes('row 10'))
        }
      }
      return timings
    } finally { grid.remove() }
  }, config)
}

async function cold(page, config, artifact) {
  await page.goto(urlForCold())
  return page.evaluate(async ({ config, artifact }) => {
    const frame = () => new Promise(resolve => requestAnimationFrame(resolve))
    const data = Array.from({ length: config.rows }, (_, id) => ({ id, name: 'row ' + id }))
    const start = performance.now()
    await import('/entry.js?artifact=' + artifact)
    const moduleReady = performance.now() - start
    const grid = document.createElement('yc-grid')
    grid.style.width = '1000px'
    grid.viewportHeight = 400
    grid.screenReaderAnnouncements = false
    grid.config = { selection: { mode: 'multi-row', ...(config.keyed ? { rowKey: 'id' } : {}) } }
    let calls = 0
    grid.columns = Array.from({ length: config.columns }, (_, index) => ({
      key: 'cold-' + index, width: 120, accessor: row => row.name, render: value => { calls++; return value }
    }))
    const adopt = performance.now()
    grid.data = data
    document.querySelector('main').append(grid)
    const js = performance.now() - adopt
    await grid.updateComplete
    const rendered = performance.now() - start
    if (!grid.shadowRoot.querySelector('[role="gridcell"]')) throw Error('Cold grid missing first cell')
    const renderedCalls = calls
    await frame()
    await frame()
    return { coldMount: { js, rendered, usable: performance.now() - start, moduleReady, calls: renderedCalls } }
  }, { config, artifact })
}
const urlForCold = () => serverUrl + '/cold'

try {
  for (let session = 0; session < raw.protocol.sessions; session++) {
    const browser = await chromium.launch({ headless: true })
    try {
      raw.environment.chromium.push(browser.version())
      raw.environment.cpuSpeedMHz.push(cpus().map(cpu => cpu.speed))
      const page = await browser.newPage({ viewport: raw.protocol.viewport })
      page.on('pageerror', error => raw.errors.push(error.stack))
      await page.goto(serverUrl)
      const cdp = await page.context().newCDPSession(page)
      await cdp.send('Performance.enable')
      const assignment = session % 2 ? { a: 'candidate', b: 'baseline' } : { a: 'baseline', b: 'candidate' }
      const surfaces = Object.fromEntries(await Promise.all(Object.entries(assignment).map(async ([label, artifact]) => {
        const frame = await page.evaluateHandle(async ({ label, artifact }) => {
          const iframe = document.createElement('iframe')
          iframe.name = label
          Object.assign(iframe.style, { position: 'absolute', inset: '0', width: '1280px', height: '900px', border: '0', visibility: 'hidden' })
          const loaded = new Promise(done => iframe.addEventListener('load', done, { once: true }))
          iframe.src = '/realm'
          document.body.append(iframe)
          await loaded
          await iframe.contentWindow.eval(`import('/entry.js?artifact=${artifact}&label=${label}')`)
          return iframe
        }, { label, artifact })
        return [label, { node: frame.asElement(), frame: page.frame({ name: label }) }]
      })))
      async function select(label) {
        for (const name of ['a', 'b']) await surfaces[name].node.evaluate((node, visible) => { node.style.visibility = visible ? 'visible' : 'hidden' }, name === label)
        const realm = surfaces[label].frame
        await realm.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))))
        return realm
      }
      const workloads = cases.map(workload => ({ workload, order: nextRandom() })).sort((a, b) => a.order - b.order)
      for (const { workload } of workloads) {
        const settings = { ...workload, transformed: revisionOne }
        for (const label of ['a', 'b']) {
          const realm = await select(label)
          for (let warmup = 0; warmup < raw.protocol.warmups; warmup++) {
            await measure(realm, settings)
            if (!control && workload.keyed && assignment[label] === 'candidate') await measure(realm, { ...settings, editing: true })
          }
        }
        await cdp.send('HeapProfiler.collectGarbage')
        const metricsBefore = await cdp.send('Performance.getMetrics')
        const order = Array.from({ length: 30 }, (_, index) => ({ first: index < 15 ? 'a' : 'b', sample: nextRandom() }))
          .sort((left, right) => left.sample - right.sample)
        for (const [pair, { first }] of order.entries()) {
          for (const label of [first, first === 'a' ? 'b' : 'a']) {
            const realm = await select(label)
            const sample = (kind, extra = {}) => measure(realm, { ...settings, ...extra }).then(operations => {
              raw.timing.push({ session, pair, label, artifact: assignment[label], ...settings, kind, operations })
            })
            const editing = !control && workload.keyed && assignment[label] === 'candidate'
            if (editing && pair % 2) await sample('editing', { editing: true })
            await sample('ordinary')
            if (control && workload.rows === 10000 && pair < 10) {
              const inject = assignment[label] === 'candidate' ? 4 : 0
              const { mount } = await measure(realm, { ...settings, inject, positive: true })
              raw.timing.push({ session, pair, label, artifact: assignment[label], ...settings, kind: 'positive', operations: { mount } })
            }
            if (editing && !(pair % 2)) await sample('editing', { editing: true })
          }
        }
        raw.counters.push({ session, ...settings, metricsBefore, metricsAfter: await cdp.send('Performance.getMetrics') })
        console.log('Session', session + 1, settings)
      }
      if (revisionOne) {
        const startup = await browser.newPage({ viewport: raw.protocol.viewport })
        try {
          for (const settings of cases.filter(item => item.rows === 10000 && item.columns === 12 || item.rows === 100000)) {
            for (let pair = 0; pair < raw.protocol.pairs; pair++) {
              const order = (pair + session) % 2 ? ['b', 'a'] : ['a', 'b']
              for (const label of order) raw.timing.push({ session, pair, label, artifact: assignment[label], ...settings,
                kind: 'cold', operations: await cold(startup, settings, assignment[label]) })
            }
          }
        } finally { await startup.close() }
      }
      mkdirSync(dirname(output), { recursive: true })
      writeFileSync(output, JSON.stringify(raw) + '\n')
    } finally { await browser.close() }
  }
  assert.deepEqual(raw.errors, [])
} catch (error) {
  raw.errors.push(error.stack)
  throw error
} finally {
  mkdirSync(dirname(output), { recursive: true })
  writeFileSync(output, JSON.stringify(raw) + '\n')
  server.close()
}
