import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { dirname, resolve } from 'node:path'
import { chromium } from 'playwright'
import { build } from 'vite'

const [file = '.private/community-editing/r1-lifecycle.json', mode] = process.argv.slice(2)
const diagnostic = mode === '--diagnostic'
const sha = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
execFileSync('git', ['diff', '--quiet', 'HEAD', '--', 'packages'])
const built = await build({ configFile: false, mode: 'production', build: {
  write: false, target: 'es2022', minify: true, modulePreload: false,
  rollupOptions: { input: resolve('packages/grid-web/dist/index.js') }
} })
const code = (built.output ?? built[0].output)[0].code
const artifact = { bytes: Buffer.byteLength(code), sha256: createHash('sha256').update(code).digest('hex') }
const raw = { sha, artifact, diagnostic, environment: { node: process.version, chromium: [], power: process.env.LITGRID_POWER_SCHEME },
  pairs: diagnostic ? 4 : 30, samples: [], instrumented: [], errors: [] }
const server = createServer((req, res) => {
  if (req.url === '/a.js' || req.url === '/b.js') {
    res.writeHead(200, { 'Content-Type': 'application/javascript' })
    res.end(code)
  } else {
    res.writeHead(200, { 'Content-Type': 'text/html' })
    res.end('<!doctype html><main></main>')
  }
})
await new Promise((done, reject) => server.once('error', reject).listen(0, '127.0.0.1', done))
const percentile = (values, q) => [...values].sort((a, b) => a - b)[Math.ceil(q * values.length) - 1]
const missed = frames => frames.filter(ms => ms > 25).length / frames.length
const classify = (deltas, interval, limit, control) =>
  deltas.every(value => control ? Math.abs(value) <= limit : value <= limit) &&
  interval[1] <= limit && (!control || interval[0] >= -limit)
    ? 'PASS' : !control && deltas.every(value => value > limit) && interval[0] > limit ? 'FAIL' : 'INCONCLUSIVE'
