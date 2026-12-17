import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { performance } from 'node:perf_hooks'
import { pathToFileURL } from 'node:url'

const baselinePath = process.argv[2]
const output = resolve(process.argv[3] ?? '.private/community-editing/batch-local-diagnostic.json')
const repetitions = Number(process.argv[4] ?? 5)
assert(baselinePath && globalThis.gc && Number.isSafeInteger(repetitions) && repetitions > 0,
  'Pass the built Batch 1 worktree and run Node with --expose-gc.')

async function core(path) {
  return import(pathToFileURL(resolve(path, 'packages/grid-core/dist/index.js')))
}

function percentile(samples, fraction) {
  return samples.slice().sort((a, b) => a - b)[Math.ceil(samples.length * fraction) - 1]
}

function fixture(createEditingController, mode, addresses) {
  const column = { kind: 'number', visible: true, editable: true }
  const rows = new Map()
  for (const { rowKey, columnKey } of addresses) {
    let row = rows.get(rowKey)
    if (!row) rows.set(rowKey, row = { id: rowKey })
    row[columnKey] = 0
  }
  for (const row of rows.values()) Object.freeze(row)
  let authority = rows
  let visible = () => true
  let write
  let receive
  let nextPublication
  const controller = createEditingController({
    row: key => authority.get(key), column: () => column, read: (row, key) => row[key],
    displayed: address => visible(address), notify() {},
    adopt(marker) { authority = nextPublication; controller.adopted(marker); return true }
  }, {
    mode,
    rowValidators: { columns: ['c0'], sync: [context => { context.getValue('c0') }] },
    onCommit(request) { write = request; return new Promise(resolve => { receive = resolve }) }
  })
  return { controller, rows, get write() { return write }, accept: receipt => receive(receipt),
    visible: predicate => { visible = predicate }, setPublication: () => {
      nextPublication = new Map([...rows].map(([key, row]) => {
        const adopted = { ...row }
        for (const field of Object.keys(adopted)) if (field !== 'id') adopted[field] = 1
        return [key, Object.freeze(adopted)]
      }))
    } }
}

function waitTurn() {
  return new Promise(resolve => setImmediate(resolve))
}

async function batchSample(create, count, pattern, discard) {
  const width = pattern === 'wide' ? 125 : pattern === 'clustered' ? 5 : 1
  const addresses = Array.from({ length: count }, (_, index) => ({
    rowKey: Math.floor(index / width), columnKey: `c${index % width}`
  }))
  const f = fixture(create, 'batch', addresses)
  await waitTurn()
  globalThis.gc()
  const before = process.memoryUsage().heapUsed
  const stage = []
  const revert = []
  assert(f.controller.beginBatch())
  for (const [index, address] of addresses.entries()) {
    if (pattern === 'mixed' && index % 25 === 0) {
      f.visible(target => Math.floor(target.rowKey / 25) === Math.floor(index / 25))
    }
    assert(f.controller.beginEdit(address))
    f.controller.setInput('1')
    const start = performance.now()
    const result = f.controller.commitEdit()
    stage.push(performance.now() - start)
    assert.equal((await result).status, 'staged')
  }
  assert.equal(f.controller.getState().dirtyCellCount, count)
  await waitTurn()
  globalThis.gc()
  const retainedBytes = process.memoryUsage().heapUsed - before
  for (const address of addresses.slice(-100)) {
    const start = performance.now()
    assert(f.controller.revertChange(address))
    revert.push(performance.now() - start)
    if (pattern === 'mixed') f.visible(target => Math.floor(target.rowKey / 25) === Math.floor(address.rowKey / 25))
    assert(f.controller.beginEdit(address))
    f.controller.setInput('1')
    assert.equal((await f.controller.commitEdit()).status, 'staged')
  }
  let start = performance.now()
  const snapshot = f.controller.getPendingChanges()
  const snapshotMs = performance.now() - start
  assert.equal(snapshot.length, count)
  let transaction
  if (discard) {
    start = performance.now()
    assert(f.controller.discardBatch())
    transaction = { discardMs: performance.now() - start }
  } else {
    start = performance.now()
    const committing = f.controller.commitBatch()
    const admissionMs = performance.now() - start
    assert.equal(f.write?.changes.length, count)
    start = performance.now()
    const canonical = f.write.changes.map(({ address, proposedValue }) => ({ address, value: proposedValue }))
    const applicationReceiptMs = performance.now() - start
    start = performance.now()
    f.accept({ status: 'accepted', canonical })
    const result = await committing
    const receiptMs = performance.now() - start
    assert.equal(result.status, 'awaiting-publication')
    start = performance.now()
    f.setPublication()
    const applicationModelMs = performance.now() - start
    start = performance.now()
    assert(f.controller.publish({ kind: 'local', data: [], token: f.write.publicationToken }))
    const reconciliationMs = performance.now() - start
    transaction = { admissionMs, receiptMs, reconciliationMs, applicationReceiptMs, applicationModelMs }
  }
  assert.equal(f.controller.getState().dirtyCellCount, 0)
  f.controller.dispose()
  return { stageP95Ms: percentile(stage, 0.95), revertP95Ms: percentile(revert, 0.95), retainedBytes, snapshotMs, ...transaction }
}

function inlineSample(create) {
  const address = { rowKey: 1, columnKey: 'c0' }
  const { controller } = fixture(create, 'inline', [address])
  const timings = []
  for (let i = 0; i < 1024; i++) {
    const start = performance.now()
    assert(controller.beginEdit(address))
    assert(controller.cancelEdit())
    if (i >= 24) timings.push(performance.now() - start)
  }
  controller.dispose()
  return percentile(timings, 0.95)
}

const candidate = (await core('.')).createEditingController
const baseline = (await core(baselinePath)).createEditingController
const results = []
const controls = []
await batchSample(candidate, 200, 'clustered', true)
for (let run = 0; run < repetitions; run++) {
  controls.push(run % 2 === 0 ? { baseline: inlineSample(baseline), candidate: inlineSample(candidate) }
    : { candidate: inlineSample(candidate), baseline: inlineSample(baseline) })
  for (const count of [1_000, 10_000]) {
    for (const pattern of ['clustered', 'wide', 'mixed']) {
      results.push({ count, pattern, run, ...await batchSample(candidate, count, pattern, run % 2 === 0) })
    }
  }
}
mkdirSync(dirname(output), { recursive: true })
writeFileSync(output, JSON.stringify({ node: process.version, repetitions, controls, results }, null, 2) + '\n')
console.log(output)
