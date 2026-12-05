import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { cpus, platform, release } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { brotliCompressSync, gzipSync } from 'node:zlib'
import { chromium } from 'playwright'
import { build } from 'vite'

const [mode, baselinePath, comparedPath, outputPath, previousPath] = process.argv.slice(2)
assert(['diagnose', 'qualify'].includes(mode) && baselinePath && comparedPath && outputPath,
  'Usage: node editing-r2-mount.mjs <diagnose|qualify> <v1.3.0 worktree> <R1 or candidate worktree> <output JSON> [pre-R1 worktree]')
const diagnostic = mode === 'diagnose'
const baseline = resolve(baselinePath)
const candidate = resolve(comparedPath)
const output = resolve(outputPath)
const source = (root, verifiedBundle) => {
  const marker = join(root, '.git')
  const gitdir = statSync(marker).isFile() ? /^gitdir: (.+)$/m.exec(readFileSync(marker, 'utf8'))?.[1].trim() : marker
  assert(gitdir, 'Expected Git checkout or linked worktree')
  const git = (...args) => execFileSync('git', ['--no-optional-locks', '--git-dir=' + resolve(root, gitdir),
    '--work-tree=' + root, ...args], { cwd: root, encoding: 'utf8', timeout: 20_000 }).trim()
  // The frozen historical comparison is verified by its previously recorded
  // bundle hash. Other worktrees must also be clean.
  if (!verifiedBundle) assert.equal(git('status', '--porcelain', '--untracked-files=no'), '', 'Tracked worktree must be clean')
  return { sha: git('rev-parse', 'HEAD'), lockfile: hash(readFileSync(join(root, 'pnpm-lock.yaml'))) }
}
const hash = value => createHash('sha256').update(value).digest('hex')
const settings = { target: 'es2022', minify: true, modulePreload: false }
const manifest = {}
const payloads = new Map()
function ablation(name) {
  let transformed = false
  return {
    name,
    transform(code, id) {
      if (name === 'core-clock' && id.replaceAll('\\', '/').endsWith('/dist/core/createGridEngine.js')) {
        const start = '    const initialConfig = normalizeConfig(config);'
        const end = '    return engine;'
        assert(code.includes(start) && code.includes(end), 'Core clock markers moved')
        transformed = true
        return code.replace(start, '    const start = performance.now();\n' + start).replace(end,
          '    globalThis.r2CoreInit = performance.now() - start;\n' + end)
      }
      if (name === 'without-rules' && id.replaceAll('\\', '/').endsWith('/dist/components/DataGrid.js')) {
        const from = code.indexOf('    .cell.editing-cell {')
        const to = code.indexOf('    .cell-align-left', from)
        assert(from >= 0 && to > from, 'Editing stylesheet split point changed')
        transformed = true
        return code.slice(0, from) + code.slice(to)
      }
      if (name === 'without-host' && id.replaceAll('\\', '/').endsWith('/dist/editing/inlineHost.js')) {
        transformed = true
        return 'export function createInlineHost() { throw Error("Disabled-only diagnostic ablation"); }'
      }
      if (name === 'without-fields' && id.replaceAll('\\', '/').endsWith('/dist/components/DataGrid.js')) {
        const fields = /^        this\.(?:editingNeedsData|editingBoundary|editingSchema|editingAdoption|editingAdopting) = (?:false|0);\r?\n/gm
        assert.equal([...code.matchAll(fields)].length, 5, 'Editing field list changed')
        transformed = true
        return code.replace(fields, '')
      }
    },
    buildEnd(error) { if (!error) assert(transformed, 'Diagnostic ablation did not run: ' + name) }
  }
}

async function bundle(label, root, variant) {
  const identity = source(root, diagnostic && label === 'pre-r1')
  const result = await build({ root, configFile: false, mode: 'production',
    plugins: variant ? [ablation(variant)] : [],
    build: { ...settings, write: false, rollupOptions: { input: join(root, 'packages/grid-web/dist/index.js') } }
  })
  const chunks = result.output ?? result[0].output
  assert.equal(chunks.length, 1)
  const body = Buffer.from(chunks[0].code)
  payloads.set(label, body)
  manifest[label] = { ...identity, ablation: variant ?? null, sha256: hash(body), minified: body.length,
    gzip: gzipSync(body).length, brotli: brotliCompressSync(body).length }
}

