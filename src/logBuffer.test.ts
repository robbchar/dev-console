import { describe, it, expect, beforeEach, vi } from 'vitest'
import { logBuffer } from './logBuffer'

beforeEach(() => {
  logBuffer.clear()
})

describe('logBuffer', () => {
  it('starts empty', () => {
    expect(logBuffer.getEntries()).toHaveLength(0)
  })

  it('push appends an entry', () => {
    logBuffer.push({ timestamp: new Date(), message: 'hello' })
    expect(logBuffer.getEntries()).toHaveLength(1)
    expect(logBuffer.getEntries()[0].message).toBe('hello')
  })

  it('push stores optional data payload', () => {
    logBuffer.push({ timestamp: new Date(), message: 'test', data: { x: 1 } })
    expect(logBuffer.getEntries()[0].data).toEqual({ x: 1 })
  })

  it('subscribe fires listener on push', () => {
    const listener = vi.fn()
    const unsub = logBuffer.subscribe(listener)
    logBuffer.push({ timestamp: new Date(), message: 'ping' })
    expect(listener).toHaveBeenCalledTimes(1)
    unsub()
  })

  it('subscribe returns unsubscribe function that stops notifications', () => {
    const listener = vi.fn()
    const unsub = logBuffer.subscribe(listener)
    unsub()
    logBuffer.push({ timestamp: new Date(), message: 'silent' })
    expect(listener).not.toHaveBeenCalled()
  })

  it('clear removes all entries', () => {
    logBuffer.push({ timestamp: new Date(), message: 'a' })
    logBuffer.push({ timestamp: new Date(), message: 'b' })
    logBuffer.clear()
    expect(logBuffer.getEntries()).toHaveLength(0)
  })
})
