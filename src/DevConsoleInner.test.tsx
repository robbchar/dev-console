import { describe, it, expect, beforeEach } from 'vitest'
import { render } from '@testing-library/react'
import { logBuffer } from './logBuffer'
import DevConsoleInner from './DevConsoleInner'

function renderInner() {
  return render(
    <DevConsoleInner commands={[]}>
      <div />
    </DevConsoleInner>,
  )
}

describe('DevConsoleInner console patching', () => {
  beforeEach(() => logBuffer.clear())

  it('forwards console.log to logBuffer with level log', () => {
    const { unmount } = renderInner()
    logBuffer.clear()
    console.log('test message')
    expect(logBuffer.getEntries().some((e) => e.message === 'test message' && e.level === 'log')).toBe(true)
    unmount()
  })

  it('forwards console.warn to logBuffer with level warn', () => {
    const { unmount } = renderInner()
    logBuffer.clear()
    console.warn('careful')
    expect(logBuffer.getEntries().some((e) => e.message === 'careful' && e.level === 'warn')).toBe(true)
    unmount()
  })

  it('forwards console.error to logBuffer with level error', () => {
    const { unmount } = renderInner()
    logBuffer.clear()
    console.error('oops')
    expect(logBuffer.getEntries().some((e) => e.message === 'oops' && e.level === 'error')).toBe(true)
    unmount()
  })

  it('restores console.log on unmount', () => {
    const original = console.log
    const { unmount } = renderInner()
    expect(console.log).not.toBe(original)
    unmount()
    expect(console.log).toBe(original)
  })

  it('restores console.warn on unmount', () => {
    const original = console.warn
    const { unmount } = renderInner()
    unmount()
    expect(console.warn).toBe(original)
  })

  it('restores console.error on unmount', () => {
    const original = console.error
    const { unmount } = renderInner()
    unmount()
    expect(console.error).toBe(original)
  })

  it('still calls the original console.log', () => {
    const calls: unknown[][] = []
    const original = console.log
    console.log = (...args: unknown[]) => {
      calls.push(args)
    }
    const { unmount } = renderInner()
    logBuffer.clear()
    console.log('hello')
    expect(calls.some((c) => c[0] === 'hello')).toBe(true)
    unmount()
    console.log = original
  })

  it('formats multiple args as space-joined string', () => {
    const { unmount } = renderInner()
    logBuffer.clear()
    console.log('count:', 42)
    expect(logBuffer.getEntries().some((e) => e.message === 'count: 42')).toBe(true)
    unmount()
  })
})
