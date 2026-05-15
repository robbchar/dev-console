import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, act } from '@testing-library/react'
import { logBuffer } from '../logBuffer'
import { LogPanel } from './LogPanel'

describe('LogPanel', () => {
  beforeEach(() => logBuffer.clear())

  it('shows empty message when no entries', () => {
    render(<LogPanel />)
    expect(screen.getByText(/no log entries/i)).toBeInTheDocument()
  })

  it('empty message mentions console.log', () => {
    render(<LogPanel />)
    expect(screen.getByText(/console\.log/i)).toBeInTheDocument()
  })

  it('renders entry message', () => {
    logBuffer.push({ timestamp: new Date(), message: 'hello world', level: 'log' })
    render(<LogPanel />)
    expect(screen.getByText('hello world')).toBeInTheDocument()
  })

  it('renders a log-level badge', () => {
    logBuffer.push({ timestamp: new Date(), message: 'info', level: 'log' })
    render(<LogPanel />)
    const badge = screen.getByText('log')
    expect(badge).toHaveClass('dev-console-log-entry__level--log')
  })

  it('renders a warn-level badge with warn class', () => {
    logBuffer.push({ timestamp: new Date(), message: 'careful', level: 'warn' })
    render(<LogPanel />)
    const badge = screen.getByText('warn')
    expect(badge).toHaveClass('dev-console-log-entry__level--warn')
  })

  it('renders an error-level badge with error class', () => {
    logBuffer.push({ timestamp: new Date(), message: 'boom', level: 'error' })
    render(<LogPanel />)
    const badge = screen.getByText('error')
    expect(badge).toHaveClass('dev-console-log-entry__level--error')
  })

  it('renders multiple entries', () => {
    logBuffer.push({ timestamp: new Date(), message: 'first', level: 'log' })
    logBuffer.push({ timestamp: new Date(), message: 'second', level: 'warn' })
    render(<LogPanel />)
    expect(screen.getByText('first')).toBeInTheDocument()
    expect(screen.getByText('second')).toBeInTheDocument()
  })

  it('updates live when an entry is pushed after mount', () => {
    render(<LogPanel />)
    expect(screen.queryByText('late entry')).not.toBeInTheDocument()
    act(() => {
      logBuffer.push({ timestamp: new Date(), message: 'late entry', level: 'warn' })
    })
    expect(screen.getByText('late entry')).toBeInTheDocument()
  })
})
