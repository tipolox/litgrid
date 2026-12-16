import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'

const [input, output] = process.argv.slice(2)
assert(input && output, 'Usage: node summarize-editing-calibration.mjs <raw JSON or JSON.gz> <summary JSON>')
const bytes = readFileSync(input)
const raw = JSON.parse(input.endsWith('.gz') ? gunzipSync(bytes) : bytes)
assert.deepEqual(raw.artifacts.a, raw.artifacts.b)
assert.deepEqual(raw.errors, [])
const sessions = raw.environment.chromium.length
assert(sessions >= 3 && raw.pairsPerSession >= 30)
assert.equal(raw.samples.length, sessions * raw.pairsPerSession * raw.cases.length * 2)
assert.equal(raw.allocations.length, sessions * raw.cases.length * 2)

const pairs = new Map()
const caseKey = ({ rows, columns, keyed }) => `${rows}/${columns}/${keyed}`
for (const sample of raw.samples) {
  const key = `${caseKey(sample)}/${sample.session}/${sample.pair}`
  const pair = pairs.get(key) ?? {}
  assert(!pair[sample.variant], `Duplicate observation for ${key}/${sample.variant}`)
  pair[sample.variant] = sample.operations
  pairs.set(key, pair)
}

function percentile(values, fraction) {
  return [...values].sort((a, b) => a - b)[Math.ceil(values.length * fraction) - 1]
}

let randomState = 37191
function sampleIndex(length) {
  randomState = (Math.imul(randomState, 1664525) + 1013904223) >>> 0
  return Math.floor(randomState * length / 0x100000000)
}

const bootstrapDraws = 2000
function compare(observations, fraction, phase) {
  const values = observations.flat()
  const quantile = (items, side) => percentile(items.map(pair => pair[side]), fraction)
  const a = quantile(values, 0)
  const b = quantile(values, 1)
  const sessionDeltas = observations.map(items => quantile(items, 1) - quantile(items, 0))
  const delta = b - a
  const allowance = Math.max(.05 * Math.min(a, b), phase === 'usableProxy' ? 1000 / 60 : .5)
  const ranks = [0, 1].map(side => values.map((pair, index) => ({ index, value: pair[side] })).sort((left, right) => left.value - right.value))
  const weights = new Uint16Array(values.length)
  const rank = Math.ceil(values.length * fraction)
  const resampledQuantile = order => {
    let cumulative = 0
    for (const point of order) {
      cumulative += weights[point.index]
      if (cumulative >= rank) return point.value
    }
    throw new Error('Bootstrap sample is incomplete')
  }
  const diffs = Array.from({ length: bootstrapDraws }, () => {
    // Keep session weights and preserve pairing when sampling both sides.
    weights.fill(0)
    let offset = 0
    for (const items of observations) {
      for (let index = 0; index < items.length; index++) weights[offset + sampleIndex(items.length)]++
      offset += items.length
    }
    return resampledQuantile(ranks[1]) - resampledQuantile(ranks[0])
  })
  const interval = [percentile(diffs, .025), percentile(diffs, .975)]
  const noisy = Math.abs(delta) >= allowance || interval[0] <= -allowance || interval[1] >= allowance
  const unstable = sessionDeltas.some(value => value <= -allowance) && sessionDeltas.some(value => value >= allowance)
  return { a, b, delta, interval, allowance, sessionDeltas, medianPairedDifference: percentile(values.map(([left, right]) => right - left), .5), inconclusive: noisy || unstable }
}

const comparisons = []
const counterDifferences = []
for (const workload of raw.cases) {
  const following = Array.from({ length: sessions }, (_, session) => Array.from({ length: raw.pairsPerSession }, (_, pair) => {
    const row = pairs.get(`${caseKey(workload)}/${session}/${pair}`)
    assert(row?.a && row.b, 'Missing A/A observation')
    return { ...row, session, pair }
  }))
  for (const operation of Object.keys(following[0][0].a)) {
    for (const { a, b, session, pair } of following.flat()) {
      if (a[operation].rendererCalls !== b[operation].rendererCalls || a[operation].mountedCells !== b[operation].mountedCells) {
        const counts = row => ({ rendererCalls: row[operation].rendererCalls, mountedCells: row[operation].mountedCells })
        counterDifferences.push({ ...workload, operation, session, pair, a: counts(a), b: counts(b) })
      }
    }
    for (const phase of ['js', 'rendered', 'usableProxy']) {
      const observations = following.map(items => items.map(({ a, b }) => [a[operation][phase], b[operation][phase]]))
      assert(observations.flat(2).every(value => Number.isFinite(value) && value >= 0), 'Missing or invalid timing')
      for (const fraction of [.5, .95]) {
        comparisons.push({ ...workload, operation, phase, quantile: fraction, ...compare(observations, fraction, phase) })
      }
    }
  }
}
const inconclusive = comparisons.filter(item => item.inconclusive).length
const result = {
  baselineSha: raw.baselineSha, seed: raw.seed, artifacts: raw.artifacts, sessions, pairsPerSession: raw.pairsPerSession,
  method: `Nearest-rank p50/p95, B minus A. ${bootstrapDraws} stratified paired percentile bootstrap draws, central 95% interval. A/A noise must stay strictly within the allowance in both directions.`,
  inconclusive, total: comparisons.length, counterDifferences, comparisons
}
writeFileSync(output, JSON.stringify(result, null, 2) + '\n')
console.log(`A/A calibration: ${inconclusive}/${comparisons.length} inconclusive timing comparisons, ${counterDifferences.length} counter differences`)
if (inconclusive || counterDifferences.length) process.exitCode = 1
