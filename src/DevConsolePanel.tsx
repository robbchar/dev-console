import { useEffect } from 'react'
import type { Dispatch } from 'react'
import type { DevCommand } from './registry'
import type { Action } from './types'

type Props = {
  command: DevCommand
  dispatch: Dispatch<Action>
}

export function DevConsolePanel({ command, dispatch }: Props) {
  function close() {
    dispatch({ type: 'CLOSE_PANEL' })
  }

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') close()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [])

  const PanelComponent = command.panel

  return (
    <>
      <div className="dev-console-panel-backdrop" onMouseDown={close} />
      <div
        className="dev-console-panel"
        role="dialog"
        aria-label={`Dev console: ${command.name}`}
        aria-modal="true"
      >
        <div className="dev-console-panel__header">
          <span className="dev-console-panel__title">{command.name}</span>
          <button className="dev-console-panel__close" onClick={close} aria-label="Close panel">
            ✕
          </button>
        </div>
        <div className="dev-console-panel__content">
          <PanelComponent />
        </div>
      </div>
    </>
  )
}
