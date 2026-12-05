import React, { StrictMode, startTransition, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { createApp, nextTick, shallowRef, watch } from 'vue'
import { Component, Input } from '@angular/core'
import { bootstrapApplication } from '@angular/platform-browser'

async function mount(framework, root, synchronize) {
  if (framework === 'react') {
    function Probe({ data, descriptor, scope }) {
      useEffect(() => synchronize(data, descriptor, scope), [data, descriptor, scope])
      return null
    }
    const app = createRoot(root)
    const render = input => app.render(React.createElement(StrictMode, null, React.createElement(Probe, input)))
    return {
      update(input) { flushSync(() => render(input)) },
      batch(skip, input) { startTransition(() => render(skip)); flushSync(() => render(input)) },
      dispose() { flushSync(() => app.unmount()) }
    }
  }
  if (framework === 'vue') {
    const data = shallowRef()
    const descriptor = shallowRef()
    const scope = shallowRef()
    const app = createApp({
      setup() {
        watch([data, descriptor, scope], ([rows, marker, key]) => synchronize(rows, marker, key))
        return () => null
      }
    })
    app.mount(root)
    const set = snapshot => {
      descriptor.value = snapshot.descriptor
      scope.value = snapshot.scope
      data.value = snapshot.data
    }
    return {
      async update(snapshot) { set(snapshot); await nextTick() },
      async batch(skip, snapshot) { set(skip); set(snapshot); await nextTick() },
      dispose() { app.unmount() }
    }
  }
  class Probe {
    ngOnChanges() { synchronize(this.data, this.descriptor, this.scope) }
  }
  for (const key of ['data', 'descriptor', 'scope']) Input()(Probe.prototype, key)
  Component({ selector: 'editing-pairing-probe', template: '' })(Probe)
  const app = await bootstrapApplication(Probe)
  const ref = app.components[0]
  function set(input, keys) {
    for (const key of keys) ref.setInput(key, input[key])
  }
  return {
    update(input) { set(input, ['descriptor', 'data', 'scope']); ref.changeDetectorRef.detectChanges() },
    batch(skip, input) {
      set(skip, ['scope', 'data', 'descriptor'])
      set(input, ['descriptor', 'scope', 'data'])
      ref.changeDetectorRef.detectChanges()
    },
    dispose() { app.destroy() }
  }
}

export async function proveEditingPairing(framework) {
  const trace = []
  const used = new WeakSet()
  // A minimal recorder stands in for the future Web publication boundary.
  // It can tell whether the adapter presented the wrong row array or scope.
  let scope
  let liveToken
  const slots = new Map()
  const rows = label => {
    const data = Object.freeze([Object.freeze({ id: 1, label })])
    slots.set(data, label)
    return data
  }
  const input = (scope, data, descriptor) => ({ scope, data, descriptor })
  const mark = (data, token) => Object.freeze({ data, token })
  const root = document.createElement(framework === 'angular' ? 'editing-pairing-probe' : 'div')
  document.body.append(root)
  const adapter = await mount(framework, root, (data, descriptor, nextScope) => {
    if (nextScope !== scope) {
      scope = nextScope
      liveToken = undefined
    }
    if (descriptor?.data !== data) trace.push([scope, slots.get(data), 'ordinary'])
    else if (used.has(descriptor)) trace.push([scope, slots.get(data), 'duplicate'])
    else {
      used.add(descriptor)
      trace.push([scope, slots.get(data), descriptor.token === liveToken ? 'tagged' : 'stale'])
    }
  })
  try {
    const initial = rows('initial')
    await adapter.update(input('a', initial))
    trace.length = 0
    const oldToken = liveToken = Object.freeze({ attemptId: 'a-1' })
    const interrupted = rows('interrupted')
    const adopted = rows('adopted')
    const marker = mark(adopted, oldToken)
    await adapter.batch(input('a', interrupted, mark(interrupted, oldToken)), input('a', adopted, marker))
    await adapter.update(input('a', adopted, mark(adopted, oldToken)))
    const independent = rows('independent')
    await adapter.update(input('a', independent, marker))
    const tenantB = rows('tenant-b')
    await adapter.update(input('b', tenantB, mark(tenantB, oldToken)))
    const tenantA = rows('returned-a')
    await adapter.update(input('a', tenantA, mark(tenantA, oldToken)))
    await new Promise(resolve => setTimeout(resolve, 0))
    const expected = [
      ['a', 'adopted', 'tagged'], ['a', 'adopted', 'tagged'], ['a', 'independent', 'ordinary'],
      ['b', 'tenant-b', 'stale'], ['a', 'returned-a', 'stale']
    ]
    return { passed: JSON.stringify(trace) === JSON.stringify(expected), trace, expected }
  } finally {
    adapter.dispose()
    root.remove()
  }
}
