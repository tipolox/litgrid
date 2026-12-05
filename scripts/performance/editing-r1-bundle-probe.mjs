import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { brotliCompressSync, gzipSync } from 'node:zlib'
import { build } from 'vite'

const output = process.argv[2] ?? '.private/community-editing/r1-bundle-probe.json'
const sha = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
execFileSync('git', ['diff', '--quiet', 'HEAD', '--', 'packages'])
const entries = {
  webRegistration: "import 'r1-web'",
  webEditingProbe: "import { getGridEditing } from 'r1-web'; globalThis.litGridProbe = getGridEditing",
  coreEngine: "import { createGridEngine } from 'r1-core'; globalThis.litGridEngine = createGridEngine"
}
const result = {}
for (const [name, source] of Object.entries(entries)) {
  const virtual = 'r1-bundle-entry'
  const built = await build({
    configFile: false, mode: 'production',
    resolve: { alias: { 'r1-web': resolve('packages/grid-web/dist/index.js'), 'r1-core': resolve('packages/grid-core/dist/index.js') } },
    plugins: [{ name: 'editing-bundle-probe', resolveId: id => id === virtual ? '\0' + virtual : undefined,
      load: id => id === '\0' + virtual ? source : undefined }],
    build: { write: false, target: 'es2022', minify: true, modulePreload: false, rollupOptions: { input: virtual } }
  })
  const chunks = built.output ?? built[0].output
  assert.equal(chunks.length, 1)
  const bytes = Buffer.from(chunks[0].code)
  result[name] = {
    minified: bytes.length, gzip: gzipSync(bytes).length, brotli: brotliCompressSync(bytes).length,
    editingModules: Object.entries(chunks[0].modules).filter(([path]) => path.replaceAll('\\', '/').includes('/editing/'))
      .map(([path, module]) => ({ name: path.replaceAll('\\', '/').split('/').at(-1),
        renderedLength: module.renderedLength, exported: module.renderedExports }))
  }
}
writeFileSync(output, JSON.stringify({ sha, result }, null, 2) + '\n')
console.log(JSON.stringify(result))
