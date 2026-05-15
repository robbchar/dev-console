import { useEffect } from 'react'
import { DevConsoleProvider, useDevLog } from 'dev-console'
import type { DevCommand } from 'dev-console'
import { StatePanel } from './dev/StatePanel'

const commands: DevCommand[] = [
  {
    name: 'state',
    description: 'Inspect current app state',
    panel: StatePanel,
  },
]

function AppContent() {
  const { log } = useDevLog()

  useEffect(() => {
    log('App mounted')
    log('User loaded', { id: 42, name: 'Alice' })
    log('Feature flags fetched', { newDashboard: true, betaExport: false })
  }, [log])

  return (
    <div
      style={{
        fontFamily: 'system-ui, sans-serif',
        maxWidth: 640,
        margin: '80px auto',
        padding: '0 24px',
      }}
    >
      <h1>dev-console example</h1>
      <p>
        Press <kbd>/</kbd> to open the command palette.
      </p>
      <ul>
        <li>
          <code>/log</code> — view log entries written on mount
        </li>
        <li>
          <code>/env</code> — inspect Vite environment variables
        </li>
        <li>
          <code>/state</code> — consumer-defined panel with fake app state
        </li>
      </ul>
    </div>
  )
}

export function App() {
  return (
    <DevConsoleProvider commands={commands}>
      <AppContent />
    </DevConsoleProvider>
  )
}
