import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { gunzipSync } from 'node:zlib'

const [file, output] = process.argv.slice(2)
assert(file && output, 'Usage: node summarize-editing-r2-mount.mjs <raw JSON or JSON.gz> <output JSON>')
const bytes = readFileSync(file)
const raw = JSON.parse(file.endsWith('.gz') ? gunzipSync(bytes) : bytes)
assert.deepEqual(raw.errors, [])
const percentile = (items, fraction) => [...items].sort((a, b) => a - b)[Math.ceil(items.length * fraction) - 1]
const cases = []
let random = 73717
const index = size => Math.floor((random = (Math.imul(random, 1664525) + 1013904223) >>> 0) / 2 ** 32 * size)

for (const workload of ['warm', 'cold']) {
  const groups = new Map()
  for (const sample of raw.samples.filter(row => row.workload === workload)) {
    const key = sample.session + '/' + sample.pair
    const group = groups.get(key) ?? { session: sample.session }
    assert(!group[sample.label], 'Duplicate pair label')
    group[sample.label] = sample
    groups.set(key, group)
  }
  const diagnostic = raw.mode === 'diagnose'
  const protocol = raw.protocol
  assert.equal(groups.size, protocol.sessions * (diagnostic ? protocol.blocks : protocol.pairs))
  const reference = diagnostic ? 'baseline' : 'a'
  const comparisons = diagnostic ? Object.keys(raw.artifacts).filter(key => key !== 'baseline' && key !== 'core-clock') : ['b', 'c']
  for (const label of comparisons) {
    const sessions = Array.from({ length: protocol.sessions }, (_, session) => [...groups.values()]
      .filter(group => group.session === session).map(group => [group[reference], group[label]]))
    assert(sessions.flat().every(([a, b]) => a && b), 'Incomplete pairs')
    const parity = sessions.flat().every(([a, b]) => a.renderers === b.renderers && a.mounted === b.mounted)
    for (const phase of ['js', 'rendered', 'usable', ...(workload === 'cold' ? ['moduleReady'] : [])]) for (const q of [.5, .95]) {
      const observations = sessions.map(items => items.map(([a, b]) => [a[phase], b[phase]]))
      const calculate = pairs => [0, 1].map(side => percentile(pairs.map(item => item[side]), q))
      const [a, b] = calculate(observations.flat())
      const deltas = observations.map(pairs => {
        const [left, right] = calculate(pairs)
        return right - left
      })
      const difference = b - a
      const control = label === 'b'
      const allowance = Math.max(phase === 'usable' ? 1000 / 60 : .5, .05 * (control ? Math.min(a, b) : a))
      const draws = diagnostic ? [] : Array.from({ length: 2000 }, () => {
        const sample = []
        for (const _session of observations) {
          const group = observations[index(observations.length)]
          for (let n = 0; n < group.length;) {
            const start = index(group.length)
            for (let offset = 0; offset < 5 && n < group.length; offset++, n++) sample.push(group[(start + offset) % group.length])
          }
        }
        const [left, right] = calculate(sample)
        return right - left
      })
      const interval = diagnostic ? null : [.025, .975].map(fraction => percentile(draws, fraction))
      const budgeted = !diagnostic && phase !== 'moduleReady'
      const material = !control && budgeted && parity && deltas.every(value => value > allowance) && interval[0] > allowance
      const qualifies = budgeted && parity && interval[1] <= allowance && (control
        ? interval[0] >= -allowance && deltas.every(value => Math.abs(value) <= allowance)
        : deltas.every(value => value <= allowance))
      cases.push({ workload, comparison: diagnostic ? label : control ? 'A/A' : 'A/B', phase, q, a, b, difference,
        deltas, interval, allowance: budgeted ? allowance : null, rendererAndMountedParity: parity,
        primary: phase === 'rendered' && q === (workload === 'warm' ? .95 : .5),
        outcome: !budgeted ? 'diagnostic' : !parity || material ? 'FAIL' : qualifies ? 'PASS' : 'INCONCLUSIVE' })
    }
  }
}
const traced = raw.traced.map(sample => {
  const totals = {}
  if (sample.trace) {
    const events = JSON.parse(gunzipSync(readFileSync(join(dirname(file), sample.trace))))
    for (const event of events.traceEvents) if (event.ph === 'X' && event.dur !== undefined &&
        /Compile|EvaluateScript|FunctionCall|Layout|RecalcStyle|UpdateLayoutTree|Paint|GC/.test(event.name)) {
      const total = totals[event.name] ??= { count: 0, ms: 0 }
      total.count++
      total.ms += event.dur / 1000
    }
  }
  const changes = {}
  for (const field of ['LayoutCount', 'LayoutDuration', 'RecalcStyleCount', 'RecalcStyleDuration', 'JSHeapUsedSize', 'Nodes', 'TaskDuration']) {
    const before = sample.before?.find(item => item.name === field)
    const after = sample.after?.find(item => item.name === field)
    if (before && after) changes[field] = after.value - before.value
  }
  return { label: sample.label, workload: sample.workload, moduleReady: sample.moduleReady, launch: sample.launch,
    rendered: sample.rendered, usable: sample.usable, phases: sample.phases, resource: sample.resource,
    rendererCount: sample.renderers, mounted: sample.mounted, changes, totals }
})
writeFileSync(output, JSON.stringify({ mode: raw.mode, artifacts: raw.artifacts, protocol: raw.protocol, cases, traced }, null, 2) + '\n')
console.log(JSON.stringify(cases.filter(row => row.primary)))
