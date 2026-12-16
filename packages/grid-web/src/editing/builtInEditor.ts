import { isEditScalar, type GridBuiltInEditor, type GridSelectValue } from '@tipolox/litgrid-core'

type Option = Readonly<{ value: GridSelectValue; label: string }>
type Control = HTMLInputElement | HTMLSelectElement
type BuiltInControl = {
  element: Control
  read(): unknown
  setBusy(busy: boolean): void
  update(editor: GridBuiltInEditor, raw: unknown): void
}
const booleanOptions: readonly Option[] = [
  { value: null, label: 'No value' }, { value: true, label: 'Checked' }, { value: false, label: 'Unchecked' }
]

function picker(document: Document, options: readonly Option[], initial: unknown): BuiltInControl {
  const element = document.createElement('select')
  let choices: readonly Option[] = []
  let previous: readonly Option[] | undefined
  function populate(next: readonly Option[], raw: unknown) {
    if (previous !== next) {
      previous = next
      choices = next.filter(entry => typeof entry?.label === 'string' && isEditScalar(entry.value))
      const unavailable = document.createElement('option')
      unavailable.disabled = true
      unavailable.value = 'unavailable'
      unavailable.textContent = 'Current value unavailable'
      element.replaceChildren(unavailable)
      for (const [index, choice] of choices.entries()) {
        const option = document.createElement('option')
        option.value = String(index)
        option.textContent = choice.label
        element.append(option)
      }
    }
    const index = choices.findIndex(choice => Object.is(choice.value, raw))
    const nextValue = index < 0 ? 'unavailable' : String(index)
    if (element.value !== nextValue) element.value = nextValue
  }
  populate(options, initial)
  return {
    element, read: () => choices[Number(element.value)]?.value,
    setBusy: busy => { element.setAttribute('aria-disabled', String(busy)) },
    update: (editor, raw) => populate(editor.kind === 'select' ? editor.options : booleanOptions, raw)
  }
}

export function createBuiltInControl(document: Document, editor: GridBuiltInEditor, raw: unknown): BuiltInControl {
  if (editor.kind === 'select') return picker(document, editor.options, raw)
  if (editor.kind === 'checkbox' && editor.nullable) return picker(document, booleanOptions, raw)
  const element = document.createElement('input')
  element.autocomplete = 'off'
  if (editor.kind === 'checkbox') {
    element.type = 'checkbox'
    element.checked = raw === true
    return {
      element, read: () => element.checked,
      setBusy: busy => { element.setAttribute('aria-disabled', String(busy)) },
      update: () => {}
    }
  }
  element.type = 'text'
  if (editor.kind === 'number') element.inputMode = 'decimal'
  if (editor.kind === 'date') element.placeholder = 'YYYY-MM-DD'
  element.value = raw === null || raw === undefined ? '' : String(raw)
  return { element, read: () => element.value, setBusy: busy => { element.readOnly = busy }, update: () => {} }
}
