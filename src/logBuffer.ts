export type LogEntry = {
  timestamp: Date
  message: string
  data?: unknown
  level: 'log' | 'warn' | 'error'
}

type Listener = () => void

const entries: LogEntry[] = []
const listeners = new Set<Listener>()

export const logBuffer = {
  push(entry: LogEntry): void {
    entries.push(entry)
    listeners.forEach((fn) => fn())
  },
  getEntries(): readonly LogEntry[] {
    return entries
  },
  subscribe(fn: Listener): () => void {
    listeners.add(fn)
    return () => listeners.delete(fn)
  },
  clear(): void {
    entries.length = 0
  },
}
