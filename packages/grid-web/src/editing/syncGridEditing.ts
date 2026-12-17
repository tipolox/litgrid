import type { GridEditPublication, GridEditingOptions, GridExternalState } from '@tipolox/litgrid-core'
import type { DataGridElement } from '../types.js'

/** @internal Synchronize only the inputs from this framework's committed update. */
export function syncGridEditing(grid: DataGridElement, options: GridEditingOptions | undefined,
  marker: GridEditPublication | undefined, data: unknown[], external: boolean, state?: GridExternalState): boolean {
  if ((options || grid.editing) && grid.editing !== options) grid.editing = options
  if (!marker || (external ? marker.kind !== 'external' || marker.state !== state : marker.kind !== 'local' || marker.data !== data)) {
    return false
  }
  grid.getEditing?.()?.publish(marker)
  // A rejected paired marker may belong to a retired scope. Its data cannot
  // fall through to an ordinary adoption.
  return true
}
