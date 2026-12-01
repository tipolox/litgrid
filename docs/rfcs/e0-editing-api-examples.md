# E0 — Proposed editing API and examples

**Status** · All signatures and examples are proposed and require architect approval. The examples describe a future API; LitGrid v1.3.0 does not expose it. [Architecture RFC](e0-community-editing-architecture.md)

## TypeScript proposal

`GridRowKey` is the existing `string | number` type. The types below are new. State and value contracts live in Core; editor host contracts live in Web. The public column editing object combines both. Exports from Web and the JavaScript adapters use the same types.

```ts
export type GridEditAddress = Readonly<{ rowKey: GridRowKey; columnKey: string }>
export type GridEditMode = 'inline' | 'batch'
export type GridEditReason = 'api' | 'double-click' | 'keyboard'
export type GridEditTarget =
  | Readonly<{ kind: 'cell'; address: GridEditAddress }>
  | Readonly<{ kind: 'row'; rowKey: GridRowKey }>
  | Readonly<{ kind: 'batch' }>

export type GridEditIssue = Readonly<{
  target: GridEditTarget
  code: string
  message: string
  source: 'parse' | 'rule' | 'validator' | 'server'
}>
export type GridEditConflict = Readonly<{
  address: GridEditAddress
  reason: 'value-changed' | 'version-changed' | 'row-missing' | 'schema-changed'
    | 'ineligible' | 'server-conflict' | 'publication-mismatch'
  currentValue?: unknown
}>
export type GridCellChange = Readonly<{
  address: GridEditAddress
  originalValue: unknown
  proposedValue: unknown
  originalRowVersion?: string | number
  validation: 'unchecked' | 'pending' | 'valid' | 'invalid'
  issues: readonly GridEditIssue[]
  conflict?: GridEditConflict
}>

export type GridEditRowContext = Readonly<{
  rowKey: GridRowKey
  row: unknown
  getValue(columnKey: string): unknown
}>
export type GridEditCellContext = GridEditRowContext & Readonly<{
  address: GridEditAddress
  originalValue: unknown
  proposedValue: unknown
}>
export type GridEditMessage = Readonly<{ code: string; message: string; columnKey?: string }>
export type GridEditFeedback = void | readonly GridEditMessage[]
export type GridEditValidators<T> = Readonly<{
  sync?: readonly ((context: T) => GridEditFeedback)[]
  async?: readonly ((context: T, signal: AbortSignal) => Promise<GridEditFeedback>)[]
}>
export type GridEditParseResult =
  | { ok: true; value: unknown }
  | { ok: false; code: string; message: string }
export type GridEditRules = Readonly<{
  required?: boolean
  min?: number | string
  max?: number | string
  minLength?: number
  maxLength?: number
}>
export type GridEditValueOptions = Readonly<{
  editable: boolean | ((context: GridEditCellContext) => boolean)
  read?: (row: unknown) => unknown
  parse?: (input: unknown, context: GridEditCellContext) => GridEditParseResult
  snapshot?: (value: unknown) => unknown
  equals?: (left: unknown, right: unknown) => boolean
  revision?: string | number
  rules?: GridEditRules
  validators?: GridEditValidators<GridEditCellContext>
}>
export type GridSelectValue = string | number | boolean | null
export type GridBuiltInEditor =
  | { kind: 'text' }
  | { kind: 'number' | 'date' | 'checkbox'; nullable?: boolean }
  | { kind: 'select'; options: readonly Readonly<{ value: GridSelectValue; label: string }>[] }

// Web package. The factory runs once per mount, including each explicit resume.
export type GridEditorContext = GridEditCellContext & Readonly<{
  rawInput: unknown
  label: string
  busy: boolean
  validation: GridCellChange['validation']
  issues: readonly GridEditIssue[]
}>
export type GridEditorActions = Readonly<{
  setInput(input: unknown): void
  commit(): Promise<GridEditCommitResult>
  cancel(): void
  consumeKey(event: KeyboardEvent): void
  registerOwnedElement(element: HTMLElement): () => void
}>
export interface GridEditorInstance {
  update(context: GridEditorContext): void
  focus(): void
  dispose(): void
}
export type GridEditorFactory = (
  host: HTMLElement,
  context: GridEditorContext,
  actions: GridEditorActions,
  signal: AbortSignal,
) => GridEditorInstance
export type GridColumnEditing = GridEditValueOptions & Readonly<{
  editor?: GridBuiltInEditor | { kind: 'custom'; create: GridEditorFactory }
}>

export type GridEditPersistRequest = Readonly<{
  mode: GridEditMode
  scopeKey?: GridRowKey
  transactionId: string
  attemptId: string
  changes: readonly GridCellChange[]
  signal: AbortSignal
}>
export type GridEditAccepted = Readonly<{
  status: 'accepted'
  canonical: readonly Readonly<{ address: GridEditAddress; value: unknown }>[]
}>
export type GridEditRejected = Readonly<{
  status: 'rejected'
  issues?: readonly GridEditIssue[]
  conflicts?: readonly GridEditConflict[]
}>
export type GridEditingOptions = Readonly<{
  mode: GridEditMode
  scopeKey?: GridRowKey
  rowVersion?: (row: unknown) => string | number | undefined
  rowValidators?: GridEditValidators<GridEditRowContext>
  onCommit: (
    request: GridEditPersistRequest,
  ) => GridEditAccepted | GridEditRejected | Promise<GridEditAccepted | GridEditRejected>
}>

export type GridEditCommitResult =
  | Readonly<{ status: 'staged' | 'no-changes' | 'unavailable' }>
  | Readonly<{
      status: 'validation-pending' | 'invalid' | 'conflict'
      attemptId?: string
      issues: readonly GridEditIssue[]
      conflicts: readonly GridEditConflict[]
    }>
  | Readonly<{ status: 'committed' | 'saving' | 'awaiting-publication' | 'superseded'; attemptId: string }>
  | Readonly<{ status: 'failed'; attemptId: string; issues: readonly GridEditIssue[] }>

export type GridEditingState = Readonly<{
  mode: GridEditMode
  batchOpen: boolean
  active: Readonly<{ address: GridEditAddress; suspended: boolean }> | null
  phase: 'idle' | 'editing' | 'saving' | 'awaiting-publication' | 'conflicted'
  dirtyCellCount: number
  dirtyRowCount: number
  issues: readonly GridEditIssue[]
}>
export interface GridEditingApi {
  getState(): GridEditingState
  beginEdit(address: GridEditAddress): boolean
  resumeEdit(): boolean
  cancelEdit(): boolean
  commitEdit(): Promise<GridEditCommitResult>
  beginBatch(): boolean
  getPendingChanges(): readonly GridCellChange[]
  revertChange(address: GridEditAddress): boolean
  resolveConflict(address: GridEditAddress, action: 'discard' | 'rebase'): boolean
  commitBatch(): Promise<GridEditCommitResult>
  discardBatch(): boolean
}

export type GridEditingEvent = Readonly<
  | { type: 'start'; address: GridEditAddress; reason: GridEditReason }
  | { type: 'change' | 'validation'; state: GridEditingState; address?: GridEditAddress }
  | { type: 'conflict'; state: GridEditingState; conflicts: readonly GridEditConflict[] }
  | { type: 'end'; address: GridEditAddress; reason: 'staged' | 'committed' | 'cancelled' | 'suspended' | 'invalidated' }
  | { type: 'batch'; action: 'opened' | 'discarded' | 'committed' }
  | { type: 'commit'; result: GridEditCommitResult }
>

export interface GridEditingCapability {
  getEditing(): GridEditingApi | null
}
export declare function getGridEditing(handle: unknown): GridEditingApi | null
```

