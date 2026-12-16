import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'

const [input, output] = process.argv.slice(2)
assert(input && output, 'Usage: node summarize-editing-diagnostic.mjs <raw JSON> <summary JSON>')
const raw = JSON.parse(readFileSync(input))
assert.deepEqual(raw.errors, [])
if (raw.control) assert.deepEqual(raw.artifacts.baseline, raw.artifacts.candidate)
const rows = new Map()
for (const item of raw.timing) {
  const key = [item.rows, item.columns, item.keyed, item.fixed, item.kind].join('/')
  const group = rows.get(key) ?? new Map()
  const ordinal = `${item.session}/${item.pair}`
  const pair = group.get(ordinal) ?? { session: item.session }
  assert(!pair[item.artifact], 'Duplicate pair in ' + key)
  pair[item.artifact] = item.operations
  group.set(ordinal, pair)
  rows.set(key, group)
}
let seed = 2701
const draw = count => Math.floor((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 0x100000000 * count)
const quantile = (values, q) => [...values].sort((a,b) => a-b)[Math.max(0, Math.ceil(q * values.length) - 1)]
function pairedInterval(sessions, phase, q, idle = false) {
  const pairs = sessions.flat()
  const a = quantile(pairs.map(pair => pair[0]), q)
  const b = quantile(pairs.map(pair => pair[1]), q)
  const deltas = sessions.map(group => quantile(group.map(pair => pair[1]), q) - quantile(group.map(pair => pair[0]), q))
  const allowance = idle
    ? phase === 'usable' ? 1000 / 60 : Math.max(a * .08, 1)
    : Math.max((raw.control ? Math.min(a, b) : a) * .05, phase === 'usable' ? 1000 / 60 : .5)
  const differences = Array.from({ length: 1000 }, () => {
    const resample = []
    // Sample browser processes first, then circular contiguous blocks inside
    // each selected process. Keep both observations of every pair together.
    for (const _ of sessions) {
      const group = sessions[draw(sessions.length)]
      const block = 5
      for (let index = 0; index < group.length;) {
        const start = draw(group.length)
        for (let offset = 0; offset < block && index < group.length; offset++, index++) {
          resample.push(group[(start + offset) % group.length])
        }
      }
    }
    return quantile(resample.map(pair => pair[1]), q) - quantile(resample.map(pair => pair[0]), q)
  })
  return { a, b, delta: b - a, allowance, interval: [quantile(differences, .025), quantile(differences, .975)], deltas }
}
const comparisons = []
const availableEditing = []
const differingRendererCounts = []
const editingStructural = []
for (const [key, pairs] of rows) {
  const [rowCount, columns, keyed, fixed, kind] = key.split('/')
  const workload = { rows: Number(rowCount), columns: Number(columns), keyed: keyed === 'true', fixed: fixed === 'true', kind }
  if (kind === 'editing') {
    const samples = [...pairs.values()].map(pair => pair.candidate)
    const ordinary = rows.get(key.replace(/editing$/, 'ordinary'))
    for (const operation of ['mount', 'data', 'config', 'selection', 'refresh', 'scroll']) {
      const comparisonsBySession = Array.from({ length: raw.protocol.sessions }, (_, session) =>
        [...pairs.entries()].filter(([, pair]) => pair.session === session).map(([index, pair]) =>
          [ordinary.get(index).candidate[operation], pair.candidate[operation]]))
      for (const phase of ['js', 'rendered', 'usable']) {
        const result = pairedInterval(comparisonsBySession.map(group => group.map(([a, b]) => [a[phase], b[phase]])), phase, .95, true)
        comparisons.push({ ...workload, kind: 'editable-idle', operation, phase, quantile: .95, ...result,
          outcome: result.interval[0] > result.allowance ? 'FAIL' : result.interval[1] < result.allowance ? 'PASS' : 'INCONCLUSIVE' })
      }
    }
    for (const operation of Object.keys(samples[0])) {
      const p95 = Object.fromEntries(['js', 'rendered', 'usable', 'appCallbackMs', 'validationCallbackMs'].map(phase =>
        [phase, quantile(samples.map(sample => sample[operation][phase]), .95)]))
      const outcomes = {}
      const gate = ['start', 'cancel', 'stage', 'resume'].includes(operation) ? { js: 4, rendered: 16.7, usable: 50 }
        : operation === 'validation' ? { js: 2 } : undefined
      if (gate) for (const [phase, budget] of Object.entries(gate)) {
        const read = sample => phase === 'js'
          ? Math.max(0, sample[operation].js - sample[operation].appCallbackMs - sample[operation].validationCallbackMs)
          : sample[operation][phase]
        const sessionP95 = Array.from({ length: raw.protocol.sessions }, (_, session) => quantile(
          [...pairs.values()].filter(pair => pair.session === session).map(pair => read(pair.candidate)), .95))
        outcomes[phase] = { budget, sessionP95, outcome: sessionP95.every(value => value <= budget) ? 'PASS'
          : sessionP95.every(value => value > budget) ? 'FAIL' : 'INCONCLUSIVE' }
      }
      availableEditing.push({ ...workload, operation, count: samples.length, p95, outcomes })
      if (['start', 'cancel', 'stage', 'resume', 'validation'].includes(operation)) editingStructural.push({
        ...workload, operation, maxRendererCalls: Math.max(...samples.map(sample => sample[operation].calls)),
        maxValidationCallbacks: Math.max(...samples.map(sample => sample[operation].validationCallbacks))
      })
    }
    continue
  }
  const observations = [...pairs.values()]
  assert(observations.every(pair => pair.baseline && pair.candidate), 'Incomplete A/B pairs for ' + key)
  const sessions = [...new Set(observations.map(pair => pair.session))]
  assert(sessions.length === raw.protocol.sessions)
  for (const operation of Object.keys(observations[0].baseline)) {
    const differing = observations.filter(pair => pair.baseline[operation].calls !== pair.candidate[operation].calls)
    if (differing.length) differingRendererCounts.push({ ...workload, operation, count: differing.length })
    for (const phase of ['js', 'rendered', 'usable']) for (const q of [.5, .95]) {
      const groups = sessions.map(session => observations.filter(pair => pair.session === session)
        .map(pair => [pair.baseline[operation][phase], pair.candidate[operation][phase]]))
      assert(groups.every(group => group.length === (kind === 'positive' ? 10 : 30)))
      const result = pairedInterval(groups, phase, q)
      const [lo, hi] = result.interval
      const budget = result.allowance
      const outcome = kind === 'positive' || !raw.control
        ? lo > budget ? 'FAIL' : hi < budget ? 'PASS' : 'INCONCLUSIVE'
        : lo <= -budget || hi >= budget || Math.abs(result.delta) >= budget ? 'INCONCLUSIVE' : 'PASS'
      comparisons.push({ ...workload, operation, phase, quantile: q, ...result, outcome })
    }
  }
}
const positive = comparisons.filter(item => item.kind === 'positive' && item.phase === 'js')
const positiveControlDetected = raw.control ? positive.length === 4 && positive.every(item => item.outcome === 'FAIL') : null
const ordinary = comparisons.filter(item => item.kind === 'ordinary')
const counts = Object.fromEntries(['PASS', 'FAIL', 'INCONCLUSIVE'].map(status => [status, ordinary.filter(item => item.outcome === status).length]))
const summary = {
  source: raw.source, artifacts: raw.artifacts, counts, positiveControlDetected, differingRendererCounts, editingStructural,
  method: '1000 session-cluster and circular five-pair-block bootstrap draws. Positive-control FAIL means the injected regression was detected.',
  comparisons, availableEditing
}
writeFileSync(output, JSON.stringify(summary, null, 2) + '\n')
console.log(JSON.stringify({ counts, positiveControlDetected, differingRendererGroups: differingRendererCounts.length }))
