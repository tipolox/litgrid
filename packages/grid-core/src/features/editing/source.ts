import type { GridEngineRuntime } from '../../core/GridEngine.js'
import type { GridRowKey } from '../../model/GridState.js'

/** @internal Editing shares the validated source index without extending engine contracts. */
export const editingSourceRow = Symbol('editing source row')
export type EditingSource = { [editingSourceRow]: (key: GridRowKey) => unknown }

export function readGridEditingRow(engine: GridEngineRuntime, key: GridRowKey): unknown {
  return (engine as GridEngineRuntime & Partial<EditingSource>)[editingSourceRow]?.(key)
}