`row` is a read-only application row view for the relevant adoption, while `getValue` reads effective values for that row, including staged edits. A validator that awaits must consume captured values and must not read or mutate a live application object after suspension. An async validation context provides stable row/dependency data for that run. Cell validators default to the current cell; row validators default to their row; specifying another column targets that column on the same row. The grid assigns issue source and rejects invalid targets. Non-scalar cell values require both `snapshot` and `equals`; default comparison for scalar values is `Object.is`. An omitted editor defaults to text for compatible string values. A custom factory owns its contents inside the host and unregisters owned popup elements on disposal. A custom factory exception surfaces an editor error and disposes any host resources.

`beginEdit` returns false for off-page, invalid, non-editable or busy targets, for another active buffer, or for batch mode without an open batch. It can bring a reachable current-page cell into view. `resumeEdit` uses the same keyed target. `commitEdit` stages in batch or runs the inline transaction, including retry of a staged inline draft. `commitBatch` closes only after success or an empty commit, and can be retried after correction. Cancel a raw editor buffer with `cancelEdit`. Reverting its address cancels that buffer as well. To abandon an inline draft after a pre-acceptance save error, call `revertChange`; after an accepted but conflicted write, use explicit conflict resolution. Discard and revert return false while busy. Reentrant commit calls return `saving` or `awaiting-publication`. A previously obtained capability becomes unavailable after disable/dispose and must not be reused after remount.

