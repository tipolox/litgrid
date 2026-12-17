import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { performance } from 'node:perf_hooks'
import { createEditingController, createGridValidationPool } from '../../packages/grid-core/dist/index.js'

const output = resolve(process.argv[2] ?? '.private/community-editing/batch-async-diagnostic.json')
const repetitions = Number(process.argv[3] ?? 3)
assert(globalThis.gc && Number.isSafeInteger(repetitions) && repetitions > 0, 'Run with Node --expose-gc.')
const turn = () => new Promise(resolve => setImmediate(resolve))
const p95 = values => values.slice().sort((a, b) => a - b)[Math.ceil(values.length * 0.95) - 1]

async function sample(count, collect) {
  const source = Object.freeze(Array.from({ length: count }, (_, id) => Object.freeze({ id, value: 1, maximum: 9 })))
  const pool = createGridValidationPool()
  const running = new Map()
  const time = new Map()
  const stage = []
  const finish = []
  let peakLive = 0
  let writes = 0
  const column = { kind: 'number', visible: true, editable: true,
    validators: { columns: ['maximum'], async: [({ rowKey, getValue }) => {
      assert.equal(getValue('maximum'), 9)
      return new Promise(receive => {
        if (collect) return receive()
        running.set(rowKey, () => { running.delete(rowKey); receive() })
        peakLive = Math.max(peakLive, running.size)
      })
    }] } }
  const controller = createEditingController({
    row: key => source[key], column: () => column, read: (row, key) => row[key],
    displayed: () => true, validationPool: () => pool, adopt: () => false,
    notify: event => {
      if (event.type !== 'validation' || !event.address || !time.has(event.address.rowKey)) return
      finish.push(performance.now() - time.get(event.address.rowKey))
      time.delete(event.address.rowKey)
    }
  }, { mode: 'batch', onCommit: () => { writes++; return { status: 'rejected' } } })
  await turn()
  globalThis.gc()
  const idleHeap = process.memoryUsage().heapUsed
  assert(controller.beginBatch())
  for (let rowKey = 0; rowKey < count; rowKey++) {
    assert(controller.beginEdit({ rowKey, columnKey: 'value' }))
    controller.setInput('2')
    const start = performance.now()
    const staged = controller.commitEdit()
    stage.push(performance.now() - start)
    assert.equal((await staged).status, 'staged')
  }
  await turn()
  globalThis.gc()
  const queuedHeap = process.memoryUsage().heapUsed - idleHeap
  const queued = pool.counts()
  if (!collect) {
    assert.equal(queued.live, 8)
    assert.equal(queued.queued, count - 8)
    assert.equal((await controller.commitBatch()).status, 'validation-pending')
    assert.equal(writes, 0)
    while (running.size) {
      const [rowKey, done] = running.entries().next().value
      time.set(rowKey, performance.now())
      done()
      await turn()
    }
    assert.equal(finish.length, count)
    assert.equal(peakLive, 8)
  }
  globalThis.gc()
  const settledHeap = process.memoryUsage().heapUsed - idleHeap
  assert.equal(controller.validationPending(), false)
  controller.dispose()
  await turn()
  globalThis.gc()
  assert.deepEqual(pool.counts(), { live: 0, queued: 0 })
  return { count, stageAndScheduleP95Ms: p95(stage), settlementP95Ms: finish.length ? p95(finish) : 0,
    queuedHeap, settledHeap, disposedHeap: process.memoryUsage().heapUsed - idleHeap, peakLive, queued }
}

await sample(50, true)
const results = []
for (let repetition = 0; repetition < repetitions; repetition++) {
  for (const count of [1_000, 10_000]) results.push({ repetition, ...await sample(count, false) })
}
mkdirSync(dirname(output), { recursive: true })
writeFileSync(output, JSON.stringify({ node: process.version, results }, null, 2) + '\n')
console.log(output)
