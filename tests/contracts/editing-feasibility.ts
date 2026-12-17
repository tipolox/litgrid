import type { GridColumn, GridEditExternalPublication, GridEditingApi, GridEditingOptions, GridRowKey } from '@tipolox/litgrid-web'
import type { DataGridRef, DataGridRuntimeRef } from '@tipolox/litgrid-react'
import type { DataGridInstance, DataGridRuntimeInstance } from '@tipolox/litgrid-vue'

// Compile the E0-R1 row-context shape against v1.3.0 declarations before
// introducing an editing export or changing any legacy structural contract.
type EditRow<TRow> = unknown extends TRow ? unknown : Readonly<TRow>
type Callback<TRow, Args extends unknown[], Result> = unknown extends TRow
  ? { invoke(...args: Args): Result }['invoke']
  : (...args: Args) => Result
type EditContext<TRow> = Readonly<{ rowKey: GridRowKey; row: EditRow<TRow>; getValue(columnKey: string): unknown }>
type WithoutEditing<T> = T extends unknown ? Omit<T, 'edit'> : never
type ProposedColumn<TRow = unknown> = WithoutEditing<GridColumn<TRow>> & {
  edit?: {
    editable: boolean | Callback<TRow, [EditContext<TRow>], boolean>
    read?: Callback<TRow, [EditRow<TRow>], unknown>
    validators?: { project?: Callback<TRow, [EditRow<TRow>], string> }
  }
}

type Person = { id: number; name: string; archived: boolean }
const person: ProposedColumn<Person> = {
  key: 'name',
  edit: {
    editable: ({ row, getValue }) => {
      // @ts-expect-error The borrowed row is read-only.
      row.archived = true
      return !row.archived && typeof getValue('name') === 'string'
    },
    read: row => row.name,
    validators: { project: row => String(row.id) }
  }
}
const erased: ProposedColumn = person
const unmodified: GridColumn = erased
const implemented: GridColumn<Person> = {
  key: 'name', edit: {
    editable: ({ row }) => !row.archived,
    read: row => row.name,
    validators: {
      columns: ['name'],
      project: row => ({ archived: row.archived }),
      sync: [context => {
        void context.getValue('name')
        // @ts-expect-error Validators only receive detached values.
        void context.row
      }],
      async: [async (context, signal) => {
        await Promise.resolve()
        if (signal.aborted) return
        // @ts-expect-error Async validators also have no authoritative row reference.
        void context.row
        if (!context.getValue('name')) return [{ code: 'required', message: 'Enter a name.' }]
      }]
    }
  }
}
const implementedErased: GridColumn = implemented
const typedOptions: GridEditingOptions<Person> = {
  mode: 'inline', rowValidators: { project: row => row.id, sync: [context => { void context.fields }] },
  onCommit: () => ({ status: 'rejected' })
}
const erasedOptions: GridEditingOptions = typedOptions
const legacyColumn: ProposedColumn = { key: 'unrestricted' }
// @ts-expect-error Typed columns still require a real key or an explicit accessor.
const invalidKey: ProposedColumn<Person> = { key: 'other' }
const untyped: ProposedColumn = {
  key: 'name', edit: { editable: ({ row }) => {
    // @ts-expect-error Unknown rows still require narrowing.
    return !row.archived
  } }
}
const wrongRow: ProposedColumn<Person> = {
  key: 'name', edit: {
    // @ts-expect-error Typed functions remain strict before erasure.
    read: (row: { name: string; extra: string }) => row.extra
  }
}

type Capability = { getEditing?: () => object | null }
declare const reactRef: DataGridRef
declare const vueRef: DataGridInstance
declare const liveReact: DataGridRuntimeRef & Capability
declare const liveVue: DataGridRuntimeInstance & Capability
const optionalReact: DataGridRef & Capability = reactRef
const optionalVue: DataGridInstance & Capability = vueRef
const legacyReact: DataGridRef = liveReact
const legacyVue: DataGridInstance = liveVue

async function batch(api: GridEditingApi, marker: GridEditExternalPublication) {
  if (!api.beginBatch()) return
  const result = await api.commitBatch()
  if (result.status === 'validation-pending') return
  api.publish(marker)
  api.discardBatch()
}

void [unmodified, implementedErased, erasedOptions, legacyColumn, invalidKey, untyped, wrongRow, optionalReact, optionalVue, legacyReact, legacyVue, batch]
