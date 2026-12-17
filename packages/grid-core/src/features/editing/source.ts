import type { GridEngineRuntime } from '../../core/GridEngine.js'
import type { GridRowKey } from '../../model/GridState.js'

/** @internal Editing shares the validated source index without extending engine contracts. */
export const editingSourceRow = Symbol('editing source row')
export const editingExternalApply = Symbol('external query applying rows')
export type EditingSource = {
  [editingSourceRow]: (key: GridRowKey) => unknown
  [editingExternalApply]: () => boolean
}

export function readGridEditingRow(engine: GridEngineRuntime, key: GridRowKey): unknown {
  return (engine as GridEngineRuntime & Partial<EditingSource>)[editingSourceRow]?.(key)
}

export function isGridEditingExternalApply(engine: GridEngineRuntime): boolean {
  return (engine as GridEngineRuntime & Partial<EditingSource>)[editingExternalApply]?.() ?? false
}
