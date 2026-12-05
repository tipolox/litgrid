import '@tipolox/litgrid-web'
import {
  defineComponent,
  h,
  onBeforeUnmount,
  onMounted,
  onUpdated,
  ref,
  watch,
  type PropType
} from 'vue'
import type {
  BestFitColumnWidth,
  ColumnReorderDetail,
  ColumnStateChangeDetail,
  ColumnVisibilityChangeDetail,
  DataGridElement,
  GridColumn,
  GridColumnState,
  GridConfig,
  GridFilter,
  GridPaginationState,
  GridSelection,
  GridRowKey,
  GridEditPublication,
  GridEditingApi,
  GridEditingEvent,
  GridEditingOptions,
  GridRefreshOptions,
  GridRefreshRange,
  SelectionChangeDetail,
  GridExternalState,
  GridQueryChangeDetail,
  GridQuerySnapshot,
  SortDirection,
  GridTheme,
  SelectionIntent
} from '@tipolox/litgrid-web'
import { syncGridInputs } from './gridBindings.js'
import { readDeclarativeColumns } from './declarativeColumns.js'

export type DataGridProps = {
  editing?: GridEditingOptions
  editingPublication?: GridEditPublication
  externalState?: GridExternalState
  data: unknown[]
  columns?: GridColumn[]
  config?: GridConfig
  theme?: GridTheme
  ariaLabel?: string
  ariaDescription?: string
  screenReaderAnnouncements?: boolean
  height?: number
  rowHeight?: number
  overscan?: number
  columnOverscan?: number
  bestFitSampleSize?: number
  quickSearchDebounceThreshold?: number
  quickSearchDebounceMs?: number
  columnStateStorageKey?: string
}

export type DataGridInstance = {
  setExternalState(state: GridExternalState): boolean
  getQuery(): GridQuerySnapshot
  refreshQuery(): void
  sortBy(key: string, direction: SortDirection): void
  clearSort(): void
  readonly gridElement: DataGridElement | null
  getRowHeight(rowIndex: number): number
  getColumnWidth(column: GridColumn): number
  setRowHeight(rowIndex: number, height: number): void
  resetRowHeight(rowIndex: number): void
  resetAllRowHeights(): void
  setColumnWidth(columnKey: string, width: number): void
  resetColumnWidth(columnKey: string): void
  resetAllColumnWidths(): void
  moveColumn(columnKey: string, targetIndex: number): void
  getColumnOrder(): string[]
  setColumnOrder(columnKeys: string[]): void
  resetColumnOrder(): void
  setColumnVisible(columnKey: string, visible: boolean): void
  isColumnVisible(columnKey: string): boolean
  getVisibleColumnKeys(): string[]
  resetColumnVisibility(): void
  getColumnState(): GridColumnState
  setColumnState(state: GridColumnState): void
  resetColumnState(): void
  bestFitColumn(columnKey: string): number | null
  bestFitAllColumns(): BestFitColumnWidth[]
  copySelectedCells(): Promise<boolean>
  copySelectedRows(): Promise<boolean>
  setQuickSearch(query: string): void
  clearQuickSearch(): void
  getQuickSearch(): string
  setFilter(filter: GridFilter): void
  clearFilter(columnKey?: string): void
  getFilters(): GridFilter[]
  setPage(pageIndex: number): void
  setPageSize(pageSize: number): void
  getPagination(): GridPaginationState
  getTotalRowCount(): number
  selectRow(rowIndex: number, intent?: SelectionIntent): void
  selectAllRows(): void
  clearSelection(): void
  getSelection(): GridSelection
  getSelectionSnapshot(): SelectionChangeDetail
  selectRowByKey(key: GridRowKey, intent?: SelectionIntent): boolean
  isRowSelected(rowIndex: number): boolean
  isCellSelected(rowIndex: number, columnKey: string): boolean
}