`grid-editing-change` is a bubbling/composed, noncancelable `CustomEvent<GridEditingEvent>`; adapters listen once to their own element and bridge the event. Raw draft changes may be coalesced and the state/event contains no automatic copy of every dirty cell. Use `getPendingChanges()` when the application needs the complete snapshot. State changes run before notification, and invalidation events carry no discarded scope's values. A late accepted publication emits the final commit notification even when the initiating command already returned `awaiting-publication`.

## Additive package changes

| Surface | Proposal |
| --- | --- |
| Core | Add editing value/state/validation/persistence types and internal controller creation. Keep `GridEngine`, `GridEngineRuntime` and `GridConfig` source shapes. The existing selection key configuration supplies identity. |
| Web | Add optional `edit?: GridColumnEditing` to the common branch of `GridColumn<TRow>`. Add JS-only `editing: GridEditingOptions | undefined` to the concrete element and optional `editing`/`getEditing` capability to structural element declarations. Export `getGridEditing` to narrow an unknown handle without changing legacy required members. Add the DOM event name and event type. |
| React | Optional `editing` and `onEditingChange` props. Expose the capability on actual handles. Keep `DataGridRef`, `DataGridInstance`, `DataGridRuntimeRef` and legacy callback/object refs assignable; call `getGridEditing(ref.current)` without assertions. |
| Vue | Optional `editing` prop and `editingChange` emit, with `@editing-change` in templates. Expose the capability from setup. Keep `DataGridInstance` and `DataGridRuntimeInstance` assignable. Column object editing works with the existing typed and untyped API. |
| Angular | Optional `editing` input and `editingChange` output. Concrete component exposes `getEditing()`; no new required input or changing existing input variance. Test strict templates and use view init/change timing as the existing boundary. |
| Blazor | Optional `GridColumn.Editing` JSON descriptor and `Editing` settings parameter. Add managed callback `PersistEdits`, event `EditingChanged` and async methods mirroring the JS commands. Keep shipped methods, selection and data synchronization modes. Represent values and keys as JSON without converting numeric identities to strings. |