const variants = ['idle-a', 'idle-b', 'active', 'suspended']
let seed = 8725
const draw = length => Math.floor((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 0x100000000 * length)
function compare(a, b) {
  return { p95Delta: percentile(b, .95) - percentile(a, .95), missedDelta: missed(b) - missed(a) }
}
function intervals(pairs) {
  const draws = Array.from({ length: 600 }, () => {
    const a = [], b = []
    for (const _session of pairs) {
      const group = pairs[draw(pairs.length)]
      for (const _pair of group) {
        const [left, right] = group[draw(group.length)]
        a.push(...left)
        b.push(...right)
      }
    }
    return compare(a, b)
  })
  return Object.fromEntries(['p95Delta', 'missedDelta'].map(key =>
    [key, [.025, .975].map(q => percentile(draws.map(draw => draw[key]), q))]))
}

try {
  for (let session = 0; session < (diagnostic ? 1 : 3); session++) {
    const browser = await chromium.launch({ headless: true })
    try {
      raw.environment.chromium.push(browser.version())
      const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
      page.on('pageerror', error => raw.errors.push(error.stack))
      await page.goto(`http://127.0.0.1:${server.address().port}`)
      await page.evaluate(async url => {
        await import(url)
        const grid = document.createElement('yc-grid')
        grid.style.width = '1000px'
        grid.viewportHeight = 400
        grid.screenReaderAnnouncements = false
        grid.config = { selection: { rowKey: 'id', mode: 'multi-row' } }
        grid.columns = [{ key: 'name', width: 120, edit: { editable: () => { window.eligibility++; return true } } },
          ...Array.from({ length: 119 }, (_, index) => ({ key: 'c' + index, width: 120,
            render: (_value, row) => { window.renderers++; return row.name } }))]
        grid.data = Array.from({ length: 100000 }, (_, id) => ({ id, name: 'row ' + id }))
        grid.editing = { mode: 'inline', onCommit: () => { throw Error('Unexpected save') } }
        window.grid = grid
        window.renderers = window.eligibility = 0
        document.querySelector('main').append(grid)
        await grid.updateComplete
      }, session % 2 ? '/b.js' : '/a.js')
      const cdp = await page.context().newCDPSession(page)
      await cdp.send('Performance.enable')
      const sample = (variant, profile = false, suppressPanel = false) => page.evaluate(async ({ variant, profile, suppressPanel }) => {
        const grid = window.grid
        const api = grid.getEditing()
        const viewport = grid.shadowRoot.querySelector('.viewport')
        const frame = () => new Promise(resolve => requestAnimationFrame(resolve))
        const scroll = (top, left) => { viewport.scrollTop = top; viewport.scrollLeft = left; viewport.dispatchEvent(new Event('scroll')) }
        const ready = async () => { await frame(); await frame(); await grid.updateComplete }
        scroll(0, 0)
        await ready()
        if ((variant === 'active' || variant === 'suspended') && !api.beginEdit({ rowKey: 0, columnKey: 'name' })) {
          throw Error('Editor did not mount')
        }
        if (variant === 'suspended') {
          scroll(960, 1200)
          await ready()
          scroll(0, 0)
          await ready()
          if (!api.getState().active?.suspended) throw Error('Expected the buffer to remain suspended')
        }
        const panelStyle = suppressPanel ? document.createElement('style') : null
        if (panelStyle) {
          panelStyle.textContent = '.inline-editing-actions { display: none !important }'
          grid.shadowRoot.append(panelStyle)
        }
        const timings = {}
        const originals = []
        const wrap = (object, method) => {
          const original = object[method]
          if (typeof original !== 'function') return
          originals.push(() => { object[method] = original })
          object[method] = function (...args) {
            const start = performance.now()
            try { return original.apply(this, args) } finally {
              const stat = timings[method] ??= { calls: 0, ms: 0 }
              stat.calls++
              stat.ms += performance.now() - start
            }
          }
        }
        if (profile) {
          wrap(grid, 'updated')
          wrap(grid, 'formatCellValue')
          wrap(grid.inlineHost, 'sync')
          wrap(grid.inlineHost.controller, 'recheck')
        }
        let step = 0
        let disposal = null
        let actionMutations = 0
        let previewMutations = 0
        const inspect = records => {
          for (const record of records) {
            for (const node of record.removedNodes) if (node instanceof Element && node.matches('.inline-editor:not(.inline-edit-preview)')) {
              disposal = { step, time: performance.now() }
            }
            for (const node of record.addedNodes) if (node instanceof Element) {
              if (node.matches('.inline-editing-actions') || record.target.closest?.('.inline-editing-actions')) actionMutations++
              if (node.matches('.inline-edit-preview')) previewMutations++
            }
          }
        }
        const observer = profile ? new MutationObserver(inspect) : null
        const mounted = profile && grid.shadowRoot.querySelector('.inline-editor:not(.inline-edit-preview)')
        if (mounted) {
          const original = mounted.remove
          mounted.remove = function () {
            disposal = { step, time: performance.now() }
            return original.call(this)
          }
        }
        observer?.observe(grid.shadowRoot, { childList: true, subtree: true })
        const longTasks = []
        const longTaskObserver = profile && PerformanceObserver.supportedEntryTypes.includes('longtask')
          ? new PerformanceObserver(list => longTasks.push(...list.getEntries().map(entry => entry.duration))) : null
        longTaskObserver?.observe({ entryTypes: ['longtask'] })
        window.renderers = window.eligibility = 0
        const frames = []
        const phase = []
        try {
          let previous = await frame()
          for (step = 1; step <= 12; step++) {
            phase.push(performance.now() - previous)
            scroll(step * 360, step * 120)
            const next = await frame()
            frames.push(next - previous)
            previous = next
          }
          await grid.updateComplete
          if (api.getState().active && (!api.getState().active.suspended || grid.shadowRoot.querySelector('.inline-editor input'))) {
            throw Error('Expected one disposal and a suspended buffer')
          }
          if (observer) inspect(observer.takeRecords())
          return { frames, phase, disposal, timings, actionMutations, previewMutations, longTasks,
            renderers: window.renderers, eligibility: window.eligibility }
        } finally {
          observer?.disconnect()
          longTaskObserver?.disconnect()
          for (const restore of originals.reverse()) restore()
          if (api.getState().active) api.cancelEdit()
          panelStyle?.remove()
        }
      }, { variant, profile, suppressPanel })
      for (const variant of variants) for (let warm = 0; warm < 3; warm++) await sample(variant)
      await cdp.send('HeapProfiler.collectGarbage')
      for (let pair = 0; pair < raw.pairs; pair++) {
        const rotation = (pair + session) % variants.length
        const order = variants.slice(rotation).concat(variants.slice(0, rotation))
        if (session % 2) order.reverse()
        for (const variant of order) {
          raw.samples.push({ session, pair, variant, ...await sample(variant) })
        }
      }
      for (const variant of [...variants, 'active-panel-suppressed']) {
        const before = await cdp.send('Performance.getMetrics')
        const result = variant === 'active-panel-suppressed' ? await sample('active', true, true) : await sample(variant, true)
        const after = await cdp.send('Performance.getMetrics')
        const delta = name => (after.metrics.find(item => item.name === name)?.value ?? 0) -
          (before.metrics.find(item => item.name === name)?.value ?? 0)
        raw.instrumented.push({ session, variant, ...result,
          layoutCount: delta('LayoutCount'), layoutMs: 1000 * delta('LayoutDuration'), taskMs: 1000 * delta('TaskDuration') })
      }
      console.log('Wide lifecycle session', session + 1)
    } finally { await browser.close() }
  }
  assert.deepEqual(raw.errors, [])
  raw.summary = variants.slice(1).map(variant => {
    const pairs = raw.environment.chromium.map((_, session) => Array.from({ length: raw.pairs }, (_, pair) =>
      ['idle-a', variant].map(label => raw.samples.find(item =>
        item.session === session && item.pair === pair && item.variant === label).frames)))
    const sessions = pairs.map((group, session) => {
      const a = group.flatMap(([left]) => left), b = group.flatMap(([, right]) => right)
      return { session, baselineP95: percentile(a, .95), variantP95: percentile(b, .95),
        ...compare(a, b) }
    })
    const interval = intervals(pairs)
    return { variant, sessions, interval,
      p95: classify(sessions.map(item => item.p95Delta), interval.p95Delta, 2, variant === 'idle-b'),
      missed: classify(sessions.map(item => item.missedDelta), interval.missedDelta, .02, variant === 'idle-b') }
  })
  console.log(JSON.stringify(raw.summary))
} catch (error) {
  raw.errors.push(error.stack)
  throw error
} finally {
  const output = resolve(file)
  mkdirSync(dirname(output), { recursive: true })
  writeFileSync(output, JSON.stringify(raw) + '\n')
  server.close()
}
