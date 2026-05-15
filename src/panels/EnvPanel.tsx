export function EnvPanel() {
  const env = import.meta.env as Record<string, unknown>
  const entries = Object.entries(env).sort(([a], [b]) => a.localeCompare(b))

  return (
    <div className="dev-console-env-panel">
      <table className="dev-console-env-table">
        <thead>
          <tr>
            <th>Key</th>
            <th>Value</th>
          </tr>
        </thead>
        <tbody>
          {entries.map(([key, value]) => (
            <tr key={key}>
              <td>{key}</td>
              <td>{String(value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
