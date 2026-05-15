import { useState, useEffect, useRef } from 'react'
import { logBuffer } from '../logBuffer'
import type { LogEntry } from '../logBuffer'

export function LogPanel() {
  const [entries, setEntries] = useState<readonly LogEntry[]>(logBuffer.getEntries())
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const unsub = logBuffer.subscribe(() => {
      setEntries([...logBuffer.getEntries()])
    })
    // Sync entries that arrived between initial render and subscription
    setEntries([...logBuffer.getEntries()])
    return unsub
  }, [])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [entries])

  if (entries.length === 0) {
    return (
      <div className="dev-console-log-panel__empty">
        No log entries yet. Use <code>useDevLog()</code> or{' '}
        <code>console.log/warn/error()</code>.
      </div>
    )
  }

  return (
    <div>
      {entries.map((entry, i) => (
        <div key={i} className="dev-console-log-entry">
          <div className="dev-console-log-entry__meta">
            <span className="dev-console-log-entry__timestamp">
              {entry.timestamp.toLocaleTimeString()}
            </span>
            <span
              className={`dev-console-log-entry__level dev-console-log-entry__level--${entry.level}`}
            >
              {entry.level}
            </span>
            <span className="dev-console-log-entry__message">{entry.message}</span>
          </div>
          {entry.data !== undefined && (
            <pre className="dev-console-log-entry__data">
              {JSON.stringify(entry.data, null, 2)}
            </pre>
          )}
        </div>
      ))}
      <div ref={bottomRef} />
    </div>
  )
}
