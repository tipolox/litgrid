import type { GridEditingApi, GridEditingCapability } from '@tipolox/litgrid-core'

export function getGridEditing(handle: unknown): GridEditingApi | null {
  if (!handle || typeof handle !== 'object') return null
  const capability = handle as Partial<GridEditingCapability>
  return typeof capability.getEditing === 'function' ? capability.getEditing() : null
}
