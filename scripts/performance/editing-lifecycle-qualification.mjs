import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { dirname, resolve } from 'node:path'
import { chromium } from 'playwright'
import { build } from 'vite'

const output = resolve(process.argv[2] ?? '.private/community-editing/lifecycle.json')
const sha = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
execFileSync('git', ['diff', '--quiet', 'HEAD', '--', 'packages'])
const artifact = await build({
  configFile: false, mode: 'production',
  build: { write: false, target: 'es2022', minify: true, modulePreload: false,
    rollupOptions: { input: resolve('packages/grid-web/dist/index.js') } }
})
const chunks = artifact.output ?? artifact[0].output
assert.equal(chunks.length, 1)
const code = chunks[0].code
const sha256 = createHash('sha256').update(code).digest('hex')
const server = createServer((request, response) => {
  if (request.url === '/grid.js') {
    response.writeHead(200, { 'Content-Type': 'application/javascript' })
    response.end(code)
  } else {
    response.writeHead(200, { 'Content-Type': 'text/html' })
    response.end('<!doctype html><main></main><script type="module" src="/grid.js"></script>')
  }
})
await new Promise((done, reject) => server.once('error', reject).listen(0, '127.0.0.1', done))
const url = `http://127.0.0.1:${server.address().port}`
const raw = { sha, artifact: { bytes: Buffer.byteLength(code), sha256 }, pairsPerSession: 30, browsers: [], samples: [], heap: [], errors: [] }
const setups = [{ rows: 10000, columns: 12 }, { rows: 100000, columns: 120 }]
const percentile = (values, q) => [...values].sort((a, b) => a-b)[Math.ceil(q * values.length) - 1]
const missed = frames => frames.filter(duration => duration > 25).length / frames.length
const assessment = (values, allowance) => values.every(value => value <= allowance) ? 'PASS'
  : values.every(value => value > allowance) ? 'FAIL' : 'INCONCLUSIVE'

try {
  for (let session = 0; session < 3; session++) {
    const browser = await chromium.launch({ headless: true })
    try {
      raw.browsers.push(browser.version())
      const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
      page.on('pageerror', error => raw.errors.push(error.stack))
      await page.goto(url)
      await page.waitForFunction(() => !!customElements.get('yc-grid'))
      const cdp = await page.context().newCDPSession(page)
      for (const workload of setups) {
        await page.evaluate(async ({ rows, columns }) => {
          const grid = document.createElement('yc-grid')
          grid.style.width = '1000px'
          grid.viewportHeight = 400
          grid.screenReaderAnnouncements = false
          grid.config = { selection: { rowKey: 'id', mode: 'multi-row' } }
          grid.columns = [{ key: 'name', width: 120, edit: { editable: true } },
            ...Array.from({ length: columns - 1 }, (_, index) => ({ key: 'c' + index, width: 120, accessor: row => row.name }))]
          grid.data = Array.from({ length: rows }, (_, id) => ({ id, name: 'row ' + id }))
          grid.editing = { mode: 'inline', onCommit: () => { throw Error('Unexpected persistence') } }
          document.querySelector('main').replaceChildren(grid)
          await grid.updateComplete
          window.grid = grid
        }, workload)
        const sample = active => page.evaluate(async active => {
          const grid = window.grid
          const api = grid.getEditing()
          const viewport = grid.shadowRoot.querySelector('.viewport')
          const frame = () => new Promise(resolve => requestAnimationFrame(resolve))
          viewport.scrollTop = 0
          viewport.scrollLeft = 0
          viewport.dispatchEvent(new Event('scroll'))
          await frame()
          await frame()
          await grid.updateComplete
          if (active && !api.beginEdit({ rowKey: 0, columnKey: 'name' })) throw Error('Expected a mounted first-row editor')
          const result = []
          let previous = await frame()
          for (let step = 1; step <= 12; step++) {
            viewport.scrollTop = step * 360
            viewport.scrollLeft = step * 120
            viewport.dispatchEvent(new Event('scroll'))
            const next = await frame()
            result.push(next - previous)
            previous = next
          }
          await grid.updateComplete
          if (active) {
            if (!api.getState().active?.suspended || grid.shadowRoot.querySelector('.inline-editor')) throw Error('Expected suspended editor without a retained host')
            api.cancelEdit()
          }
          return result
        }, active)
        for (const active of [false, true]) for (let warmup = 0; warmup < 3; warmup++) await sample(active)
        await cdp.send('HeapProfiler.collectGarbage')
        for (let pair = 0; pair < raw.pairsPerSession; pair++) {
          const order = (pair + session) % 2 ? [true, false] : [false, true]
          for (const active of order) raw.samples.push({ session, pair, active, ...workload, frames: await sample(active) })
        }
        await page.evaluate(async () => {
          const grid = window.grid
          const viewport = grid.shadowRoot.querySelector('.viewport')
          viewport.scrollTop = viewport.scrollLeft = 0
          viewport.dispatchEvent(new Event('scroll'))
          await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))
          await grid.updateComplete
          const api = grid.getEditing()
          for (let index = 0; index < 50; index++) {
            if (!api.beginEdit({ rowKey: 0, columnKey: 'name' }) || !api.cancelEdit()) throw Error('Warmup failed')
          }
        })
        await cdp.send('HeapProfiler.collectGarbage')
        await cdp.send('HeapProfiler.collectGarbage')
        const before = await cdp.send('Runtime.getHeapUsage')
        await page.evaluate(() => {
          const api = window.grid.getEditing()
          for (let index = 0; index < 1000; index++) {
            if (!api.beginEdit({ rowKey: 0, columnKey: 'name' }) || !api.cancelEdit()) throw Error('Dispose cycle failed')
          }
          if (window.grid.shadowRoot.querySelector('.inline-editor')) throw Error('Detached cycles left an editor')
        })
        await cdp.send('HeapProfiler.collectGarbage')
        await cdp.send('HeapProfiler.collectGarbage')
        const after = await cdp.send('Runtime.getHeapUsage')
        raw.heap.push({ session, ...workload, before, after, retainedBytes: after.usedSize - before.usedSize })
        console.log('Lifecycle session', session + 1, workload)
      }
    } finally { await browser.close() }
  }
  raw.summary = setups.map(workload => {
    const sessions = [0, 1, 2].map(session => {
      const rows = raw.samples.filter(row => row.rows === workload.rows && row.session === session)
      const idle = rows.filter(row => !row.active).flatMap(row => row.frames)
      const editing = rows.filter(row => row.active).flatMap(row => row.frames)
      assert.equal(idle.length, 360)
      assert.equal(editing.length, 360)
      return { session, idleP95: percentile(idle, .95), editingP95: percentile(editing, .95),
        p95Delta: percentile(editing, .95) - percentile(idle, .95),
        idleMissedRate: missed(idle), editingMissedRate: missed(editing), missedRateDelta: missed(editing) - missed(idle) }
    })
    const retained = raw.heap.filter(entry => entry.rows === workload.rows).map(entry => entry.retainedBytes)
    return {
      ...workload, sessions, retained, outcomes: {
        p95FrameDelta: assessment(sessions.map(session => session.p95Delta), 2),
        missedFrameDelta: assessment(sessions.map(session => session.missedRateDelta), .02),
        retainedHeap: assessment(retained, 1024 * 1024)
      }
    }
  })
  assert.deepEqual(raw.errors, [])
  console.log(JSON.stringify(raw.summary))
} catch (error) {
  raw.errors.push(error.stack)
  throw error
} finally {
  mkdirSync(dirname(output), { recursive: true })
  writeFileSync(output, JSON.stringify(raw) + '\n')
  server.close()
}
