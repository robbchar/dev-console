const fakeState = {
  user: { id: 42, name: 'Alice', role: 'admin' },
  featureFlags: { newDashboard: true, betaExport: false },
  session: { startedAt: new Date().toISOString(), requestCount: 7 },
}

export function StatePanel() {
  return (
    <pre
      style={{
        padding: '16px',
        margin: 0,
        fontSize: '12px',
        color: 'var(--dc-text)',
        whiteSpace: 'pre-wrap',
        wordBreak: 'break-all',
      }}
    >
      {JSON.stringify(fakeState, null, 2)}
    </pre>
  )
}