Use ordinary optional column props before declarative sugar. Compile v1.3.0 source and packed fixture assignments for typed arguments, inferred columns, user-written implementations, old ref shapes and event names. Test actual emitted npm declarations and NuGet contents, including the embedded JS bridge. [PR #71](https://github.com/tipolox/litgrid/pull/71) · [Packed fixture script](../../scripts/check-packed-compatibility.mjs)

## Shared example for the JavaScript surfaces

The stock quantity example validates before staging, applies an immutable update once per approved write set and accepts canonical values. The local-only handler is application code. The app uses the original values as optimistic preconditions. For brevity the local store is assumed to stay in the same authorization scope.

```ts
// inventory.ts
import type { GridColumn, GridConfig, GridEditingOptions } from '@tipolox/litgrid-web'

export type Item = { id: string; sku: string; quantity: number }
export const initial: Item[] = [
  { id: 'a-17', sku: 'BOX-01', quantity: 12 },
  { id: 'a-18', sku: 'BOX-02', quantity: 8 },
]
export const config: GridConfig = { selection: { rowKey: 'id' } }
export const columns: GridColumn[] = [
  { key: 'sku', header: 'SKU' },
  { key: 'quantity', header: 'In stock', edit: {
    editable: true,
    editor: { kind: 'number' },
    rules: { required: true, min: 0, max: 10000 },
    validators: { sync: [({ proposedValue }) =>
      Number.isInteger(proposedValue)
        ? undefined : [{ code: 'whole-stock', message: 'Enter a whole number.' }],
    ] },
  } },
]

export function inventoryEditing(
  mode: GridEditingOptions['mode'],
  read: () => Item[],
  publish: (rows: Item[]) => void,
): GridEditingOptions {
  return {
    mode,
    onCommit({ changes, signal }) {
      if (signal.aborted) return { status: 'rejected' }
      const rows = read()
      const byKey = new Map(rows.map(row => [row.id, row]))
      const replacements = new Map<string, Item>()
      const canonical: { address: typeof changes[number]['address']; value: number }[] = []
      for (const { address, originalValue, proposedValue } of changes) {
        const row = typeof address.rowKey === 'string' ? byKey.get(address.rowKey) : undefined
        if (!row || address.columnKey !== 'quantity' || row.quantity !== originalValue ||
            typeof proposedValue !== 'number') {
          return { status: 'rejected', conflicts: [{ address, reason: 'server-conflict' }] }
        }
        replacements.set(row.id, { ...row, quantity: proposedValue })
        canonical.push({ address, value: proposedValue })
      }
      publish(rows.map(row => replacements.get(row.id) ?? row))
      return { status: 'accepted', canonical }
    },
  }
}
```

### Web Component

```ts
import '@tipolox/litgrid-web'
import type { DataGrid } from '@tipolox/litgrid-web'
import { columns, config, initial, inventoryEditing } from './inventory'

await customElements.whenDefined('yc-grid')
const grid = document.createElement('yc-grid') as DataGrid
let rows = initial
grid.config = config
grid.columns = columns
grid.data = rows
grid.editing = inventoryEditing('inline', () => rows, next => {
  rows = next
  grid.data = next
})
grid.setAttribute('aria-label', 'Stock levels')
document.querySelector('#inventory')!.append(grid)
grid.getEditing()?.beginEdit({ rowKey: 'a-17', columnKey: 'quantity' })
```

### React

```tsx
import { useMemo, useRef, useState } from 'react'
import { DataGrid, getGridEditing, type DataGridRef } from '@tipolox/litgrid-react'
import { columns, config, initial, inventoryEditing } from './inventory'

export function StockGrid() {
  const [rows, setRows] = useState(initial)
  const current = useRef(initial)
  const grid = useRef<DataGridRef>(null)
  const options = useMemo(() => inventoryEditing('batch', () => current.current, next => {
    current.current = next
    setRows(next)
  }), [])
  return <>
    <button onClick={() => getGridEditing(grid.current)?.beginBatch()}>Edit stock</button>
    <button onClick={() => void getGridEditing(grid.current)?.commitBatch()}>Save batch</button>
    <button onClick={() => getGridEditing(grid.current)?.discardBatch()}>Discard batch</button>
    <DataGrid ref={grid} data={rows} config={config} columns={columns} editing={options}
      ariaLabel="Stock levels" />
  </>
}
```

### Vue

```vue
<script setup lang="ts">
import { shallowRef } from 'vue'
import { DataGrid, getGridEditing, type DataGridInstance } from '@tipolox/litgrid-vue'
import { columns, config, initial, inventoryEditing } from './inventory'
const grid = shallowRef<DataGridInstance | null>(null)
const rows = shallowRef(initial)
const editing = inventoryEditing('batch', () => rows.value, next => { rows.value = next })
const api = () => getGridEditing(grid.value)
</script>

<template>
  <button @click="api()?.beginBatch()">Edit stock</button>
  <button @click="api()?.commitBatch()">Save batch</button>
  <button @click="api()?.discardBatch()">Discard batch</button>
  <DataGrid ref="grid" :data="rows" :config="config" :columns="columns"
    :editing="editing" aria-label="Stock levels" />
</template>
```

### Angular

```ts
import { Component, signal } from '@angular/core'
import { DataGridComponent } from '@tipolox/litgrid-angular'
import { columns, config, initial, inventoryEditing } from './inventory'

@Component({
  selector: 'app-stock-grid',
  standalone: true,
  imports: [DataGridComponent],
  template: `
    <button (click)="grid.getEditing()?.beginBatch()">Edit stock</button>
    <button (click)="grid.getEditing()?.commitBatch()">Save batch</button>
    <button (click)="grid.getEditing()?.discardBatch()">Discard batch</button>
    <litgrid-data-grid #grid [data]="rows()" [columns]="columns" [config]="config"
      [editing]="options" [ariaLabel]="'Stock levels'" />
  `,
})
export class StockGrid {
  readonly columns = columns
  readonly config = config
  readonly rows = signal(initial)
  readonly options = inventoryEditing('batch', () => this.rows(), rows => this.rows.set(rows))
}
```

### Blazor

The proposed C# surface uses `Func<GridEditRequest, CancellationToken, Task<GridEditReceipt>>? PersistEdits` and asynchronous commands such as `ValueTask<bool> BeginBatchAsync()`, `ValueTask<GridEditCommitResult> CommitBatchAsync()` and `ValueTask<bool> DiscardBatchAsync()`. `GridEditRequest.Changes` carries wire addresses and original/proposed JSON values, plus `TransactionId` and `AttemptId` on the request. The bridge delivers acceptance independently of when Blazor's subsequent render synchronizes `Data`. The sample uses app-owned records, with an explicit qualified field mapping.

```razor
@using System.Text.Json
@using Tipolox.LitGrid.Blazor

<button @onclick="StartBatch">Edit stock</button>
<button @onclick="SaveBatch">Save batch</button>
<button @onclick="DiscardBatch">Discard batch</button>
<DataGrid TItem="Item" @ref="grid" Data="rows" Config="config" Columns="columns"
          Editing="editing" PersistEdits="SaveStockAsync" AriaLabel="Stock levels" />

@code {
    private record Item(string Id, string Sku, int Quantity);
    private DataGrid<Item>? grid;
    private Item[] rows = [new("a-17", "BOX-01", 12), new("a-18", "BOX-02", 8)];
    private readonly GridConfig config = new() { Selection = new() { RowKey = "Id" } };
    private readonly GridEditingSettings editing = new() { Mode = "batch" };
    private readonly GridColumn[] columns = [
        new() { Key = "Sku", Header = "SKU" },
        new() { Key = "Quantity", Header = "In stock",
            Editing = new() { Editable = true, Editor = "number", Required = true, Min = 0, Max = 10000 } },
    ];

    private async Task StartBatch() { if (grid is not null) await grid.BeginBatchAsync(); }
    private async Task SaveBatch() { if (grid is not null) await grid.CommitBatchAsync(); }
    private async Task DiscardBatch() { if (grid is not null) await grid.DiscardBatchAsync(); }

    private async Task<GridEditReceipt> SaveStockAsync(GridEditRequest request, CancellationToken ct)
    {
        var receipt = GridEditReceipt.Rejected("stock-conflict", "Reload the stock and try again.");
        await InvokeAsync(() =>
        {
            ct.ThrowIfCancellationRequested();
            var current = rows.ToDictionary(row => row.Id);
            var proposed = new Dictionary<string, int>();
            foreach (var change in request.Changes)
            {
                if (change.Address.ColumnKey != "Quantity" ||
                    change.Address.RowKey.ValueKind != JsonValueKind.String ||
                    change.Address.RowKey.GetString() is not string id ||
                    !current.TryGetValue(id, out var row) ||
                    change.OriginalValue.ValueKind != JsonValueKind.Number ||
                    !change.OriginalValue.TryGetInt32(out var original) || original != row.Quantity ||
                    change.ProposedValue.ValueKind != JsonValueKind.Number ||
                    !change.ProposedValue.TryGetInt32(out var quantity) || quantity is < 0 or > 10000)
                    return;
                proposed.Add(id, quantity);
            }
            rows = rows.Select(row => proposed.TryGetValue(row.Id, out var quantity)
                ? row with { Quantity = quantity } : row).ToArray();
            receipt = GridEditReceipt.Accepted(request.Changes.Select(change =>
                new GridEditCanonical(change.Address, change.ProposedValue)).ToArray());
            StateHasChanged();
        });
        return receipt;
    }
}
```

Use the actual flattened field keys from the Blazor row mapping. JS async tasks are retired by generation even when a managed operation cannot be interrupted. Pending bridge invocations must never keep a disposed component alive or synchronously wait for a render that depends on their return.

## Asynchronous external persistence

In external mode, start with the ordinary `queryMode: 'external'`, `onQueryChange` listener and `setExternalState`/controlled external state. Supply a stable editing scope for the tenant and collection. The handler reloads the *current* query after a successful write and returns the service receipt. The query listener remains responsible for normal result gates and for canceling stale loads. Here `stockApi.save` is application-owned, checks row-version preconditions and implements idempotency.

```ts
grid.editing = {
  mode: 'batch',
  scopeKey: 'tenant-7/stock',
  rowVersion: row => (row as { etag: string }).etag,
  async onCommit({ changes, signal, transactionId, scopeKey }) {
    const receipt = await stockApi.save({ scopeKey, transactionId, changes, signal })
    if (receipt.status === 'accepted' && !signal.aborted && getActiveStockScope() === scopeKey) {
      grid.refreshQuery()
    }
    return receipt
  },
}
```

Use the same callback shape in React, Vue and Angular and the managed receipt equivalent in Blazor. Bind the request scope to authorization on the server. If the current page reload fails after an accepted write, the application can retry the load without another write.

A nested field can use its own stable key and a read mapping. This row validator uses the tentative row values for a cross-field check, then consults an application-provided quota verifier. The persistence handler maps `limits.max` to the service field; each validator receives a signal for its own run.

```ts
const limitColumn: GridColumn = {
  key: 'limits.max',
  accessor: row => (row as { limits: { max: number } }).limits.max,
  edit: {
    editable: true,
    read: row => (row as { limits: { max: number } }).limits.max,
    editor: { kind: 'number' },
  },
}
const rowValidators: GridEditingOptions['rowValidators'] = {
  sync: [({ getValue }) => Number(getValue('limits.max')) < Number(getValue('quantity'))
    ? [{ columnKey: 'limits.max', code: 'below-stock', message: 'Set a limit at least as high as stock.' }]
    : undefined],
  async: [async ({ rowKey, getValue }, signal) => {
    const limit = getValue('limits.max')
    const available = await stockApi.checkQuota(rowKey, limit, signal)
    return available ? undefined
      : [{ columnKey: 'limits.max', code: 'quota', message: 'This limit exceeds your quota.' }]
  }],
}
```

## Custom editor example and adapter bridge

This factory mounts one editor. It reports raw input via `setInput` and leaves parsing and validation to the controller. The editor can let the grid handle navigation keys, or call `consumeKey` for keys an owned native widget needs.

```ts
import type { GridEditorFactory } from '@tipolox/litgrid-web'

export const skuEditor: GridEditorFactory = (host, context, actions, signal) => {
  const input = document.createElement('input')
  input.type = 'text'
  input.autocomplete = 'off'
  input.addEventListener('input', () => actions.setInput(input.value), { signal })
  host.append(input)
  const update = (next: typeof context) => {
    const value = String(next.rawInput ?? '')
    if (input.value !== value) input.value = value
    input.setAttribute('aria-label', next.label)
    input.setAttribute('aria-invalid', String(next.issues.length > 0))
    input.readOnly = next.busy
  }
  update(context)
  return { update, focus: () => input.focus(), dispose: () => input.remove() }
}
```

Use it in a column via `editor: { kind: 'custom', create: skuEditor }`. The grid provides a stable accessible error description for the active host. Framework-native bindings proposed for E5 exchange the same context/actions through the factory. A React portal or Vue Teleport renders into the active host from its app tree. Angular creates a component in an opted-in bridge using the parent injector. Blazor can select a registered JS factory by ID first and qualify a single managed host with `RenderFragment` separately. Those factory helpers and managed fragment parameters remain unresolved pending #4 host review. [Issue #4](https://github.com/tipolox/litgrid/issues/4)