await bundle('baseline', baseline)
assert.equal(manifest.baseline.sha, '2ab7ee2b952f3e3c664b288ecad5912fc0739ad6')
assert.equal(manifest.baseline.sha256, '070915e55968b48f107ff7d6f71d5fcb62ec4865605893e59fdc2805cb11be02')
await bundle('candidate', candidate)
if (diagnostic) {
  assert(previousPath, 'The diagnostic requires the exact pre-R1 checkout')
  assert.equal(manifest.candidate.sha, 'ca2fa44bd74e6c19f7704f41a088313a4d989f39')
  assert.equal(manifest.candidate.sha256, '9bc1c6413e75ce347d13f655cd8a8b8d22aedc9768bdfc50435ef2d354211a4f')
  await bundle('pre-r1', resolve(previousPath))
  assert.equal(manifest['pre-r1'].sha, 'beb8e3287b88bcec834d89e75df0776976a2ca62')
  assert.equal(manifest['pre-r1'].sha256, '2e971d7b0e7807eb96eb19838bc64904c851e5ba3874172e501488d0f298b8fb')
  await bundle('without-rules', candidate, 'without-rules')
  await bundle('without-host', candidate, 'without-host')
  await bundle('without-fields', candidate, 'without-fields')
  await bundle('core-clock', candidate, 'core-clock')
}
for (const entry of Object.values(manifest)) assert.equal(entry.lockfile, manifest.baseline.lockfile)

const server = createServer((request, response) => {
  const url = new URL(request.url, 'http://loopback')
  const artifact = url.searchParams.get('artifact')
  const body = url.pathname === '/grid.js' && payloads.get(artifact)
  if (body) {
    response.writeHead(200, { 'content-type': 'application/javascript', 'cache-control': 'no-store' })
    response.end(body)
  } else {
    response.writeHead(200, { 'content-type': 'text/html', 'cache-control': 'no-store' })
    response.end('<!doctype html><title>Grid mount probe</title><main></main>')
  }
})
await new Promise((done, reject) => server.once('error', reject).listen(0, '127.0.0.1', done))
const url = 'http://127.0.0.1:' + server.address().port
const viewport = { width: 1280, height: 900 }
const raw = {
  mode, artifacts: manifest, settings, viewport,
  environment: { node: process.version, os: platform(), release: release(), cpu: cpus()[0]?.model,
    power: process.env.LITGRID_POWER_SCHEME, chromium: [] },
  protocol: diagnostic ? { sessions: 2, blocks: 4, trace: 'one separate trace burst per variant' }
    : { sessions: 3, pairs: 30, warmups: 8, order: 'AB/BA alternating with session/workload crossover',
      cold: 'fresh document and no-store module in the same browser process', warm: 'preloaded realm with cached rows' },
  samples: [], traced: [], errors: []
}
mkdirSync(dirname(output), { recursive: true })
const save = () => writeFileSync(output, JSON.stringify(raw) + '\n')
const modulePath = (artifact, label) => '/grid.js?artifact=' + artifact + '&label=' + label

