import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { isDevEnabled } from './env'
import { useDevLog } from './useDevLog'
import { logBuffer } from './logBuffer'

vi.mock('./env', () => ({ isDevEnabled: vi.fn() }))

const mockIsDevEnabled = vi.mocked(isDevEnabled)

beforeEach(() => {
  logBuffer.clear()
  vi.clearAllMocks()
})

describe('useDevLog', () => {
  it('returns a no-op log function when not enabled', () => {
    mockIsDevEnabled.mockReturnValue(false)
    const { result } = renderHook(() => useDevLog())
    act(() => result.current.log('ignored', { x: 1 }))
    expect(logBuffer.getEntries()).toHaveLength(0)
  })

  it('pushes to log buffer when enabled', () => {
    mockIsDevEnabled.mockReturnValue(true)
    const { result } = renderHook(() => useDevLog())
    act(() => result.current.log('hello', { userId: 42 }))
    expect(logBuffer.getEntries()).toHaveLength(1)
    expect(logBuffer.getEntries()[0].message).toBe('hello')
    expect(logBuffer.getEntries()[0].data).toEqual({ userId: 42 })
    expect(logBuffer.getEntries()[0].level).toBe('log')
  })

  it('log function is stable across renders', () => {
    mockIsDevEnabled.mockReturnValue(true)
    const { result, rerender } = renderHook(() => useDevLog())
    const first = result.current.log
    rerender()
    expect(result.current.log).toBe(first)
  })

  it('sets a timestamp on each entry', () => {
    mockIsDevEnabled.mockReturnValue(true)
    const before = new Date()
    const { result } = renderHook(() => useDevLog())
    act(() => result.current.log('timestamped'))
    const entry = logBuffer.getEntries()[0]
    expect(entry.timestamp.getTime()).toBeGreaterThanOrEqual(before.getTime())
  })
})
