# E0 — Proposed editing API and examples

**Status** · E0-R1. All signatures and examples are proposals for independent architecture re-review. [Architecture RFC](e0-community-editing-architecture.md)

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

export type GridEditRow<TRow> = unknown extends TRow ? unknown : Readonly<TRow>
// Match GridColumn's erased adapter boundary while keeping typed callbacks strict.
export type GridEditCallback<TRow, TArgs extends unknown[], TResult> =
  unknown extends TRow ? { invoke(...args: TArgs): TResult }['invoke']
    : (...args: TArgs) => TResult
export type GridEditRowContext<TRow = unknown> = Readonly<{
  rowKey: GridRowKey
  row: GridEditRow<TRow>
  getValue(columnKey: string): unknown
}>
export type GridEditCellContext<TRow = unknown> = GridEditRowContext<TRow> & Readonly<{
  address: GridEditAddress
  originalValue: unknown
  proposedValue: unknown
}>
export type GridValidationValue = string | number | boolean | null | undefined
  | readonly GridValidationValue[] | { readonly [key: string]: GridValidationValue }
export type GridEditValidationContext = Readonly<{
  rowKey: GridRowKey
  getValue(columnKey: string): GridValidationValue
  fields?: GridValidationValue
}>
export type GridEditCellValidationContext = GridEditValidationContext & Readonly<{
  address: GridEditAddress
  originalValue: GridValidationValue
  proposedValue: GridValidationValue
}>
export type GridEditMessage = Readonly<{ code: string; message: string; columnKey?: string }>
export type GridEditFeedback = void | readonly GridEditMessage[]
export type GridEditValidators<T, TRow = unknown> = Readonly<{
  columns?: readonly string[]
  project?: GridEditCallback<TRow, [row: GridEditRow<TRow>], GridValidationValue>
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
export type GridEditValueOptions<TRow = unknown> = Readonly<{
  editable: boolean | GridEditCallback<TRow, [context: GridEditCellContext<TRow>], boolean>
  read?: GridEditCallback<TRow, [row: GridEditRow<TRow>], unknown>
  parse?: GridEditCallback<TRow, [input: unknown, context: GridEditCellContext<TRow>], GridEditParseResult>
  snapshot?: (value: unknown) => unknown
  equals?: (left: unknown, right: unknown) => boolean
  revision?: string | number
  rules?: GridEditRules
  validators?: GridEditValidators<GridEditCellValidationContext, TRow>
}>
export type GridSelectValue = string | number | boolean | null
export type GridBuiltInEditor =
  | { kind: 'text' }
  | { kind: 'number' | 'date' | 'checkbox'; nullable?: boolean }
  | { kind: 'select'; options: readonly Readonly<{ value: GridSelectValue; label: string }>[] }

// Web package. The factory runs once per mount, including each explicit resume.
export type GridEditorContext = Readonly<{
  address: GridEditAddress
  originalValue: unknown
  proposedValue: unknown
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
export type GridColumnEditing<TRow = unknown> = GridEditValueOptions<TRow> & Readonly<{
  editor?: GridBuiltInEditor | { kind: 'custom'; create: GridEditorFactory }
}>

export type GridEditPublicationToken = Readonly<{ transactionId: string; attemptId: string }>
export type GridEditLocalPublication = Readonly<{
  kind: 'local'
  token: GridEditPublicationToken
  data: unknown[]
}>
export type GridEditPublication = GridEditLocalPublication | Readonly<{
  kind: 'external'
  token: GridEditPublicationToken
  state: GridExternalState
}>
export type GridEditPersistRequest = Readonly<{
  mode: GridEditMode
  scopeKey?: GridRowKey
  transactionId: string
  attemptId: string
  publicationToken: GridEditPublicationToken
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
export type GridEditIndeterminate = Readonly<{
  status: 'indeterminate'
  reason: 'transport' | 'partial-application' | 'timeout' | 'unconfirmed'
  issues?: readonly GridEditIssue[]
}>
export type GridEditPersistenceOutcome = GridEditAccepted | GridEditRejected | GridEditIndeterminate
export type GridEditRecoveryOutcome = GridEditPersistenceOutcome | Readonly<{ status: 'partial-reconciled' }>
export type GridEditRecoveryState = Readonly<{
  transactionId: string
  attemptId: string
  phase: 'awaiting-publication' | 'recovery' | 'abandoned'
  outcome: 'accepted' | 'indeterminate' | 'rejected' | 'partial-reconciled'
  receipt?: GridEditAccepted
  cause?: 'publication-delayed' | 'publication-mismatch' | 'reload-failed'
    | 'row-missing' | 'schema-changed' | 'invalid-receipt' | GridEditIndeterminate['reason']
  affectedRows: readonly GridRowKey[]
  reconciling: boolean
}>
export type GridEditReconcileRequest = GridEditPersistRequest & Readonly<{
  recovery: GridEditRecoveryState
}>
export type GridEditRecoveryCommand = Readonly<{
  transactionId: string
  action: 'reconcile' | 'abandon' | 'retry'
}>
export type GridEditingOptions<TRow = unknown> = Readonly<{
  mode: GridEditMode
  scopeKey?: GridRowKey
  rowVersion?: GridEditCallback<TRow, [row: GridEditRow<TRow>], string | number | undefined>
  rowValidators?: GridEditValidators<GridEditValidationContext, TRow>
  onCommit: (
    request: GridEditPersistRequest,
  ) => GridEditPersistenceOutcome | Promise<GridEditPersistenceOutcome>
  onReconcile?: (
    request: GridEditReconcileRequest,
  ) => GridEditRecoveryOutcome | void | Promise<GridEditRecoveryOutcome | void>
  allowIdempotentRetry?: boolean // E3, explicitly supported by the application
}>

export type GridEditCommitResult =
  | Readonly<{ status: 'staged' | 'no-changes' | 'unavailable' }>
  | Readonly<{
      status: 'validation-pending' | 'invalid' | 'conflict'
      attemptId?: string
      issues: readonly GridEditIssue[]
      conflicts: readonly GridEditConflict[]
    }>
  | Readonly<{ status: 'committed' | 'saving' | 'superseded' | 'reconciled'; attemptId: string }>
  | Readonly<{ status: 'awaiting-publication' | 'recovery' | 'abandoned'; recovery: GridEditRecoveryState }>
  | Readonly<{ status: 'rejected'; attemptId: string; issues: readonly GridEditIssue[] }>

export type GridEditingState = Readonly<{
  mode: GridEditMode
  requestedMode?: GridEditMode
  batchOpen: boolean
  active: Readonly<{ address: GridEditAddress; suspended: boolean }> | null
  phase: 'idle' | 'editing' | 'saving' | 'awaiting-publication' | 'recovery' | 'conflicted'
  dirtyCellCount: number
  dirtyRowCount: number
  issues: readonly GridEditIssue[]
  recovery: readonly GridEditRecoveryState[]
}>
export interface GridEditingApi {
  getState(): GridEditingState
  beginEdit(address: GridEditAddress): boolean
  resumeEdit(): boolean
  cancelEdit(): boolean
  commitEdit(): Promise<GridEditCommitResult>
  publish(publication: GridEditPublication): boolean
  recover(command: GridEditRecoveryCommand): Promise<GridEditCommitResult>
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
  | { type: 'recovery'; recovery: GridEditRecoveryState }
  | { type: 'abandon'; recovery: GridEditRecoveryState; changes: readonly GridCellChange[] }
>

export interface GridEditingCapability {
  getEditing(): GridEditingApi | null
}
export declare function getGridEditing(handle: unknown): GridEditingApi | null
```

`GridColumn<TRow>` supplies typed rows for synchronous eligibility, reads, parsing and validator projections. A typed consumer can also use `GridEditingOptions<TRow>` for row rules and versions. `row` is a borrowed, shallow read-only view limited to the synchronous call. Untyped consumers narrow `unknown`. A column accessor can change the value type independently of the row. An unconditional contravariant option would break existing erased adapter assignments. A required wrapper generic or blanket `any` would expand the change or forgo checking. The optional generic follows existing column variance, with strict typed callbacks and deliberate bivariance at the erased boundary.

Both validator kinds receive detached, frozen `GridValidationValue` dependencies. `getValue` exposes the declared columns, plus the current cell for a cell rule. Undeclared access throws and becomes a validation error. A synchronous `project` can select other authoritative row fields for `fields`. Cross-field draft values come from declared columns. Rules in a bundle share one declaration and projection. Cell issues default to the current cell, row issues to the current row, and a specified column targets that column in the same row. The controller validates shape and targets. Custom editors receive only the editor context. Non-scalar stored cell values require `snapshot` and `equals`; values passed to validation must also fit the snapshot domain. Scalars use `Object.is` by default. An omitted editor defaults to text for compatible strings.

`publish` tags an explicit authoritative adoption and returns true when accepted into the model. A fresh descriptor may use the active token again. A stale token or repeated descriptor cannot adopt. Controlled adapters pair the descriptor with the exact array or external state reference. A same-reference descriptor explicitly requests full local refresh. Publication acceptance alone does not establish persistence.

`recover` performs one action per call by transaction ID. An accepted reconciliation triggers reload/publication only. A callback may return void and deliver data later, using the same token. Reports about indeterminate writes come from authoritative operation records. An abandoned partial write can report `partial-reconciled` after app remediation, coupled with tagged fresh data. Without a reconciliation callback, the app can use its own reload control and publish, or the user can explicitly abandon. Replay is E3 work, requires opt-in, and never runs implicitly on commit.

`beginEdit` returns false for off-page, invalid, guarded or non-editable targets, when another active write or buffer blocks admission, or in batch mode without an open batch. It can bring a reachable current-page cell into view. `resumeEdit` uses the same keyed target. `commitEdit` stages in batch or commits inline, including retry after confirmed rejection and preflight. `commitBatch` closes after publication, explicit abandonment/discard or an empty commit. Cancel raw changes with `cancelEdit` and revert unsaved drafts with `revertChange`. Reverting its address also cancels the raw buffer. During an active transaction, revert/discard return false and write commands report current status. Use `recover` for an admitted write. An old handle provides inert state and false/unavailable results after disable, remount or disposal.

`grid-editing-change` is a bubbling/composed, noncancelable `CustomEvent<GridEditingEvent>`. Adapters listen to their own element and bridge the event. Raw inputs may be coalesced. Query the complete unsaved snapshot with `getPendingChanges()`. Recovery events expose pending, deadline, reload and outcome changes. An abandonment event carries its frozen write set and leaves a scoped row guard until recovery. Scope invalidation emits no discarded scope's values. Event delivery follows transitions and obeys generation checks. A late matching publication emits final success even if the initiating command already returned `awaiting-publication`.

## Additive package changes

| Surface | Proposal |
| --- | --- |
| Core | Add editing value/state/validation/persistence types and internal controller creation. Keep `GridEngine`, `GridEngineRuntime` and `GridConfig` source shapes. The existing selection key configuration supplies identity. |
| Web | Add optional `edit?: GridColumnEditing<TRow>` to the common branch of `GridColumn<TRow>`. The concrete element exposes JS-only `editing` and `getEditing()`; structural declarations get optional capabilities. Export `getGridEditing` as the legacy-handle probe. |
| React | Optional `editing`, `editingPublication?: GridEditPublication` and `onEditingChange` props. Expose the capability on actual handles. Keep `DataGridRef`, `DataGridInstance`, `DataGridRuntimeRef` and legacy callback/object refs assignable. |
| Vue | Optional `editing` and `editingPublication` props and `editingChange` emit, with `@editing-change` in templates. Expose the capability from setup. Keep `DataGridInstance` and `DataGridRuntimeInstance` assignable. |
| Angular | Optional `editing` and `editingPublication` inputs and `editingChange` output. Concrete component exposes `getEditing()`. Pair marked inputs during its existing synchronization lifecycle and verify strict templates. |
| Blazor | Optional `GridColumn.Editing` JSON descriptor and `Editing` settings parameter. Add `EditingPublication`, managed `PersistEdits` and optional `ReconcileEdits` callbacks, `EditingChanged` and async commands. Pair the token with the exact managed dataset in one interop patch. Serialize values and keys as JSON without converting numeric identities to strings. |

Use ordinary optional column props before declarative sugar. Compile v1.3.0 source and packed fixture assignments for typed arguments, inferred columns, user-written implementations, old ref shapes and event names. Test actual emitted npm declarations and NuGet contents, including the embedded JS bridge. [PR #71](https://github.com/tipolox/litgrid/pull/71) · [Packed fixture script](../../scripts/check-packed-compatibility.mjs)

## Minimal inline text edit and save

Use F2 or double-click to edit the name. This local callback makes one immutable change to the app's array, tags the matching publication and returns the canonical value. LitGrid supplies the transaction and attempt IDs. This example has no external persistence dependency.

```ts
import '@tipolox/litgrid-web'
import type { DataGrid, GridColumn } from '@tipolox/litgrid-web'

type Person = { id: string; name: string; archived: boolean }
let rows: Person[] = [{ id: 'p-1', name: 'Ada', archived: false }]
const columns = [
  { key: 'name', edit: { editable: ({ row }) => !row.archived } },
] satisfies GridColumn<Person>[]
await customElements.whenDefined('yc-grid')
const grid = document.createElement('yc-grid') as DataGrid
grid.config = { selection: { rowKey: 'id' } }
grid.columns = columns
grid.data = rows
grid.editing = {
  mode: 'inline',
  onCommit({ changes: [change], publicationToken }) {
    if (!change || typeof change.proposedValue !== 'string') return { status: 'rejected' }
    const { address, proposedValue: name } = change
    if (address.columnKey !== 'name' || !rows.some(row =>
      row.id === address.rowKey && row.name === change.originalValue
    )) return { status: 'rejected' }
    rows = rows.map(row => row.id === address.rowKey ? { ...row, name } : row)
    grid.getEditing()?.publish({ kind: 'local', data: rows, token: publicationToken })
    return { status: 'accepted', canonical: [{ address, value: name }] }
  },
}
document.querySelector('#people')!.append(grid)
```

## Batch example shared by the JavaScript surfaces

The stock example validates one write set, updates the local store once and returns canonical values. It uses originals as optimistic preconditions. Controlled adapters update the array and token together so their normal effects/watchers/inputs can adopt that exact snapshot. Keep descriptors transient and clear them on terminal settlement or scope/remount while retaining authoritative rows.

```ts
// inventory.ts
import type { GridColumn, GridConfig, GridEditingOptions, GridEditLocalPublication } from '@tipolox/litgrid-web'

export type Item = { id: string; sku: string; quantity: number }
export type StockInput = { data: Item[]; editingPublication?: GridEditLocalPublication }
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
  publish: (input: StockInput) => void,
): GridEditingOptions {
  return {
    mode,
    onCommit({ changes, signal, publicationToken }) {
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
      const data = rows.map(row => replacements.get(row.id) ?? row)
      publish({ data, editingPublication: { kind: 'local', data, token: publicationToken } })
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
grid.editing = inventoryEditing('batch', () => rows, ({ data, editingPublication }) => {
  rows = data
  if (editingPublication) grid.getEditing()?.publish(editingPublication)
})
grid.setAttribute('aria-label', 'Stock levels')
document.querySelector('#inventory')!.append(grid)
const editing = grid.getEditing()
editing?.beginBatch()
// The user edits cells using F2/double-click and stages with Enter.
document.querySelector('#save-stock')!.addEventListener('click', () => void editing?.commitBatch())
document.querySelector('#discard-stock')!.addEventListener('click', () => editing?.discardBatch())
```

### React

```tsx
import { useMemo, useRef, useState } from 'react'
import { DataGrid, getGridEditing, type DataGridRef } from '@tipolox/litgrid-react'
import { columns, config, initial, inventoryEditing, type StockInput } from './inventory'

export function StockGrid() {
  const [input, setInput] = useState<StockInput>({ data: initial })
  const current = useRef(initial)
  const grid = useRef<DataGridRef>(null)
  const options = useMemo(() => inventoryEditing('batch', () => current.current, next => {
    current.current = next.data
    setInput(next)
  }), [])
  return <>
    <button onClick={() => getGridEditing(grid.current)?.beginBatch()}>Edit stock</button>
    <button onClick={() => void getGridEditing(grid.current)?.commitBatch()}>Save batch</button>
    <button onClick={() => getGridEditing(grid.current)?.discardBatch()}>Discard batch</button>
    <DataGrid ref={grid} data={input.data} editingPublication={input.editingPublication}
      config={config} columns={columns} editing={options}
      ariaLabel="Stock levels" />
  </>
}
```

### Vue

```vue
<script setup lang="ts">
import { shallowRef } from 'vue'
import { DataGrid, getGridEditing, type DataGridInstance } from '@tipolox/litgrid-vue'
import { columns, config, initial, inventoryEditing, type StockInput } from './inventory'
const grid = shallowRef<DataGridInstance | null>(null)
const input = shallowRef<StockInput>({ data: initial })
const editing = inventoryEditing('batch', () => input.value.data, next => { input.value = next })
const api = () => getGridEditing(grid.value)
</script>

<template>
  <button @click="api()?.beginBatch()">Edit stock</button>
  <button @click="api()?.commitBatch()">Save batch</button>
  <button @click="api()?.discardBatch()">Discard batch</button>
  <DataGrid ref="grid" :data="input.data" :editing-publication="input.editingPublication"
    :config="config" :columns="columns"
    :editing="editing" aria-label="Stock levels" />
</template>
```

### Angular

```ts
import { Component, signal } from '@angular/core'
import { DataGridComponent } from '@tipolox/litgrid-angular'
import { columns, config, initial, inventoryEditing, type StockInput } from './inventory'

@Component({
  selector: 'app-stock-grid',
  standalone: true,
  imports: [DataGridComponent],
  template: `
    <button (click)="grid.getEditing()?.beginBatch()">Edit stock</button>
    <button (click)="grid.getEditing()?.commitBatch()">Save batch</button>
    <button (click)="grid.getEditing()?.discardBatch()">Discard batch</button>
    <litgrid-data-grid #grid [data]="input().data" [editingPublication]="input().editingPublication"
      [columns]="columns" [config]="config" [editing]="options" [ariaLabel]="'Stock levels'" />
  `,
})
export class StockGrid {
  readonly columns = columns
  readonly config = config
  readonly input = signal<StockInput>({ data: initial })
  readonly options = inventoryEditing('batch', () => this.input().data, next => this.input.set(next))
}
```

### Blazor

The proposed C# surface uses `Func<GridEditRequest, CancellationToken, Task<GridEditReceipt>>? PersistEdits` and async begin, commit, discard and recovery commands. The request includes original/proposed JSON values, the IDs and the publication token. `GridEditPublication<TItem>.Local(token, rows)` associates an exact managed collection instance with the write. A Blazor render pairs that instance and token with its serialized data. The callback receipt can reach JS before the subsequent render.

```razor
@using System.Text.Json
@using Tipolox.LitGrid.Blazor

<button @onclick="StartBatch">Edit stock</button>
<button @onclick="SaveBatch">Save batch</button>
<button @onclick="DiscardBatch">Discard batch</button>
<DataGrid TItem="Item" @ref="grid" Data="rows" Config="config" Columns="columns"
          Editing="editing" EditingPublication="publication"
          PersistEdits="SaveStockAsync" AriaLabel="Stock levels" />

@code {
    private record Item(string Id, string Sku, int Quantity);
    private DataGrid<Item>? grid;
    private Item[] rows = [new("a-17", "BOX-01", 12), new("a-18", "BOX-02", 8)];
    private GridEditPublication<Item>? publication;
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
            publication = GridEditPublication<Item>.Local(request.PublicationToken, rows);
            receipt = GridEditReceipt.Accepted(request.Changes.Select(change =>
                new GridEditCanonical(change.Address, change.ProposedValue)).ToArray());
            StateHasChanged();
        });
        return receipt;
    }
}
```

Use the flattened field keys from the Blazor row mapping. JS retires stale managed invocations by generation. An interop callback returns independently of the render that publishes authoritative data.

## Advanced validation, persistence and recovery

E3 external editing uses the ordinary external query contract. The application supplies `stockApi` and an `issueStockRefresh()` helper that calls `refreshQuery()` and returns `getQuery()`. The app routes that refresh to `publishCurrentPage` alone, avoiding an untagged terminal result for the same request. Normal search/page/sort queries still use the existing loader and stale-response checks. Bind the tenant scope and optimistic row versions to authorization and concurrency checks on the server. The service implements idempotency and an authoritative status lookup.

A typed projection selects a non-column row field. Both validators receive detached effective column values, and the asynchronous callback can safely read them after awaiting. App persistence maps `limits.max` to the service field.

```ts
type StockRow = Item & { limits: { max: number }; region: string; etag: string }
const limitColumn: GridColumn<StockRow> = {
  key: 'limits.max',
  accessor: row => row.limits.max,
  edit: {
    editable: true,
    read: row => row.limits.max,
    revision: 1,
    editor: { kind: 'number' },
  },
}
const rowValidators: NonNullable<GridEditingOptions<StockRow>['rowValidators']> = {
  columns: ['limits.max', 'quantity'],
  project: row => row.region,
  sync: [({ getValue }) => Number(getValue('limits.max')) < Number(getValue('quantity'))
    ? [{ columnKey: 'limits.max', code: 'below-stock', message: 'Set a limit at least as high as stock.' }]
    : undefined],
  async: [async ({ rowKey, getValue, fields }, signal) => {
    const quota = await stockApi.readQuota(rowKey, String(fields), signal)
    const available = Number(getValue('limits.max')) <= quota
    return available ? undefined
      : [{ columnKey: 'limits.max', code: 'quota', message: 'This limit exceeds your quota.' }]
  }],
}

async function publishCurrentPage(request: GridEditPersistRequest) {
  if (request.signal.aborted || getActiveStockScope() !== request.scopeKey) return
  const page = await stockApi.loadPage(issueStockRefresh(), request.scopeKey, request.signal)
  if (!request.signal.aborted && getActiveStockScope() === request.scopeKey) {
    grid.getEditing()?.publish({ kind: 'external', state: page, token: request.publicationToken })
  }
}

const editing: GridEditingOptions<StockRow> = {
  mode: 'batch',
  scopeKey: 'tenant-7/stock',
  rowVersion: row => row.etag,
  rowValidators,
  allowIdempotentRetry: true,
  async onCommit(request) {
    const { changes, scopeKey, transactionId, signal } = request
    let outcome: GridEditPersistenceOutcome
    try {
      outcome = await stockApi.save({ changes, scopeKey, transactionId, signal })
    } catch {
      return { status: 'indeterminate', reason: 'transport' }
    }
    if (outcome.status === 'accepted') {
      void publishCurrentPage(request).catch(showReloadError)
    }
    return outcome
  },
  async onReconcile(request) {
    if (request.recovery.outcome === 'accepted' && request.recovery.receipt) {
      await publishCurrentPage(request)
      return
    }
    const outcome = await stockApi.status(request.transactionId, request.scopeKey, request.signal)
    if (outcome.status !== 'indeterminate') await publishCurrentPage(request).catch(showReloadError)
    return outcome
  },
}
grid.editing = editing
```

An editing event can drive the application's recovery controls, or the user can use the grid's recovery actions. A reload failure after a known write retains acceptance. A transport failure of the write remains indeterminate; reconciliation checks status, and an explicit retry can reuse the same logical ID when supported. Application-owned reload errors and status records must also be scoped to the current tenant.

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
