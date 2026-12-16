// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DataGrid } from './DataGrid.js'

const address = { rowKey: 0, columnKey: 'name' }

function setup() {
  const grid = new DataGrid()
  grid.config = { selection: { mode: 'multi-row', rowKey: 'id' } }
  grid.columns = [{ key: 'name', edit: { editable: true } }]
  grid.data = [{ id: 0, name: 'A' }, { id: 1, name: 'Only in A' }]
  document.body.append(grid)
  const save = vi.fn(() => ({ status: 'rejected' as const }))
  const enable = (scopeKey: string) => { grid.editing = { mode: 'inline', scopeKey, onCommit: save } }
  return { grid, enable, save }
}

afterEach(() => document.body.replaceChildren())

describe('inline editing authority across disable and re-enable', () => {
  it('waits for B data and keeps retired A handles inert through A → B → A', async () => {
    const { grid, enable, save } = setup()
    enable('A')
    const a = grid.getEditing()!
    expect(a.beginEdit(address)).toBe(true)
    enable('B')
    expect(grid.getEditing()).toBeNull()
    grid.editing = undefined
    enable('B')
    expect(grid.getEditing()).toBeNull()
    expect(grid.refreshData()).toBe(true)
    expect(grid.getEditing()).toBeNull()
    expect(a.beginEdit(address)).toBe(false)

    grid.data = [{ id: 0, name: 'B' }]
    const b = grid.getEditing()!
    expect(b.beginEdit(address)).toBe(true)
    expect(b.getState().active?.address).toEqual(address)
    enable('A')
    grid.editing = undefined
    enable('A')
    expect(grid.getEditing()).toBeNull()
    expect(b.beginEdit(address)).toBe(false)
    grid.data = [{ id: 0, name: 'New A' }]
    const newA = grid.getEditing()!
    expect(newA).not.toBe(a)
    expect(newA.beginEdit(address)).toBe(true)
    expect(newA.getState().active?.address).toEqual(address)
    expect(await a.commitEdit()).toEqual({ status: 'unavailable' })
    expect(await b.commitEdit()).toEqual({ status: 'unavailable' })
    expect(save).not.toHaveBeenCalled()
  })

  it.each(['A', 'B'])('does not let an interrupted synchronous adoption unlock scope %s', scope => {
    const { grid, enable, save } = setup()
    enable('A')
    const stale = grid.getEditing()!
    grid.selectRowByKey(1)
    enable(scope)
    const during = vi.fn(() => {
      grid.editing = undefined
      enable(scope)
      return { handle: grid.getEditing(), started: stale.beginEdit(address) }
    })
    grid.addEventListener('selection-change', during, { once: true })
    grid.data = [{ id: 0, name: 'Interrupted' }]
    expect(during).toHaveBeenCalledTimes(1)
    expect(during).toHaveReturnedWith({ handle: null, started: false })
    expect(grid.getEditing()).toBeNull()
    grid.data = [{ id: 0, name: 'Current' }]
    const current = grid.getEditing()!
    expect(current.beginEdit(address)).toBe(true)
    expect(current.getState().active?.address).toEqual(address)
    expect(save).not.toHaveBeenCalled()
  })

  it('allows a fresh adoption while disabled and retains same-reference refresh behavior', async () => {
    const { grid, enable } = setup()
    enable('A')
    enable('B')
    grid.editing = undefined
    const rows = [{ id: 0, name: 'B' }]
    grid.data = rows
    expect(grid.getEditing()).toBeNull()
    enable('B')
    rows[0].name = 'Refreshed B'
    expect(grid.refreshData()).toBe(true)
    await grid.updateComplete
    expect(grid.shadowRoot?.querySelector('.cell')?.textContent).toContain('Refreshed B')
    const current = grid.getEditing()!
    expect(current.beginEdit(address)).toBe(true)
  })
})
