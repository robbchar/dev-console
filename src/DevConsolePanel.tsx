import { useState, useEffect } from 'react'
import type { Dispatch } from 'react'
import type { DevCommand } from './registry'
import type { Action } from './types'

type Props = {
  command: DevCommand
  dispatch: Dispatch<Action>
}

export function DevConsolePanel({ command, dispatch }: Props) {
  const persistent = command.persistent === true
  const [side, setSide] = useState<'left' | 'right'>('right')

  useEffect(() => {
    if (persistent) return
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') dispatch({ type: 'CLOSE_PANEL' })
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [dispatch, persistent])

  const PanelComponent = command.panel

  return (
    <>
      {!persistent && (
        <div
          className="dev-console-panel-backdrop"
          onMouseDown={() => dispatch({ type: 'CLOSE_PANEL' })}
        />
      )}
      <div
        className={`dev-console-panel dev-console-panel--${side}`}
        role="dialog"
        aria-label={`Dev console: ${command.name}`}
        aria-modal={persistent ? undefined : 'true'}
      >
        <div className="dev-console-panel__header">
          <span className="dev-console-panel__title">{command.name}</span>
          <div className="dev-console-panel__header-actions">
            {persistent && (
              <button
                className="dev-console-panel__dock"
                onClick={() => setSide((s) => (s === 'right' ? 'left' : 'right'))}
                aria-label={`Move panel to ${side === 'right' ? 'left' : 'right'}`}
              >
                {side === 'right' ? '←' : '→'}
              </button>
            )}
            <button
              className="dev-console-panel__close"
              onClick={() => dispatch({ type: 'CLOSE_PANEL' })}
              aria-label="Close panel"
            >
              ✕
            </button>
          </div>
        </div>
        <div className="dev-console-panel__content">
          <PanelComponent />
        </div>
      </div>
    </>
  )
}
