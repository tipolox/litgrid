import type { GridRowKey } from '../../model/GridState.js'
import type { GridExternalState } from '../../model/GridQuery.js'

export type GridEditAddress = Readonly<{ rowKey: GridRowKey; columnKey: string }>
export type GridEditReason = 'api' | 'double-click' | 'keyboard'
export type GridEditMode = 'inline' | 'batch'
export type GridEditTarget = Readonly<{ kind: 'cell'; address: GridEditAddress } | { kind: 'row'; rowKey: GridRowKey } | { kind: 'batch' }>
export type GridEditIssue = Readonly<{ target: GridEditTarget; code: string; message: string; source: 'parse' | 'rule' | 'validator' | 'server' }>
export type GridEditConflict = Readonly<{
  address: GridEditAddress
  reason: 'value-changed' | 'version-changed' | 'row-missing' | 'schema-changed' | 'ineligible' | 'server-conflict' | 'publication-mismatch'
  currentValue?: unknown
}>
export type GridCellChange = Readonly<{
  address: GridEditAddress
  originalValue: unknown
  proposedValue: unknown
  originalRowVersion?: GridRowKey
  validation: 'unchecked' | 'pending' | 'valid' | 'invalid'
  issues: readonly GridEditIssue[]
  conflict?: GridEditConflict
}>
export type GridEditRow<TRow> = unknown extends TRow ? unknown : Readonly<TRow>
export type GridEditCallback<TRow, Args extends unknown[], Result> =
  unknown extends TRow ? { invoke(...args: Args): Result }['invoke'] : (...args: Args) => Result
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
  project?: GridEditCallback<TRow, [GridEditRow<TRow>], GridValidationValue>
  sync?: readonly ((context: T) => GridEditFeedback)[]
  async?: readonly ((context: T, signal: AbortSignal) => Promise<GridEditFeedback>)[]
}>
export type GridEditRules = Readonly<{
  required?: boolean
  min?: number | string
  max?: number | string
  minLength?: number
  maxLength?: number
}>
export type GridSelectValue = string | number | boolean | null
export type GridBuiltInEditor =
  | Readonly<{ kind: 'text' }>
  | Readonly<{ kind: 'number' | 'checkbox' | 'date'; nullable?: boolean }>
  | Readonly<{ kind: 'select'; options: readonly Readonly<{ value: GridSelectValue; label: string }>[] }>
export type GridEditValueOptions<TRow = unknown> = Readonly<{
  editable: boolean | GridEditCallback<TRow, [GridEditCellContext<TRow>], boolean>
  read?: GridEditCallback<TRow, [GridEditRow<TRow>], unknown>
  revision?: GridRowKey
  rules?: GridEditRules
  validators?: GridEditValidators<GridEditCellValidationContext, TRow>
}>
export type GridEditPublicationToken = Readonly<{ transactionId: string; attemptId: string }>
export type GridEditLocalPublication = Readonly<{ kind: 'local'; token: GridEditPublicationToken; data: unknown[] }>
export type GridEditExternalPublication = Readonly<{ kind: 'external'; token: GridEditPublicationToken; state: GridExternalState }>
export type GridEditPublication = GridEditLocalPublication | GridEditExternalPublication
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
export type GridEditReconcileRequest = GridEditPersistRequest & Readonly<{ recovery: GridEditRecoveryState }>
export type GridEditRecoveryCommand = Readonly<{ transactionId: string; action: 'reconcile' | 'abandon' | 'retry' }>
export type GridEditingOptions<TRow = unknown> = Readonly<{
  mode: GridEditMode
  scopeKey?: GridRowKey
  rowVersion?: GridEditCallback<TRow, [GridEditRow<TRow>], GridRowKey | undefined>
  rowValidators?: GridEditValidators<GridEditValidationContext, TRow>
  onCommit: (request: GridEditPersistRequest) => GridEditPersistenceOutcome | Promise<GridEditPersistenceOutcome>
  onReconcile?: (request: GridEditReconcileRequest) => GridEditRecoveryOutcome | void | Promise<GridEditRecoveryOutcome | void>
  allowIdempotentRetry?: boolean
}>
export type GridEditCommitResult = Readonly<
  | { status: 'staged' | 'no-changes' | 'unavailable' }
  | { status: 'validation-pending' | 'invalid' | 'conflict'; issues: readonly GridEditIssue[]; conflicts: readonly GridEditConflict[] }
  | { status: 'committed' | 'saving' | 'superseded' | 'reconciled'; attemptId: string }
  | { status: 'awaiting-publication' | 'recovery' | 'abandoned'; recovery: GridEditRecoveryState }
  | { status: 'rejected'; attemptId: string; issues: readonly GridEditIssue[] }
>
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
  commitBatch(): Promise<GridEditCommitResult>
  discardBatch(): boolean
  getPendingChanges(): readonly GridCellChange[]
  revertChange(address: GridEditAddress): boolean
  resolveConflict(address: GridEditAddress, action: 'discard' | 'rebase'): boolean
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
export interface GridEditingCapability { getEditing(): GridEditingApi | null }
