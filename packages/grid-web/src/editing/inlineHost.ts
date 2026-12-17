import { css, nothing, render, type CSSResult } from 'lit'
import {
  createEditingController, sameEditAddress, type EditingColumn, type GridEditAddress,
  type GridEditCommitResult, type GridEditingApi, type GridEditingEvent, type GridEditingOptions
} from '@tipolox/litgrid-core'
import { createBuiltInControl } from './builtInEditor.js'

type Direction = -1 | 0 | 1
type FocusIntent = { address: GridEditAddress; next?: GridEditAddress; direction: Direction; epoch: number; attempt?: string; restoring?: boolean }
type PreviewSource = {
  rowIndex: number; row: unknown; adoption: number; rowEpoch?: number
  render?: (value: unknown, row: unknown, rowIndex: number) => unknown
}
type NavigationResult = GridEditAddress | null | undefined
type Surface = {
  element: HTMLElement
  root: () => ShadowRoot
  address: (cell: Element) => GridEditAddress | undefined
  activeAddress: () => GridEditAddress | undefined
  cell: (address: GridEditAddress) => HTMLElement | null
  mountedCells: () => Iterable<HTMLElement>
  displayed: (address: GridEditAddress) => boolean
  pending: () => boolean
  adjacent: (address: GridEditAddress, direction: -1 | 1, current: () => boolean) => NavigationResult | Promise<NavigationResult>
  focusCell: (address: GridEditAddress, reveal: boolean) => boolean
  anchor: (address: GridEditAddress) => boolean
  label: (address: GridEditAddress) => string
  previewSource: (address: GridEditAddress) => PreviewSource | undefined
  formatPreview: (value: unknown) => string
  viewport: () => HTMLElement | null
  updated: () => Promise<boolean>
}
type CoreHost = Omit<Parameters<typeof createEditingController>[0], 'notify'>

let editingStyles: CSSResult | undefined
const getEditingStyles = () => editingStyles ??= css`
    .cell.editing-cell { position: relative; }
    .cell.editing-cell > :not(.inline-editor) { visibility: hidden; }
    .inline-editor {
      position: absolute;
      inset: 1px;
      z-index: 1;
      display: flex;
      align-items: center;
      background: var(--litgrid-color-surface);
      color: var(--litgrid-color-text);
    }
    .inline-editor input, .inline-editor select {
      box-sizing: border-box;
      width: 100%;
      height: 100%;
      min-width: 0;
      padding-inline: 0.4em;
      font: inherit;
      color: inherit;
      background: inherit;
      border: 2px solid var(--litgrid-color-accent);
      border-radius: 2px;
    }
    .inline-editor [aria-invalid="true"] { border-style: dashed; }
    .inline-editor input[type="checkbox"] { width: min(1.25em, 100%); height: min(1.25em, 100%); margin-inline-start: .4em; }
    .inline-edit-preview { padding-inline: 12px; }
    .batch-edit-indicator {
      position: absolute;
      overflow: hidden;
      clip-path: inset(50%);
      width: 1px;
      height: 1px;
    }
    .batch-edit-summary { padding: .4em; }
    .batch-edit-summary ol { margin-block: .4em; }
    .inline-editing-actions {
      display: flex;
      flex-wrap: wrap;
      gap: .4em;
      align-items: center;
      padding: .4em;
      color: var(--litgrid-color-text);
      background: var(--litgrid-color-surface);
    }
`

const cellSelector = '.cell[role="gridcell"]'
const focusSelector = 'button, input, select, textarea, a[href], summary, [tabindex], [contenteditable="true"]'
const isFocusable = (element: HTMLElement) => element.tabIndex >= 0 &&
  !element.matches(':disabled') && !element.closest('[inert]') && element.getClientRects().length > 0 &&
  getComputedStyle(element).visibility === 'visible'

