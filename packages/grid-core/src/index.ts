export { createGridEngine } from './core/createGridEngine.js'
export type { GridEngine, GridEngineRuntime } from './core/GridEngine.js'
export type * from './features/editing/types.js'
/** @internal Shared by the Core controller and the Web editing host. */
export { createEditingController, sameEditAddress } from './features/editing/controller.js'
/** @internal Preserve validator slots through Web editing scope changes. */
export { createGridValidationPool, type GridValidationPool } from './features/editing/validationPool.js'
/** @internal Reuse Core's validated keyed source without registering another index. */
export { isGridEditingExternalApply, readGridEditingRow } from './features/editing/source.js'
/** @internal Keep selected option identity consistent with the controller. */
export { isEditScalar } from './features/editing/validation.js'
export type { EditingColumn, EditingController } from './features/editing/controller.js'
export type { GridQuery, GridQueryFilter, GridQueryReason, GridQueryChangeDetail, GridQuerySnapshot, GridExternalTotal, GridExternalState } from './model/GridQuery.js'
export type { GridConfig, GridQuickSearchConfig, GridPaginationConfig, ResolvedGridConfig, SelectionMode } from './model/GridConfig.js'
export type {
  FilterOperator,
  GridFilter,
  GridPaginationState,
  GridSelection,
  GridRowKey,
  SelectedRowSnapshot,
  SelectionChangeDetail,
  SelectionIntent,
  SortDirection
} from './model/GridState.js'
