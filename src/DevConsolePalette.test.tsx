import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { DevCommand } from './registry'
import type { Action } from './types'
import { DevConsolePalette } from './DevConsolePalette'

const makeCmd = (name: string, description?: string): DevCommand => ({
  name,
  description,
  panel: () => null,
})

const allCommands: DevCommand[] = [
  makeCmd('log', 'View log entries'),
  makeCmd('env', 'View environment variables'),
  makeCmd('state', 'View app state'),
]

function renderPalette(
  overrides: Partial<{ query: string; selectedIndex: number; dispatch: (a: Action) => void }> = {},
) {
  const dispatch = overrides.dispatch ?? vi.fn()
  render(
    <DevConsolePalette
      commands={allCommands}
      query={overrides.query ?? ''}
      selectedIndex={overrides.selectedIndex ?? 0}
      dispatch={dispatch}
    />,
  )
  return { dispatch }
}

describe('DevConsolePalette', () => {
  it('renders an input with focus', () => {
    renderPalette()
    expect(screen.getByRole('combobox')).toHaveFocus()
  })

  it('shows all commands when query is empty', () => {
    renderPalette()
    expect(screen.getByText('log')).toBeInTheDocument()
    expect(screen.getByText('env')).toBeInTheDocument()
    expect(screen.getByText('state')).toBeInTheDocument()
  })

  it('filters commands by name substring (case-insensitive)', () => {
    renderPalette({ query: 'LO' })
    expect(screen.getByText('log')).toBeInTheDocument()
    expect(screen.queryByText('env')).not.toBeInTheDocument()
    expect(screen.queryByText('state')).not.toBeInTheDocument()
  })

  it('shows empty message when no commands match', () => {
    renderPalette({ query: 'zzz' })
    expect(screen.getByText(/no commands/i)).toBeInTheDocument()
  })

  it('dispatches SET_QUERY when user types', async () => {
    const dispatch = vi.fn()
    renderPalette({ dispatch })
    await userEvent.type(screen.getByRole('combobox'), 'l')
    expect(dispatch).toHaveBeenCalledWith({ type: 'SET_QUERY', query: 'l' })
  })

  it('dispatches SELECT_INDEX+1 on ArrowDown', async () => {
    const dispatch = vi.fn()
    renderPalette({ dispatch, selectedIndex: 0 })
    await userEvent.keyboard('{ArrowDown}')
    expect(dispatch).toHaveBeenCalledWith({ type: 'SELECT_INDEX', index: 1 })
  })

  it('does not go below 0 on ArrowUp at index 0', async () => {
    const dispatch = vi.fn()
    renderPalette({ dispatch, selectedIndex: 0 })
    await userEvent.keyboard('{ArrowUp}')
    expect(dispatch).not.toHaveBeenCalledWith({ type: 'SELECT_INDEX', index: -1 })
  })

  it('dispatches ACTIVATE_COMMAND on Enter for the selected item', async () => {
    const dispatch = vi.fn()
    renderPalette({ dispatch, selectedIndex: 0 })
    await userEvent.keyboard('{Enter}')
    expect(dispatch).toHaveBeenCalledWith({
      type: 'ACTIVATE_COMMAND',
      command: allCommands[0],
    })
  })

  it('dispatches CLOSE_PALETTE on Escape', async () => {
    const dispatch = vi.fn()
    renderPalette({ dispatch })
    await userEvent.keyboard('{Escape}')
    expect(dispatch).toHaveBeenCalledWith({ type: 'CLOSE_PALETTE' })
  })

  it('shows command description when present', () => {
    renderPalette()
    expect(screen.getByText('View log entries')).toBeInTheDocument()
  })

  it('does not dispatch SELECT_INDEX when ArrowDown at last filtered item', async () => {
    const dispatch = vi.fn()
    renderPalette({ dispatch, selectedIndex: 2 }) // 3 commands total, index 2 is last
    await userEvent.keyboard('{ArrowDown}')
    expect(dispatch).not.toHaveBeenCalledWith(
      expect.objectContaining({ type: 'SELECT_INDEX' }),
    )
  })

  it('dispatches ACTIVATE_COMMAND when clicking a list item', async () => {
    const dispatch = vi.fn()
    renderPalette({ dispatch })
    fireEvent.mouseDown(screen.getByText('log').closest('[role="option"]')!)
    expect(dispatch).toHaveBeenCalledWith({
      type: 'ACTIVATE_COMMAND',
      command: allCommands[0],
    })
  })

  it('dispatches CLOSE_PALETTE when clicking the backdrop', async () => {
    const dispatch = vi.fn()
    renderPalette({ dispatch })
    const backdrop = document.querySelector('.dev-console-palette-backdrop')!
    fireEvent.mouseDown(backdrop)
    expect(dispatch).toHaveBeenCalledWith({ type: 'CLOSE_PALETTE' })
  })
})
