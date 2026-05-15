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

  const safeIndex = Math.min(selectedIndex, Math.max(0, filtered.length - 1))

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (safeIndex < filtered.length - 1) {
        dispatch({ type: 'SELECT_INDEX', index: safeIndex + 1 })
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      if (safeIndex > 0) {
        dispatch({ type: 'SELECT_INDEX', index: safeIndex - 1 })
      }
    } else if (e.key === 'Enter') {
      const cmd = filtered[safeIndex]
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
      <div
        className="dev-console-palette"
        role="dialog"
        aria-label="Dev command palette"
        aria-modal="true"
      >
        <input
          ref={inputRef}
          className="dev-console-palette__input"
          role="combobox"
          aria-expanded={filtered.length > 0}
          aria-haspopup="listbox"
          aria-controls="dc-palette-listbox"
          aria-activedescendant={filtered.length > 0 ? `dc-palette-option-${safeIndex}` : undefined}
          value={query}
          placeholder="Type a command…"
          onChange={(e) => dispatch({ type: 'SET_QUERY', query: e.target.value })}
          onKeyDown={handleKeyDown}
          aria-label="Command search"
        />
        {filtered.length === 0 ? (
          <div className="dev-console-palette__empty">No commands match &ldquo;{query}&rdquo;</div>
        ) : (
          <ul
            className="dev-console-palette__list"
            role="listbox"
            id="dc-palette-listbox"
            aria-label="Commands"
          >
            {filtered.map((cmd, i) => (
              <li
                key={cmd.name}
                id={`dc-palette-option-${i}`}
                role="option"
                aria-selected={i === safeIndex}
                className={`dev-console-palette__item${i === safeIndex ? ' dev-console-palette__item--active' : ''}`}
                onMouseDown={() => dispatch({ type: 'ACTIVATE_COMMAND', command: cmd })}
              >
                <span className="dev-console-palette__name">{cmd.name}</span>
                {cmd.description && (
                  <span className="dev-console-palette__description">{cmd.description}</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  )
}
