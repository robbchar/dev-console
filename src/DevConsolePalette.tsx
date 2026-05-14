import { useEffect, useRef } from 'react'
import type { Dispatch } from 'react'
import type { DevCommand } from './registry'
import type { Action } from './types'

type Props = {
  commands: DevCommand[]
  query: string
  selectedIndex: number
  dispatch: Dispatch<Action>
}

export function DevConsolePalette({ commands, query, selectedIndex, dispatch }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)

  const filtered = commands.filter((c) =>
    c.name.toLowerCase().includes(query.toLowerCase()),
  )

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (selectedIndex < filtered.length - 1) {
        dispatch({ type: 'SELECT_INDEX', index: selectedIndex + 1 })
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      if (selectedIndex > 0) {
        dispatch({ type: 'SELECT_INDEX', index: selectedIndex - 1 })
      }
    } else if (e.key === 'Enter') {
      const cmd = filtered[selectedIndex]
      if (cmd) dispatch({ type: 'ACTIVATE_COMMAND', command: cmd })
    } else if (e.key === 'Escape') {
      dispatch({ type: 'CLOSE_PALETTE' })
    }
  }

  return (
    <>
      <div
        className="dev-console-palette-backdrop"
        onMouseDown={() => dispatch({ type: 'CLOSE_PALETTE' })}
      />
      <div className="dev-console-palette" role="dialog" aria-label="Dev console">
        <input
          ref={inputRef}
          className="dev-console-palette__input"
          value={query}
          placeholder="Type a command…"
          onChange={(e) => dispatch({ type: 'SET_QUERY', query: e.target.value })}
          onKeyDown={handleKeyDown}
          aria-label="Command search"
        />
        {filtered.length === 0 ? (
          <div className="dev-console-palette__empty">No commands match &ldquo;{query}&rdquo;</div>
        ) : (
          <ul className="dev-console-palette__list" role="listbox">
            {filtered.map((cmd, i) => (
              <li key={cmd.name} role="option" aria-selected={i === selectedIndex}>
                <button
                  className={`dev-console-palette__item${i === selectedIndex ? ' dev-console-palette__item--active' : ''}`}
                  onMouseDown={() => dispatch({ type: 'ACTIVATE_COMMAND', command: cmd })}
                >
                  <span className="dev-console-palette__name">{cmd.name}</span>
                  {cmd.description && (
                    <span className="dev-console-palette__description">{cmd.description}</span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  )
}
