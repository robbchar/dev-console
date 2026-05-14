import { useCallback } from 'react'
import { logBuffer } from './logBuffer'
import { isDevEnabled } from './env'

type LogFn = (message: string, data?: unknown) => void

const noop: LogFn = () => {}

export function useDevLog(): { log: LogFn } {
  const log = useCallback<LogFn>((message, data) => {
    if (isDevEnabled()) {
      logBuffer.push({ timestamp: new Date(), message, data })
    }
  }, [])

  if (!isDevEnabled()) {
    return { log: noop }
  }

  return { log }
}