async function mount(realm, { artifact, label, workload, profile }) {
  return realm.evaluate(async ({ path, workload, profile }) => {
    const frame = () => new Promise(resolve => requestAnimationFrame(resolve))
    const warm = workload === 'warm'
    const count = warm ? 30000 : 10000
    const phases = {}
    const clock = (name, work) => {
      const started = performance.now()
      try { return work() } finally { phases[name] = (phases[name] ?? 0) + performance.now() - started }
    }
    const data = warm
      ? window.rows ??= Array.from({ length: count }, (_, id) => ({ id, name: 'row ' + id }))
      : Array.from({ length: count }, (_, id) => ({ id, name: 'row ' + id }))
    const previousDefine = customElements.define
    if (profile) customElements.define = function (...args) {
      return clock('registration', () => previousDefine.apply(this, args))
    }
    const started = performance.now()
    if (!warm || !customElements.get('yc-grid')) await import(path)
    const moduleReady = performance.now() - started
    if (profile) customElements.define = previousDefine
    const prototype = customElements.get('yc-grid').prototype
    const restorers = []
    if (profile) for (const method of ['createRenderRoot', 'scheduleUpdate', 'render', 'firstUpdated', 'updated', 'updateScrollbarWidth']) {
      const original = prototype[method]
      const owned = Object.hasOwn(prototype, method)
      if (typeof original !== 'function') continue
      const key = method === 'createRenderRoot' ? 'shadowAndStyles' : method
      prototype[method] = function (...args) { return clock(key, () => original.apply(this, args)) }
      restorers.push(() => { if (owned) prototype[method] = original; else delete prototype[method] })
    }
    const make = () => document.createElement('yc-grid')
    const grid = profile ? clock('construction', make) : make()
    if (profile && typeof window.r2CoreInit === 'number') phases.coreInitialization = window.r2CoreInit
    let calls = 0
    const config = () => {
      grid.style.width = '1000px'
      grid.viewportHeight = 400
      grid.screenReaderAnnouncements = false
      grid.config = { selection: { mode: 'multi-row' } }
      grid.columns = Array.from({ length: 12 }, (_, index) => ({
        key: (warm ? 'name' : 'cold-') + index, width: 120, accessor: row => row.name,
        render: value => { calls++; return value }
      }))
    }
    if (profile) clock('configuration', config); else config()
    try {
      if (warm) await frame()
      const adoptStarted = performance.now()
      if (profile) {
        clock('adopt', () => { grid.data = data })
        clock('connect', () => document.querySelector('main').append(grid))
      } else {
        grid.data = data
        document.querySelector('main').append(grid)
      }
      const js = performance.now() - adoptStarted
      if (warm) await undefined
      await grid.updateComplete
      const rendered = performance.now() - (warm ? adoptStarted : started)
      const first = grid.shadowRoot.querySelector('[role="gridcell"][data-row-index="0"][data-column-index="0"]')
      if (first?.textContent.trim() !== 'row 0') throw Error('Unexpected first cell')
      const mounted = grid.shadowRoot.querySelectorAll('[role="gridcell"]').length
      const renderers = calls
      await frame()
      await frame()
      const usable = performance.now() - (warm ? adoptStarted : started)
      const resource = profile && performance.getEntriesByType('resource').find(entry => entry.name.endsWith(path))
      return { js, rendered, usable, renderers, mounted, moduleReady,
        ...(profile ? { phases, resource: resource && {
          request: resource.requestStart, responseStart: resource.responseStart, responseEnd: resource.responseEnd,
          encodedBytes: resource.encodedBodySize, decodedBytes: resource.decodedBodySize
        } } : {}) }
    } finally {
      grid.remove()
      for (const restore of restorers.reverse()) restore()
    }
  }, { path: modulePath(artifact, label), workload, profile })
}

async function warmPage(browser, labels) {
  const page = await browser.newPage({ viewport })
  await page.goto(url)
  const surfaces = new Map()
  for (const [label, artifact] of labels) {
    await page.evaluate(async ({ label, path }) => {
      const iframe = document.createElement('iframe')
      iframe.name = label
      iframe.style.cssText = 'position:absolute;inset:0;width:1280px;height:900px;border:0;visibility:hidden'
      const loaded = new Promise(done => iframe.addEventListener('load', done, { once: true }))
      iframe.src = '/realm'
      document.body.append(iframe)
      await loaded
      await iframe.contentWindow.eval('import(' + JSON.stringify(path) + ')')
    }, { label, path: modulePath(artifact, label) })
    surfaces.set(label, page.frame({ name: label }))
  }
  return { page, async select(label) {
    await page.evaluate(active => {
      for (const iframe of document.querySelectorAll('iframe')) iframe.style.visibility = iframe.name === active ? 'visible' : 'hidden'
    }, label)
    const realm = surfaces.get(label)
    await realm.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))))
    return realm
  } }
}

async function trace(page, path, fn) {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Performance.enable')
  const before = await cdp.send('Performance.getMetrics')
  const finished = new Promise(done => cdp.once('Tracing.tracingComplete', done))
  await cdp.send('Tracing.start', { transferMode: 'ReturnAsStream',
    categories: 'devtools.timeline,v8,blink.user_timing,disabled-by-default-v8.compile,disabled-by-default-v8.gc' })
  try {
    const sample = await fn()
    const after = await cdp.send('Performance.getMetrics')
    return { ...sample, before: before.metrics, after: after.metrics, trace: path }
  } finally {
    await cdp.send('Tracing.end')
    const { stream } = await finished
    const chunks = []
    for (;;) {
      const part = await cdp.send('IO.read', { handle: stream })
      chunks.push(Buffer.from(part.data, part.base64Encoded ? 'base64' : 'utf8'))
      if (part.eof) break
    }
    await cdp.send('IO.close', { handle: stream })
    await cdp.detach()
    writeFileSync(join(dirname(output), path), gzipSync(Buffer.concat(chunks)))
  }
}

