import '@tipolox/litgrid-web'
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
  GridQuerySnapshot,
  GridQueryChangeDetail,
  SortDirection,
  GridTheme,
  SelectionIntent
} from '@tipolox/litgrid-web'
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef
} from 'react'
import { syncGridInputs } from './gridBindings.js'

export type DataGridProps = {
  editing?: GridEditingOptions
  editingPublication?: GridEditPublication
  onEditingChange?: (event: GridEditingEvent) => void
  externalState?: GridExternalState
  onQueryChange?: (detail: GridQueryChangeDetail) => void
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
  onColumnStateChange?: (detail: ColumnStateChangeDetail) => void
  onSelectionChange?: (detail: SelectionChangeDetail) => void
  onColumnReorder?: (detail: ColumnReorderDetail) => void
  onColumnVisibilityChange?: (detail: ColumnVisibilityChangeDetail) => void
}

export type DataGridRef = {
  setExternalState(state: GridExternalState): boolean
  getQuery(): GridQuerySnapshot
  refreshQuery(): void
  sortBy(columnKey: string, direction: SortDirection): void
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
export type DataGridRuntimeRef = DataGridRef & {
  getEditing?: () => GridEditingApi | null
  refreshData(): boolean
  refreshRow(key: GridRowKey, options?: GridRefreshOptions): boolean
  refreshRows(keys: readonly GridRowKey[], options?: GridRefreshOptions): number
  refreshRange(range: GridRefreshRange, options?: GridRefreshOptions): number
}

export type DataGridInstance = DataGridRef

const GRID_UNAVAILABLE_MESSAGE = 'LitGrid is not available before the React component is mounted.'

export const DataGrid = forwardRef<DataGridRef, DataGridProps>(function DataGrid(
  {
    data,
    editing,
    editingPublication,
    onEditingChange,
    externalState,
    onQueryChange,
    columns = [],
    config = {},
    theme = 'light',
    ariaLabel = 'Data grid',
    ariaDescription = '',
    screenReaderAnnouncements = true,
    height = 320,
    rowHeight = 36,
    overscan = 4,
    columnOverscan = 2,
    bestFitSampleSize = 10,
    quickSearchDebounceThreshold = 10000,
    quickSearchDebounceMs = 150,
    columnStateStorageKey,
    onColumnStateChange,
    onSelectionChange,
    onColumnReorder,
    onColumnVisibilityChange
  }: DataGridProps,
  forwardedRef
) {
  const gridRef = useRef<DataGridElement | null>(null)
  const synchronizedRender = useRef<object | null>(null)
  const renderToken = {}

  const requireGridElement = (): DataGridElement => {
    if (!gridRef.current) throw new Error(GRID_UNAVAILABLE_MESSAGE)
    return gridRef.current
  }

  useImperativeHandle<DataGridRef, DataGridRuntimeRef>(
    forwardedRef,
    () => ({
      getEditing: () => gridRef.current?.getEditing?.() ?? null,
      setExternalState: (state: GridExternalState) => requireGridElement().setExternalState!(state),
      getQuery: () => requireGridElement().getQuery!(),
      refreshQuery: () => requireGridElement().refreshQuery!(),
      refreshData: () => requireGridElement().refreshData!(),
      refreshRow: (key: GridRowKey, options?: GridRefreshOptions) => requireGridElement().refreshRow!(key, options),
      refreshRows: (keys: readonly GridRowKey[], options?: GridRefreshOptions) => requireGridElement().refreshRows!(keys, options),
      refreshRange: (range: GridRefreshRange, options?: GridRefreshOptions) => requireGridElement().refreshRange!(range, options),
      sortBy: (key: string, direction: SortDirection) => requireGridElement().sortBy!(key, direction),
      clearSort: () => requireGridElement().clearSort!(),
      get gridElement() {
        return gridRef.current
      },
      getRowHeight: (rowIndex: number) => requireGridElement().getRowHeight(rowIndex),
      getColumnWidth: (column: GridColumn) => requireGridElement().getColumnWidth(column),
      setRowHeight: (rowIndex: number, heightVal: number) => requireGridElement().setRowHeight(rowIndex, heightVal),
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
      selectRowByKey: (key, intent) => requireGridElement().selectRowByKey(key, intent),
      isRowSelected(rowIndex: number) {
        return requireGridElement().isRowSelected(rowIndex)
      },
      isCellSelected(rowIndex: number, columnKey: string) {
        return requireGridElement().isCellSelected(rowIndex, columnKey)
      }
    }),
    []
  )

  // Subscribe before input synchronization, which can synchronously clear selection.
  const selectionCallback = useRef(onSelectionChange)
  const editingCallback = useRef(onEditingChange)
  useLayoutEffect(() => { editingCallback.current = onEditingChange }, [onEditingChange])
  useEffect(() => {
    const grid = gridRef.current
    if (!grid || !onEditingChange) return
    const handler = (event: Event) => {
      if (event.target === grid) editingCallback.current?.((event as CustomEvent<GridEditingEvent>).detail)
    }
    grid.addEventListener('grid-editing-change', handler)
    return () => grid.removeEventListener('grid-editing-change', handler)
  }, [!!onEditingChange])
  const queryCallback = useRef(onQueryChange)
  useLayoutEffect(() => { queryCallback.current = onQueryChange }, [onQueryChange])
  useEffect(() => {
    const element = gridRef.current
    if (!element) return
    const handler = (event: Event) => {
      if (event.target === element) queryCallback.current?.((event as CustomEvent<GridQueryChangeDetail>).detail)
    }
    element.addEventListener('query-change', handler)
    return () => element.removeEventListener('query-change', handler)
  }, [])
  useLayoutEffect(() => { selectionCallback.current = onSelectionChange }, [onSelectionChange])
  useEffect(() => {
    const element = gridRef.current
    if (!element) return
    const handleSelectionChange = (event: Event) => {
      if (event.target === element) selectionCallback.current?.((event as CustomEvent<SelectionChangeDetail>).detail)
    }
    element.addEventListener('selection-change', handleSelectionChange)
    return () => element.removeEventListener('selection-change', handleSelectionChange)
  }, [])

  useEffect(() => {
    const grid = gridRef.current
    if (!grid) return
    // StrictMode replays this effect with the same closure and DOM element.
    if (synchronizedRender.current === renderToken) return

    try {
      syncGridInputs(grid, {
        externalState,
        editing,
        editingPublication,
        data,
        columns,
        config,
        theme,
        ariaLabel,
        ariaDescription,
        screenReaderAnnouncements,
        height,
        rowHeight,
        overscan,
        columnOverscan,
        bestFitSampleSize,
        quickSearchDebounceThreshold,
        quickSearchDebounceMs,
        columnStateStorageKey
      })
      synchronizedRender.current = renderToken
    } catch (error) {
      // Throwing from an effect unmounts React's last valid grid. Alignment
      // validation failures leave it mounted and retry at the next input update.
      // Preserve existing behavior for unrelated errors and imperative APIs.
      if (!(error instanceof TypeError) || error.name !== 'GridColumnAlignmentError') throw error
      console.error(error)
    }
  }, [
    externalState,
    editing,
    editingPublication,
    data,
    columns,
    config,
    theme,
    ariaLabel,
    ariaDescription,
    screenReaderAnnouncements,
    height,
    rowHeight,
    overscan,
    columnOverscan,
    bestFitSampleSize,
    quickSearchDebounceThreshold,
    quickSearchDebounceMs,
    columnStateStorageKey
  ])

  useEffect(() => {
    const element = gridRef.current
    if (!element || !onColumnStateChange) return

    const handleColumnStateChange = (event: Event) => {
      onColumnStateChange((event as CustomEvent<ColumnStateChangeDetail>).detail)
    }

    element.addEventListener('column-state-change', handleColumnStateChange)
    return () => element.removeEventListener('column-state-change', handleColumnStateChange)
  }, [onColumnStateChange])

  useEffect(() => {
    const element = gridRef.current
    if (!element || !onColumnReorder) return

    const handleColumnReorder = (event: Event) => {
      onColumnReorder((event as CustomEvent<ColumnReorderDetail>).detail)
    }

    element.addEventListener('column-reorder', handleColumnReorder)
    return () => element.removeEventListener('column-reorder', handleColumnReorder)
  }, [onColumnReorder])

  useEffect(() => {
    const element = gridRef.current
    if (!element || !onColumnVisibilityChange) return

    const handleColumnVisibilityChange = (event: Event) => {
      onColumnVisibilityChange((event as CustomEvent<ColumnVisibilityChangeDetail>).detail)
    }

    element.addEventListener('column-visibility-change', handleColumnVisibilityChange)
    return () => element.removeEventListener('column-visibility-change', handleColumnVisibilityChange)
  }, [onColumnVisibilityChange])

  return <yc-grid ref={gridRef}></yc-grid>
})