/** Capabilities guaranteed by a mounted LitGrid instance. */
export type DataGridRuntimeInstance = DataGridInstance & {
  getEditing?: () => GridEditingApi | null
  refreshData(): boolean
  refreshRow(key: GridRowKey, options?: GridRefreshOptions): boolean
  refreshRows(keys: readonly GridRowKey[], options?: GridRefreshOptions): number
  refreshRange(range: GridRefreshRange, options?: GridRefreshOptions): number
}

const GRID_UNAVAILABLE_MESSAGE = 'LitGrid is not available before the Vue component is mounted.'

export const DataGrid = defineComponent({
  name: 'LitGridDataGrid',
  props: {
    editing: { type: Object as PropType<GridEditingOptions>, default: undefined },
    editingPublication: { type: Object as PropType<GridEditPublication>, default: undefined },
    externalState: { type: Object as PropType<GridExternalState>, default: undefined },
    data: { type: Array as PropType<unknown[]>, required: true },
    columns: { type: Array as PropType<GridColumn[]>, default: undefined },
    config: { type: Object as PropType<GridConfig>, default: () => ({}) },
    theme: { type: String as PropType<GridTheme>, default: 'light' },
    ariaLabel: { type: String, default: 'Data grid' },
    ariaDescription: { type: String, default: '' },
    screenReaderAnnouncements: { type: Boolean, default: true },
    height: { type: Number, default: 320 },
    rowHeight: { type: Number, default: 36 },
    overscan: { type: Number, default: 4 },
    columnOverscan: { type: Number, default: 2 },
    bestFitSampleSize: { type: Number, default: 10 },
    quickSearchDebounceThreshold: { type: Number, default: 10_000 },
    quickSearchDebounceMs: { type: Number, default: 150 },
    columnStateStorageKey: { type: String, default: undefined }
  },
  emits: {
    'editing-change': (_detail: GridEditingEvent) => true,
    'query-change': (_detail: GridQueryChangeDetail) => true,
    'selection-change': (_detail: SelectionChangeDetail) => true,
    'column-state-change': (_detail: ColumnStateChangeDetail) => true,
    'column-reorder': (_detail: ColumnReorderDetail) => true,
    'column-visibility-change': (_detail: ColumnVisibilityChangeDetail) => true
  },
  setup(props, { emit, expose, slots }) {
    const gridRef = ref<DataGridElement | null>(null)
    let declarations: GridColumn[] | undefined
    let declarationError: unknown
    let pendingSlotSync = false
    let previousDeclarationKeys: string[] | undefined
    let ownsInference = false

    const requireGridElement = (): DataGridElement => {
      if (!gridRef.value) throw new Error(GRID_UNAVAILABLE_MESSAGE)
      return gridRef.value
    }

    const syncInputs = () => {
      const grid = gridRef.value
      if (!grid) return
      if (declarationError) throw declarationError

      if (declarations) {
        if (!grid.updateColumnSchema || !('inferColumns' in grid)) {
          throw new Error('Declarative columns require the LitGrid public column schema and inference APIs.')
        }
        const keys = declarations.map(column => column.key)
        const applyOrder = previousDeclarationKeys !== undefined &&
          (keys.length !== previousDeclarationKeys.length || keys.some((key, index) => key !== previousDeclarationKeys![index]))
        syncGridInputs(grid, { ...props, columns: declarations }, applyOrder)
        if (!ownsInference) { grid.inferColumns = false; ownsInference = true }
        previousDeclarationKeys = keys
      } else {
        syncGridInputs(grid, props)
        if (ownsInference) { grid.inferColumns = true; ownsInference = false }
        previousDeclarationKeys = undefined
      }
      pendingSlotSync = false
    }

    // One job per Vue update, even when several props change together.
    watch([
      () => props.data, () => props.externalState, () => props.editing, () => props.editingPublication,
      () => props.columns, () => props.config, () => props.theme,
      () => props.ariaLabel, () => props.ariaDescription, () => props.screenReaderAnnouncements,
      () => props.height, () => props.rowHeight, () => props.overscan, () => props.columnOverscan,
      () => props.bestFitSampleSize, () => props.quickSearchDebounceThreshold,
      () => props.quickSearchDebounceMs, () => props.columnStateStorageKey
    ], () => {
      // Slot dependencies are read during render; synchronize their final snapshot after render.
      if ((props.columns !== undefined || !slots.default) && !ownsInference && !pendingSlotSync) syncInputs()
    })

    onUpdated(() => {
      if ((props.columns === undefined && slots.default) || ownsInference || pendingSlotSync) syncInputs()
    })

    const handleColumnStateChange = (event: Event) => {
      emit('column-state-change', (event as CustomEvent<ColumnStateChangeDetail>).detail)
    }
    const handleSelectionChange = (event: Event) => {
      if (event.target === gridRef.value) emit('selection-change', (event as CustomEvent<SelectionChangeDetail>).detail)
    }
    const handleEditingChange = (event: Event) => {
      if (event.target === gridRef.value) emit('editing-change', (event as CustomEvent<GridEditingEvent>).detail)
    }
    const handleQueryChange = (event: Event) => {
      if (event.target === gridRef.value) emit('query-change', (event as CustomEvent<GridQueryChangeDetail>).detail)
    }
    const handleColumnReorder = (event: Event) => {
      emit('column-reorder', (event as CustomEvent<ColumnReorderDetail>).detail)
    }
    const handleColumnVisibilityChange = (event: Event) => {
      emit('column-visibility-change', (event as CustomEvent<ColumnVisibilityChangeDetail>).detail)
    }

    onMounted(() => {
      const grid = requireGridElement()
      grid.addEventListener('selection-change', handleSelectionChange)
      grid.addEventListener('grid-editing-change', handleEditingChange)
      grid.addEventListener('query-change', handleQueryChange)
      grid.addEventListener('column-state-change', handleColumnStateChange)
      grid.addEventListener('column-reorder', handleColumnReorder)
      grid.addEventListener('column-visibility-change', handleColumnVisibilityChange)
      // Initial mode/scope changes emit synchronously from input synchronization.
      syncInputs()
    })

    onBeforeUnmount(() => {
      const grid = gridRef.value
      if (!grid) return
      grid.removeEventListener('selection-change', handleSelectionChange)
      grid.removeEventListener('grid-editing-change', handleEditingChange)
      grid.removeEventListener('query-change', handleQueryChange)
      grid.removeEventListener('column-state-change', handleColumnStateChange)
      grid.removeEventListener('column-reorder', handleColumnReorder)
      grid.removeEventListener('column-visibility-change', handleColumnVisibilityChange)
    })

    expose({
      getEditing: () => gridRef.value?.getEditing?.() ?? null,
      setExternalState: (state: GridExternalState) => requireGridElement().setExternalState!(state),
      getQuery: () => requireGridElement().getQuery!(),
      refreshQuery: () => requireGridElement().refreshQuery!(),
      refreshData: () => requireGridElement().refreshData!(),
      refreshRow: (key: GridRowKey, options?: GridRefreshOptions) => requireGridElement().refreshRow!(key, options),
      refreshRows: (keys: readonly GridRowKey[], options?: GridRefreshOptions) => requireGridElement().refreshRows!(keys, options),
      refreshRange: (range: GridRefreshRange, options?: GridRefreshOptions) => requireGridElement().refreshRange!(range, options),
      sortBy: (key: string, direction: SortDirection) => requireGridElement().sortBy!(key, direction),
      clearSort: () => requireGridElement().clearSort!(),
      get gridElement() { return gridRef.value },
      getRowHeight: (rowIndex: number) => requireGridElement().getRowHeight(rowIndex),
      getColumnWidth: (column: GridColumn) => requireGridElement().getColumnWidth(column),
      setRowHeight: (rowIndex: number, height: number) => requireGridElement().setRowHeight(rowIndex, height),
      resetRowHeight: (rowIndex: number) => requireGridElement().resetRowHeight(rowIndex),
      resetAllRowHeights: () => requireGridElement().resetAllRowHeights(),
      setColumnWidth: (columnKey: string, width: number) => requireGridElement().setColumnWidth(columnKey, width),
      resetColumnWidth: (columnKey: string) => requireGridElement().resetColumnWidth(columnKey),
      resetAllColumnWidths: () => requireGridElement().resetAllColumnWidths(),
      moveColumn: (columnKey: string, targetIndex: number) => requireGridElement().moveColumn(columnKey, targetIndex),
      getColumnOrder: () => requireGridElement().getColumnOrder(),
      setColumnOrder: (columnKeys: string[]) => requireGridElement().setColumnOrder(columnKeys),
      resetColumnOrder: () => requireGridElement().resetColumnOrder(),
      setColumnVisible: (columnKey: string, visible: boolean) => requireGridElement().setColumnVisible(columnKey, visible),
      isColumnVisible: (columnKey: string) => requireGridElement().isColumnVisible(columnKey),
      getVisibleColumnKeys: () => requireGridElement().getVisibleColumnKeys(),
      resetColumnVisibility: () => requireGridElement().resetColumnVisibility(),
      getColumnState: () => requireGridElement().getColumnState(),
      setColumnState: (state: GridColumnState) => requireGridElement().setColumnState(state),
      resetColumnState: () => requireGridElement().resetColumnState(),
      bestFitColumn: (columnKey: string) => requireGridElement().bestFitColumn(columnKey),
      bestFitAllColumns: () => requireGridElement().bestFitAllColumns(),
      copySelectedCells: () => requireGridElement().copySelectedCells(),
      copySelectedRows: () => requireGridElement().copySelectedRows(),
      setQuickSearch: (query: string) => requireGridElement().setQuickSearch(query),
      clearQuickSearch: () => requireGridElement().clearQuickSearch(),
      getQuickSearch: () => requireGridElement().getQuickSearch(),
      setFilter: (filter: GridFilter) => requireGridElement().setFilter(filter),
      clearFilter: (columnKey?: string) => requireGridElement().clearFilter(columnKey),
      getFilters: () => requireGridElement().getFilters(),
      setPage: (pageIndex: number) => requireGridElement().setPage(pageIndex),
      setPageSize: (pageSize: number) => requireGridElement().setPageSize(pageSize),
      getPagination: () => requireGridElement().getPagination(),
      getTotalRowCount: () => requireGridElement().getTotalRowCount(),
      selectRow: (rowIndex: number, intent?: SelectionIntent) => requireGridElement().selectRow(rowIndex, intent),
      selectAllRows: () => requireGridElement().selectAllRows(),
      clearSelection: () => requireGridElement().clearSelection(),
      getSelection: () => requireGridElement().getSelection(),
      getSelectionSnapshot: () => requireGridElement().getSelectionSnapshot(),
      selectRowByKey: (key: GridRowKey, intent?: SelectionIntent) => requireGridElement().selectRowByKey(key, intent),
      isRowSelected: (rowIndex: number) => requireGridElement().isRowSelected(rowIndex),
      isCellSelected: (rowIndex: number, columnKey: string) => requireGridElement().isCellSelected(rowIndex, columnKey)
    } satisfies DataGridRuntimeInstance)

    return () => {
      // Keep a failed initial slot attempt pending if its slot is later removed.
      if (props.columns === undefined && slots.default) pendingSlotSync = true
      declarationError = undefined
      try {
        declarations = props.columns === undefined && slots.default
          ? readDeclarativeColumns(slots.default()) : undefined
      } catch (error) {
        // Report through the synchronization hook. A render exception would
        // replace yc-grid with a comment and discard its state/listeners.
        declarationError = error
      }
      return h('yc-grid', { ref: gridRef })
    }
  }
})