async function effectiveSample(browser, warm, cold, options) {
  if (options.workload === 'warm') return mount(await warm.select(options.label), options)
  if (options.workload === 'fresh-process') {
    const ready = performance.now()
    const fresh = await chromium.launch({ headless: true })
    try {
      const launch = performance.now() - ready
      const page = await fresh.newPage({ viewport })
      await page.goto(url + '/cold')
      return { ...await mount(page, options), launch }
    } finally { await fresh.close() }
  }
  await cold.goto(url + '/cold')
  return mount(cold, options)
}

try {
  for (let session = 0; session < raw.protocol.sessions; session++) {
    const browser = await chromium.launch({ headless: true })
    try {
      raw.environment.chromium.push(browser.version())
      const labels = diagnostic ? Object.keys(manifest).filter(key => key !== 'core-clock').map(key => [key, key])
        : [['a', 'baseline'], ['b', 'baseline'], ['c', 'candidate']]
      const warm = await warmPage(browser, labels)
      const cold = await browser.newPage({ viewport })
      for (const page of [warm.page, cold]) page.on('pageerror', error => raw.errors.push(error.message))
      for (const [label, artifact] of labels) {
        await cold.bringToFront()
        await cold.goto(url + '/cold')
        await mount(cold, { artifact, label, workload: 'cold', profile: false })
        await warm.page.bringToFront()
        for (let n = 0; n < (diagnostic ? 4 : raw.protocol.warmups); n++) {
          await mount(await warm.select(label), { artifact, label, workload: 'warm', profile: false })
        }
      }
      const cdp = await warm.page.context().newCDPSession(warm.page)
      await cdp.send('HeapProfiler.collectGarbage')
      await cdp.detach()
      for (const workload of session % 2 ? ['cold', 'warm'] : ['warm', 'cold']) {
        await (workload === 'warm' ? warm.page : cold).bringToFront()
        for (let pair = 0; pair < (diagnostic ? raw.protocol.blocks : raw.protocol.pairs); pair++) {
          const shift = (Math.floor(pair / 2) + session) % labels.length
          const order = labels.slice(shift).concat(labels.slice(0, shift))
          if ((pair + session) % 2) order.reverse()
          for (const [label, artifact] of order) {
            raw.samples.push({ session, pair, workload, label, artifact,
              ...await effectiveSample(browser, warm, cold, { artifact, label, workload, profile: false }) })
          }
        }
        console.log('Mount', mode, 'session', session + 1, workload)
      }
      if (diagnostic && session === 0) {
        for (const [label, artifact] of labels) {
          for (const workload of ['warm', 'cold']) {
            const page = workload === 'warm' ? warm.page : cold
            await page.bringToFront()
            const realm = workload === 'warm' ? await warm.select(label) : cold
            if (workload === 'cold') await cold.goto(url + '/cold')
            const path = 'r2-trace-' + label + '-' + workload + '.json.gz'
            raw.traced.push({ label, workload, ...await trace(page, path,
              () => mount(realm, { artifact, label, workload, profile: true })) })
          }
        }
        for (const [label, artifact] of labels.slice(0, 3)) {
          raw.traced.push({ label, workload: 'fresh-process',
            ...await effectiveSample(browser, warm, cold, { artifact, label, workload: 'fresh-process', profile: true }) })
        }
        await cold.bringToFront()
        await cold.goto(url + '/cold')
        raw.traced.push({ label: 'core-clock', workload: 'cold',
          ...await mount(cold, { artifact: 'core-clock', label: 'core-clock', workload: 'cold', profile: true }) })
      }
      save()
    } finally { await browser.close() }
  }
  assert.deepEqual(raw.errors, [])
} catch (error) {
  raw.errors.push(error.stack)
  throw error
} finally {
  save()
  server.close()
}