export function createInlineHost(surface: Surface, host: CoreHost, options: GridEditingOptions) {
  const { element } = surface
  const listeners = new AbortController()
  let editor: {
    cell: HTMLElement
    container: HTMLElement
    input: HTMLInputElement | HTMLSelectElement
    control: ReturnType<typeof createBuiltInControl>
    address: GridEditAddress
    composing: boolean
    busy: boolean
    listeners: AbortController
  } | undefined
  let preview: { cell: HTMLElement; container: HTMLElement; value: unknown; source: PreviewSource } | undefined
  let batchPreviews: Map<HTMLElement, { address: GridEditAddress; container: HTMLElement; indicator: HTMLElement; value: unknown; source: PreviewSource }>
    | undefined
  let batchSummary: {
    panel: HTMLElement; status: HTMLElement; details: HTMLDetailsElement; title: HTMLElement; list: HTMLOListElement;
    save: HTMLButtonElement; discard: HTMLButtonElement; previous: HTMLButtonElement; next: HTMLButtonElement;
    offset: number
  } | undefined
  let actions: HTMLElement | undefined
  let removeStyles: (() => void) | undefined
  let issueCells: Set<HTMLElement> | undefined
  let focusIntent: FocusIntent | undefined
  let seeking = false
  let deferredCell: { address: GridEditAddress; epoch: number } | undefined
  let needsFocus = false
  let live = true
  let internalFocus = false
  let epoch = 0

  function ensureStyles() {
    if (removeStyles) return
    const root = surface.root()
    const styles = getEditingStyles()
    const sheet = styles.styleSheet
    if (sheet) {
      root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet]
      removeStyles = () => { root.adoptedStyleSheets = root.adoptedStyleSheets.filter(item => item !== sheet) }
      return
    }
    const style = element.ownerDocument.createElement('style')
    style.setAttribute('data-litgrid-editor', '')
    style.textContent = styles.cssText
    const nonce = (globalThis as typeof globalThis & { litNonce?: string }).litNonce
    if (nonce !== undefined) style.nonce = nonce
    root.append(style)
    removeStyles = () => style.remove()
  }

  function focus(target: HTMLElement | null) {
    internalFocus = true
    try { target?.focus({ preventScroll: true }) } finally { internalFocus = false }
  }

  function removeEditor() {
    if (!editor) return
    const previous = editor
    editor = undefined
    previous.cell.classList.remove('editing-cell')
    previous.listeners.abort()
    previous.container.remove()
  }

  function removePreview() {
    if (!preview) return
    const previous = preview
    preview = undefined
    render(nothing, previous.container)
    previous.cell.classList.remove('editing-cell')
    previous.container.remove()
  }

  function removeBatchPreview(cell: HTMLElement) {
    const previous = batchPreviews?.get(cell)
    if (!previous) return
    batchPreviews!.delete(cell)
    render(nothing, previous.container)
    previous.container.remove()
    previous.indicator.remove()
    if (editor?.cell !== cell) cell.classList.remove('editing-cell')
  }

  function showBatchPreview(cell: HTMLElement, address: GridEditAddress) {
    let previous = batchPreviews?.get(cell)
    if (previous && (previous.container.parentNode !== cell || previous.indicator.parentNode !== cell)) {
      removeBatchPreview(cell)
      previous = undefined
    }
    const staged = controller.draft(address)
    if (!staged || editor?.cell === cell) { removeBatchPreview(cell); return }
    const source = surface.previewSource(address)
    if (!source) { removeBatchPreview(cell); return }
    const doc = element.ownerDocument
    const container = previous?.container ?? doc.createElement('span')
    const indicator = previous?.indicator ?? doc.createElement('span')
    if (!previous) {
      ensureStyles()
      container.className = 'inline-editor inline-edit-preview'
      indicator.className = 'inline-editor batch-edit-indicator'
      cell.prepend(container, indicator)
      cell.classList.add('editing-cell')
    }
    const same = previous && sameEditAddress(previous.address, address) && Object.is(previous.value, staged.proposed) &&
      previous.source.row === source.row && previous.source.rowIndex === source.rowIndex &&
      previous.source.render === source.render && previous.source.adoption === source.adoption &&
      previous.source.rowEpoch === source.rowEpoch
    const async = controller.cellValidation(address)
    const marker = ['Unsaved change', staged.conflict && 'Conflict', async.pending && 'Validation pending',
      ...staged.issues.map(issue => issue.message), ...async.issues.map(issue => issue.message)].filter(Boolean).join('. ')
    if (indicator.textContent !== marker) indicator.textContent = marker
    if (async.pending) container.setAttribute('aria-busy', 'true')
    else container.removeAttribute('aria-busy')
    if (same) return
    const entry = { address, container, indicator, value: staged.proposed, source }
    batchPreviews ??= new Map()
    batchPreviews.set(cell, entry)
    const content = source.render ? source.render(staged.proposed, source.row, source.rowIndex) : surface.formatPreview(staged.proposed)
    if (live && batchPreviews?.get(cell) === entry && container.parentNode === cell) render(content, container)
  }

  function syncBatchPreviews(address?: GridEditAddress, afterRender = false) {
    const state = controller.getState()
    if (!state.batchOpen || !state.dirtyCellCount) {
      for (const cell of batchPreviews?.keys() ?? []) removeBatchPreview(cell)
      batchPreviews = undefined
      return
    }
    if (!afterRender && surface.pending()) return
    if (address) {
      const cell = surface.cell(address)
      if (cell) showBatchPreview(cell, address)
      return
    }
    for (const cell of batchPreviews?.keys() ?? []) {
      if (!cell.isConnected || !surface.root().contains(cell)) removeBatchPreview(cell)
    }
    for (const cell of surface.mountedCells()) {
      const key = surface.address(cell)
      if (key) showBatchPreview(cell, key)
      else removeBatchPreview(cell)
    }
  }

  function editorKey(event: KeyboardEvent) {
    if (!editor || event.target !== editor.input) return
    event.stopPropagation()
    if (event.defaultPrevented || event.isComposing || editor.composing || event.keyCode === 229) return
    if (editor.busy) {
      if (event.key !== 'Tab') event.preventDefault()
      return
    }
    // Native popups are outside the DOM and browsers do not expose whether
    // one is open. Leave its selection and dismissal keys with the control.
    if (editor.input instanceof HTMLSelectElement && (event.key === 'Enter' || event.key === 'Escape') &&
        !event.ctrlKey && !event.metaKey) return
    if (event.key === 'Escape' || editor.input instanceof HTMLSelectElement && event.key === 'Delete' &&
        (event.ctrlKey || event.metaKey)) {
      event.preventDefault()
      const { address } = editor
      if (controller.cancelEdit()) focus(surface.cell(address) ?? surface.viewport())
    } else if (event.key === 'Enter' || event.key === 'Tab') {
      event.preventDefault()
      void commit(event.key === 'Enter' ? 0 : event.shiftKey ? -1 : 1)
    }
  }

  function mount(cell: HTMLElement, state: NonNullable<ReturnType<typeof controller.present>>) {
    ensureStyles()
    removePreview()
    removeEditor()
    removeBatchPreview(cell)
    const container = element.ownerDocument.createElement('span')
    container.className = 'inline-editor'
    const control = createBuiltInControl(element.ownerDocument, host.column(state.address.columnKey) ?? state.column, state.raw)
    const input = control.element
    input.setAttribute('aria-label', surface.label(state.address))
    if (input instanceof HTMLSelectElement) {
      input.setAttribute('aria-keyshortcuts', 'Control+Enter Meta+Enter Control+Delete Meta+Delete')
    }
    const mounted = { cell, container, input, control, address: state.address, composing: false, busy: false, listeners: new AbortController() }
    editor = mounted
    const signal = mounted.listeners.signal
    input.addEventListener(input instanceof HTMLSelectElement ? 'change' : 'input', () => {
      if (editor === mounted) controller.setInput(control.read())
    }, { signal })
    input.addEventListener('pointerdown', event => {
      event.stopPropagation()
      if (input.getAttribute('aria-disabled') === 'true') event.preventDefault()
    }, { signal })
    input.addEventListener('mousedown', event => event.stopPropagation(), { signal })
    input.addEventListener('click', event => {
      event.stopPropagation()
      if (input.getAttribute('aria-disabled') === 'true') event.preventDefault()
    }, { signal })
    input.addEventListener('keydown', event => { if (event instanceof KeyboardEvent) editorKey(event) }, { signal })
    input.addEventListener('compositionstart', () => { mounted.composing = true }, { signal })
    input.addEventListener('compositionend', () => { mounted.composing = false }, { signal })
    container.append(input)
    cell.classList.add('editing-cell')
    cell.prepend(container)
  }

  const summaryPageSize = 25
  function refreshBatchSummary() {
    const state = controller.getState()
    if (!state.batchOpen) {
      const owned = batchSummary?.panel.contains(surface.root().activeElement)
      batchSummary?.panel.remove()
      batchSummary = undefined
      if (owned) focus(surface.viewport())
      return
    }
    const doc = element.ownerDocument
    const button = (label: string, callback: () => void) => {
      const control = doc.createElement('button')
      control.type = 'button'
      control.textContent = label
      control.onclick = callback
      return control
    }
    if (!batchSummary) {
      ensureStyles()
      const panel = doc.createElement('section')
      panel.className = 'batch-edit-summary'
      panel.setAttribute('aria-label', 'Batch editing')
      const status = doc.createElement('div')
      status.setAttribute('role', 'status')
      const details = doc.createElement('details')
      const title = doc.createElement('summary')
      const list = doc.createElement('ol')
      const save = button('Save batch', () => { void controller.commitBatch() })
      const discard = button('Discard batch', () => { controller.discardBatch() })
      const previous = button('Previous changes', () => { batchSummary!.offset -= summaryPageSize; refreshBatchSummary() })
      const next = button('Next changes', () => { batchSummary!.offset += summaryPageSize; refreshBatchSummary() })
      details.append(title, list, previous, next)
      details.addEventListener('toggle', refreshBatchSummary, { signal: listeners.signal })
      panel.append(status, details, save, discard)
      surface.root().append(panel)
      batchSummary = { panel, status, details, title, list, save, discard, previous, next, offset: 0 }
    }
    const summary = batchSummary
    const count = state.dirtyCellCount
    const description = `Review changes (${count} ${count === 1 ? 'cell' : 'cells'}, ${state.dirtyRowCount} ${state.dirtyRowCount === 1 ? 'row' : 'rows'})`
    if (summary.title.textContent !== description) summary.title.textContent = description
    const pending = ['saving', 'awaiting-publication', 'recovery'].includes(state.phase)
    const message = state.issues.map(issue => issue.message).join(' ') || (pending ? 'Batch save in progress.' :
      controller.validationPending() ? 'Validating changes.' :
      controller.validationInvalid() ? 'Some changes need attention. Review changes for details.' : '')
    if (summary.status.textContent !== message) summary.status.textContent = message
    summary.save.disabled = pending || !state.active && count === 0
    summary.discard.disabled = pending
    if (!summary.details.open) return
    summary.offset = Math.min(summary.offset, Math.max(0, Math.floor((count - 1) / summaryPageSize) * summaryPageSize))
    const page = controller.reviewChanges(summary.offset, summaryPageSize)
    const ownsFocus = summary.list.contains(surface.root().activeElement)
    summary.list.start = summary.offset + 1
    summary.list.replaceChildren()
    summary.previous.disabled = summary.offset === 0
    summary.next.disabled = summary.offset + summaryPageSize >= count
    for (const staged of page) {
      const item = doc.createElement('li')
      const label = surface.label(staged.address)
      item.append(`${label}${surface.displayed(staged.address) ? '' : ' (off page)'}: ${surface.formatPreview(staged.proposedValue)}. `)
      if (staged.conflict) item.append(`Conflict: ${staged.conflict.reason}. `)
      if (staged.validation === 'pending') item.append('Validation pending. ')
      for (const issue of staged.issues) item.append(`${issue.message} `)
      const revert = button('Revert', () => { controller.revertChange(staged.address) })
      revert.setAttribute('aria-label', `Revert ${label}`)
      revert.disabled = pending
      item.append(revert)
      if (staged.conflict) {
        const rebase = button('Rebase', () => { controller.resolveConflict(staged.address, 'rebase') })
        rebase.setAttribute('aria-label', `Rebase ${label}`)
        rebase.disabled = pending
        item.append(rebase)
      }
      summary.list.append(item)
    }
    if (ownsFocus) focus(summary.list.querySelector('button:not([disabled])') ?? summary.title)
  }

  function refreshActions() {
    const state = controller.getState()
    const open = state.active
    const validating = !!open && controller.cellValidation(open.address).pending
    const show = !!(state.issues.length && open || state.recovery.length || controller.present()?.conflict || open?.suspended || validating)
    if (!show) { actions?.remove(); actions = undefined; return }
    if (!actions) {
      ensureStyles()
      actions = element.ownerDocument.createElement('div')
      actions.className = 'inline-editing-actions'
      actions.setAttribute('role', 'group')
      actions.setAttribute('aria-label', 'Editing actions')
      surface.root().append(actions)
    }
    // Reuse controls until the status changes to preserve keyboard focus.
    const signature = JSON.stringify([state.phase, open, state.issues, validating, state.recovery.map(({ transactionId, phase, cause, reconciling }) =>
      [transactionId, phase, cause, reconciling])])
    if (actions.dataset.signature === signature) return
    actions.dataset.signature = signature
    const ownsFocus = actions.contains(surface.root().activeElement)
    actions.replaceChildren()
    const description = element.ownerDocument.createElement('span')
    description.id = 'litgrid-editing-message'
    description.setAttribute('role', 'status')
    description.textContent = state.issues.map(item => item.message).join(' ') ||
      (validating ? 'Validation is pending.' : state.phase === 'conflicted' ? 'The authoritative cell changed.'
        : state.recovery.length ? 'This edit needs authoritative confirmation.' : 'Editing is suspended.')
    actions.append(description)
    const button = (label: string, handler: () => void) => {
      const control = element.ownerDocument.createElement('button')
      control.type = 'button'
      control.textContent = label
      control.onclick = handler
      actions!.append(control)
    }
    if (open && controller.present()?.conflict) {
      button('Rebase edit', () => { if (controller.resolveConflict(open.address, 'rebase')) resume() })
    } else if (open?.suspended && !state.recovery.some(item => item.phase !== 'abandoned')) button('Resume editing', () => { resume() })
    if (open && ['editing', 'conflicted'].includes(state.phase)) button('Cancel edit', () => {
      if (controller.cancelEdit()) focus(surface.cell(open.address) ?? surface.viewport())
    })
    for (const pending of state.recovery) {
      button(`Reconcile row ${pending.affectedRows[0]}`, () => { void controller.recover({ transactionId: pending.transactionId, action: 'reconcile' }) })
      if (controller.canRetry(pending.transactionId)) {
        button('Retry save', () => { void controller.recover({ transactionId: pending.transactionId, action: 'retry' }) })
      }
      if (pending.phase !== 'abandoned') button('Abandon edit', () => { void controller.recover({ transactionId: pending.transactionId, action: 'abandon' }) })
    }
    if (ownsFocus) focus(actions.querySelector('button'))
  }

  function sync(afterRender = false) {
    if (!live || !element.isConnected) return
    if (afterRender && deferredCell && deferredCell.epoch === epoch) {
      const target = surface.cell(deferredCell.address)
      if (target) {
        const { address } = deferredCell
        deferredCell = undefined
        surface.anchor(address)
        focus(target)
      }
    }
    const state = controller.present()
    const cell = state && surface.cell(state.address)
    if (afterRender && state && !state.suspended && !cell && !needsFocus) {
      controller.suspend()
      return
    }
    const gridOwned = editor && surface.root().activeElement === editor.input
    if (!state || state.suspended || !cell || editor && (editor.cell !== cell || editor.container.parentNode !== cell)) removeEditor()
    if (state && cell && !state.suspended && (!surface.pending() || afterRender)) {
      if (!editor) mount(cell, state)
      if (editor) {
        const { phase, issues } = controller.getState()
        editor.control.update(host.column(state.address.columnKey) ?? state.column, state.raw)
        editor.busy = phase !== 'editing' && phase !== 'conflicted'
        editor.control.setBusy(editor.busy)
        editor.input.setAttribute('aria-invalid', String(!!issues.length))
        if (controller.cellValidation(state.address).pending) editor.input.setAttribute('aria-busy', 'true')
        else editor.input.removeAttribute('aria-busy')
        if (issues.length) editor.input.setAttribute('aria-describedby', 'litgrid-editing-message')
        else editor.input.removeAttribute('aria-describedby')
        if (needsFocus || gridOwned) {
          if (needsFocus) surface.anchor(state.address)
          needsFocus = false
          if (!internalFocus && surface.root().activeElement !== editor.input) focus(editor.input)
        }
      }
    } else if ((!surface.pending() || afterRender) && !controller.getState().batchOpen) {
      if (preview && (!cell || preview.cell !== cell || preview.container.parentNode !== cell || state?.proposed === undefined)) removePreview()
      if (state && cell && state.proposed !== undefined) {
        const value = state.proposed
        const source = surface.previewSource(state.address)
        if (source && (!preview || !Object.is(preview.value, value) || preview.source.row !== source.row ||
            preview.source.rowIndex !== source.rowIndex || preview.source.render !== source.render ||
            preview.source.adoption !== source.adoption || preview.source.rowEpoch !== source.rowEpoch)) {
          const container = preview?.container ?? element.ownerDocument.createElement('span')
          container.className = 'inline-editor inline-edit-preview'
          if (!preview) cell.prepend(container)
          cell.classList.add('editing-cell')
          const next = preview = { cell, container, value, source }
          const content = source.render ? source.render(value, source.row, source.rowIndex) : surface.formatPreview(value)
          if (live && preview === next && container.parentNode === cell) render(content, container)
        }
      }
    }
    let invalid: Set<HTMLElement> | undefined
    const issues = state ? controller.getState().issues : []
    if (state && issues.length) {
      invalid = new Set()
      if (cell) invalid.add(cell)
      for (const issue of issues) if (issue.target.kind === 'cell') {
        const target = surface.cell(issue.target.address)
        if (target) invalid.add(target)
      }
    }
    for (const previous of issueCells ?? []) if (!invalid?.has(previous)) {
      previous.removeAttribute('aria-invalid')
      previous.removeAttribute('aria-describedby')
    }
    for (const target of invalid ?? []) if (!issueCells?.has(target)) {
      target.setAttribute('aria-invalid', 'true')
      target.setAttribute('aria-describedby', 'litgrid-editing-message')
    }
    issueCells = invalid
    if (!editor && gridOwned) focus(surface.viewport())
    if (afterRender && (batchSummary || batchPreviews)) syncBatchPreviews(undefined, true)
    if (!afterRender) refreshActions()
  }

  function findTabTarget(direction: -1 | 1) {
    const root = surface.root()
    const viewport = surface.viewport()
    const local = Array.from(root.querySelectorAll<HTMLElement>(focusSelector)).filter(target =>
      isFocusable(target) && (target === viewport || !viewport?.contains(target)))
    const index = viewport ? local.indexOf(viewport) : -1
    if (index >= 0 && local[index + direction]) return local[index + direction]
    const outer = element.getRootNode() as Document | ShadowRoot
    const candidates = Array.from(outer.querySelectorAll<HTMLElement>(focusSelector)).filter(target =>
      target !== element && !element.contains(target) && isFocusable(target) &&
      !!(element.compareDocumentPosition(target) & (direction === 1 ? Node.DOCUMENT_POSITION_FOLLOWING : Node.DOCUMENT_POSITION_PRECEDING)))
    return direction === 1 ? candidates[0] : candidates.at(-1)
  }

  async function restore(intent: FocusIntent, result: GridEditCommitResult) {
    await surface.updated()
    const current = () => live && epoch === intent.epoch && focusIntent === intent
    if (!current() || intent.restoring) return
    const active = surface.root().activeElement
    if (!active && !element.matches(':focus-within') && element.ownerDocument.activeElement !== element.ownerDocument.body) return
    if (result.status === 'saving' || result.status === 'awaiting-publication' || result.status === 'recovery') {
      if (result.status === 'recovery' && !editor) focus(actions?.querySelector('button') ?? surface.viewport())
      return
    }
    if (result.status !== 'committed' && result.status !== 'no-changes' && result.status !== 'staged') {
      focusIntent = undefined
      if (editor) focus(editor.input)
      else focus(actions?.querySelector('button') ?? surface.viewport())
      return
    }
    intent.restoring = true
    const displayed = surface.displayed(intent.address)
    const address = displayed ? (intent.direction ? await surface.adjacent(intent.address, intent.direction, current) : intent.address)
      : intent.next
    if (!current()) return
    focusIntent = undefined
    internalFocus = true
    try {
      if (address && surface.focusCell(address, true)) {
        if (!surface.cell(address)) {
          const deferred = { address, epoch: intent.epoch }
          deferredCell = deferred
          // Scrolling may deliver its own Lit update after the first frame.
          // The rendered hook restores the keyed target once it actually mounts.
          requestAnimationFrame(() => requestAnimationFrame(() => {
            if (!live || deferredCell !== deferred || epoch !== deferred.epoch) return
            deferredCell = undefined
            focus(surface.cell(address) ?? surface.viewport())
          }))
        }
        return
      }
      if (intent.direction && displayed && address !== null) findTabTarget(intent.direction)?.focus()
      else surface.viewport()?.focus({ preventScroll: true })
    } finally { internalFocus = false }
  }

  function notify(event: GridEditingEvent) {
    if (event.type === 'start') {
      epoch++
      focusIntent = undefined
      deferredCell = undefined
      needsFocus = true
      if (!surface.pending()) surface.anchor(event.address)
    }
    if (event.type === 'end') needsFocus = false
    sync()
    const batchOpen = controller.getState().batchOpen
    if (batchOpen || batchSummary || batchPreviews) {
      if (event.type === 'end' || event.type === 'start') syncBatchPreviews(event.address)
      else if (event.type === 'change' && event.address && !controller.present()) syncBatchPreviews(event.address)
      else if (event.type === 'validation') syncBatchPreviews(event.address)
      else if (event.type === 'batch' || event.type === 'conflict' || event.type === 'commit') syncBatchPreviews()
      if (event.type !== 'change' || !controller.present()) refreshBatchSummary()
    }
    const intent = focusIntent
    if (intent && event.type === 'commit' && 'attemptId' in event.result) {
      const belongsToIntent = intent.attempt === event.result.attemptId ||
        !intent.attempt && event.result.status === 'committed' && !controller.present()
      if (belongsToIntent) void restore(intent, event.result)
    }
    element.dispatchEvent(new CustomEvent('grid-editing-change', { detail: event, bubbles: true, composed: true }))
  }

  const controller = createEditingController({ ...host, notify }, options)

  function commit(direction: Direction = 0): Promise<GridEditCommitResult> {
    const state = controller.present()
    if (seeking) return Promise.resolve({ status: 'unavailable' })
    if (!state || focusIntent && ['saving', 'awaiting-publication', 'recovery'].includes(controller.getState().phase)) {
      return controller.commitEdit()
    }
    const intent: FocusIntent = { address: state.address, direction, epoch }
    focusIntent = intent
    const raw = state.raw
    const current = () => live && controller.present() === state && Object.is(state.raw, raw) && focusIntent === intent && epoch === intent.epoch
    const dispatch = (next?: NavigationResult): Promise<GridEditCommitResult> => {
      if (next === null || !current()) {
        if (focusIntent === intent) focusIntent = undefined
        return Promise.resolve({ status: 'unavailable' })
      }
      intent.next = next
      return controller.commitEdit().then(result => {
        if ('recovery' in result) intent.attempt = result.recovery.attemptId
        if ('attemptId' in result) intent.attempt = result.attemptId
        void restore(intent, result)
        return result
      })
    }
    if (!direction) return dispatch()
    const next = surface.adjacent(state.address, direction, current)
    if (!(next instanceof Promise)) return dispatch(next)
    seeking = true
    return next.then(address => {
      seeking = false
      return dispatch(address)
    }, () => {
      seeking = false
      return dispatch(null)
    })
  }

  function start(address: GridEditAddress, reason: 'api' | 'keyboard' | 'double-click') {
    if (!controller.start(address, reason)) return false
    if (needsFocus) surface.focusCell(address, true)
    return true
  }

  function resume() {
    const state = controller.present()
    if (!state?.suspended) return false
    needsFocus = true
    if (!controller.resumeEdit()) { needsFocus = false; return false }
    if (needsFocus) surface.focusCell(state.address, true)
    return true
  }

  function captureCell(event: Event) {
    for (const target of event.composedPath()) {
      if (target === element) break
      if (target instanceof Element) {
        if (target.matches(cellSelector)) return surface.address(target)
        if (target.matches(focusSelector)) return undefined
      }
    }
    return undefined
  }

  const signal = listeners.signal
  element.addEventListener('dblclick', event => {
    if (event.defaultPrevented) return
    const address = captureCell(event)
    if (address && start(address, 'double-click')) { event.preventDefault(); event.stopPropagation() }
  }, { capture: true, signal })
  element.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.isComposing || event.key !== 'F2') return
    const address = captureCell(event) ??
      (event.composedPath()[0] === surface.viewport() ? surface.activeAddress() : undefined)
    if (address && start(address, 'keyboard')) { event.preventDefault(); event.stopPropagation() }
  }, { capture: true, signal })
  const intentChanged = (event: Event) => {
    if (internalFocus || event.composedPath()[0] === editor?.input || actions && event.composedPath().includes(actions) ||
        batchSummary && event.composedPath().includes(batchSummary.panel)) return
    epoch++
    focusIntent = undefined
    deferredCell = undefined
    if (event.type === 'focusin' && editor) controller.suspend()
  }
  element.ownerDocument.addEventListener('focusin', intentChanged, { capture: true, signal })
  element.ownerDocument.addEventListener('pointerdown', intentChanged, { capture: true, signal })
  element.addEventListener('keydown', event => {
    if (['Tab', 'Home', 'End', 'PageUp', 'PageDown', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) {
      intentChanged(event)
    }
  }, { capture: true, signal })
  element.addEventListener('focusout', () => queueMicrotask(() => {
    if (live && editor && surface.root().activeElement !== editor.input) controller.suspend()
  }), { signal })

  const api: GridEditingApi = Object.freeze({
    getState: controller.getState, beginEdit: (address: GridEditAddress) => start(address, 'api'),
    resumeEdit: resume, cancelEdit: controller.cancelEdit, commitEdit: () => commit(),
    publish: controller.publish, recover: controller.recover, getPendingChanges: controller.getPendingChanges,
    revertChange: controller.revertChange, resolveConflict: controller.resolveConflict, beginBatch: controller.beginBatch,
    commitBatch: controller.commitBatch, discardBatch: controller.discardBatch
  })
  return {
    api, controller, sync,
    dispose() {
      live = false
      listeners.abort()
      focusIntent = undefined
      deferredCell = undefined
      removeEditor()
      removePreview()
      for (const cell of batchPreviews?.keys() ?? []) removeBatchPreview(cell)
      batchPreviews = undefined
      batchSummary?.panel.remove()
      batchSummary = undefined
      for (const target of issueCells ?? []) {
        target.removeAttribute('aria-invalid')
        target.removeAttribute('aria-describedby')
      }
      issueCells = undefined
      actions?.remove()
      actions = undefined
      removeStyles?.()
      removeStyles = undefined
      controller.dispose()
    }
  }
}

export type InlineHost = ReturnType<typeof createInlineHost>
export type { EditingColumn }
