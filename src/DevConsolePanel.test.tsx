import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import type { DevCommand } from './registry'
import { DevConsolePanel } from './DevConsolePanel'

const makeCommand = (overrides?: Partial<DevCommand>): DevCommand => ({
  name: 'test',
  panel: () => <div>panel content</div>,
  ...overrides,
})

describe('DevConsolePanel — non-persistent (default)', () => {
  it('renders a backdrop', () => {
    render(<DevConsolePanel command={makeCommand()} dispatch={vi.fn()} />)
    expect(document.querySelector('.dev-console-panel-backdrop')).toBeInTheDocument()
  })

  it('dispatches CLOSE_PANEL on Escape', () => {
    const dispatch = vi.fn()
    render(<DevConsolePanel command={makeCommand()} dispatch={dispatch} />)
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(dispatch).toHaveBeenCalledWith({ type: 'CLOSE_PANEL' })
  })

  it('dispatches CLOSE_PANEL when backdrop is clicked', () => {
    const dispatch = vi.fn()
    render(<DevConsolePanel command={makeCommand()} dispatch={dispatch} />)
    fireEvent.mouseDown(document.querySelector('.dev-console-panel-backdrop')!)
    expect(dispatch).toHaveBeenCalledWith({ type: 'CLOSE_PANEL' })
  })

  it('dispatches CLOSE_PANEL when close button is clicked', () => {
    const dispatch = vi.fn()
    render(<DevConsolePanel command={makeCommand()} dispatch={dispatch} />)
    fireEvent.click(screen.getByRole('button', { name: /close panel/i }))
    expect(dispatch).toHaveBeenCalledWith({ type: 'CLOSE_PANEL' })
  })

  it('does not show a dock toggle button', () => {
    render(<DevConsolePanel command={makeCommand()} dispatch={vi.fn()} />)
    expect(screen.queryByRole('button', { name: /move panel/i })).not.toBeInTheDocument()
  })
})

describe('DevConsolePanel — persistent', () => {
  it('does not render a backdrop', () => {
    render(<DevConsolePanel command={makeCommand({ persistent: true })} dispatch={vi.fn()} />)
    expect(document.querySelector('.dev-console-panel-backdrop')).not.toBeInTheDocument()
  })

  it('does not dispatch CLOSE_PANEL on Escape', () => {
    const dispatch = vi.fn()
    render(<DevConsolePanel command={makeCommand({ persistent: true })} dispatch={dispatch} />)
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(dispatch).not.toHaveBeenCalledWith({ type: 'CLOSE_PANEL' })
  })

  it('dispatches CLOSE_PANEL when close button is clicked', () => {
    const dispatch = vi.fn()
    render(<DevConsolePanel command={makeCommand({ persistent: true })} dispatch={dispatch} />)
    fireEvent.click(screen.getByRole('button', { name: /close panel/i }))
    expect(dispatch).toHaveBeenCalledWith({ type: 'CLOSE_PANEL' })
  })

  it('shows a dock toggle button', () => {
    render(<DevConsolePanel command={makeCommand({ persistent: true })} dispatch={vi.fn()} />)
    expect(screen.getByRole('button', { name: /move panel to left/i })).toBeInTheDocument()
  })

  it('panel starts docked to the right', () => {
    render(<DevConsolePanel command={makeCommand({ persistent: true })} dispatch={vi.fn()} />)
    expect(document.querySelector('.dev-console-panel--right')).toBeInTheDocument()
  })

  it('dock toggle moves panel to left', () => {
    render(<DevConsolePanel command={makeCommand({ persistent: true })} dispatch={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: /move panel to left/i }))
    expect(document.querySelector('.dev-console-panel--left')).toBeInTheDocument()
    expect(document.querySelector('.dev-console-panel--right')).not.toBeInTheDocument()
  })

  it('dock toggle button label updates after toggle', () => {
    render(<DevConsolePanel command={makeCommand({ persistent: true })} dispatch={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: /move panel to left/i }))
    expect(screen.getByRole('button', { name: /move panel to right/i })).toBeInTheDocument()
  })
})
