import type { GridRowKey } from '../../model/GridState.js'
import type { GridEditingOptions } from './types.js'
import type { RetainedDependencies } from './validation.js'

type VersionRule = GridEditingOptions['rowVersion']
type ObservedRow = {
  version: GridRowKey | undefined
  versionRule: VersionRule
  cells: Map<string, RetainedDependencies>
  validation?: RetainedDependencies
}

const entryLimit = 65_536
const characterLimit = 262_144

/** Store declared dependencies for current dirty rows. Borrowed rows stay with the model. */
export function createRemoteDependencies() {
  const rows = new Map<GridRowKey, ObservedRow>()
  let entries = 0
  let characters = 0

  function replace(previous: RetainedDependencies | undefined, next?: RetainedDependencies) {
    entries -= previous?.entries ?? 0
    characters -= previous?.characters ?? 0
    if (next && entries + next.entries <= entryLimit && characters + next.characters <= characterLimit) {
      entries += next.entries
      characters += next.characters
      return next
    }
    return undefined
  }

  return {
    get: (key: GridRowKey) => rows.get(key),
    setRow(key: GridRowKey, versionRule: VersionRule, version: GridRowKey | undefined, validation?: RetainedDependencies) {
      let row = rows.get(key)
      if (!row) rows.set(key, row = { version, versionRule, cells: new Map() })
      row.version = version
      row.versionRule = versionRule
      row.validation = replace(row.validation, validation)
    },
    setCell(key: GridRowKey, column: string, validation?: RetainedDependencies) {
      const row = rows.get(key)
      if (!row) return
      const next = replace(row.cells.get(column), validation)
      if (next) row.cells.set(column, next)
      else row.cells.delete(column)
    },
    delete(key: GridRowKey, column: string, lastCell: boolean) {
      const row = rows.get(key)
      if (!row) return
      replace(row.cells.get(column))
      row.cells.delete(column)
      if (lastCell) {
        replace(row.validation)
        rows.delete(key)
      }
    },
    clear() {
      rows.clear()
      entries = characters = 0
    }
  }
}
