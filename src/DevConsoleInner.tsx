import { useReducer, useEffect } from 'react'
import type { ReactNode } from 'react'
import { mergeCommands } from './registry'
import type { DevCommand } from './registry'
import type { State, Action } from './types'
import { DevConsolePalette } from './DevConsolePalette'
import { DevConsolePanel } from './DevConsolePanel'
import { LogPanel } from './panels/LogPanel'
import { EnvPanel } from './panels/EnvPanel'
import { logBuffer } from './logBuffer'
import rawStyles from './styles/base.css?raw'

const builtinCommands: DevCommand[] = [
  { name: 'log', description: 'View dev log entries', panel: LogPanel, persistent: true },
  { name: 'env', description: 'Inspect environment variables', panel: EnvPanel },
]

const initialState: State = {
  paletteOpen: false,
  query: '',
  selectedIndex: 0,
  activeCommand: null,
}

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'OPEN_PALETTE':
      if (state.paletteOpen) return state
      return { ...state, paletteOpen: true, query: '', selectedIndex: 0 }
    case 'CLOSE_PALETTE':
      return { ...state, paletteOpen: false, query: '', selectedIndex: 0 }
    case 'SET_QUERY':
      return { ...state, query: action.query, selectedIndex: 0 }
    case 'SELECT_INDEX':
      return { ...state, selectedIndex: action.index }
    case 'ACTIVATE_COMMAND':
      return { ...state, paletteOpen: false, query: '', activeCommand: action.command }
    case 'CLOSE_PANEL':
      return { ...state, activeCommand: null }
    default: {
      const _exhaustive: never = action
      return _exhaustive
    }
  }
}

type Props = {
  commands: DevCommand[]
  children: ReactNode
}

export default function DevConsoleInner({ commands, children }: Props) {
  const [state, dispatch] = useReducer(reducer, initialState)
  const allCommands = mergeCommands(builtinCommands, commands)

  useEffect(() => {
    const existing = document.getElementById('dev-console-styles')
    if (!existing) {
      const style = document.createElement('style')
      style.id = 'dev-console-styles'
      style.textContent = rawStyles
      document.head.appendChild(style)
    }
    return () => {
      document.getElementById('dev-console-styles')?.remove()
    }
  }, [])

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === '/') {
        const target = e.target as HTMLElement
        if (
          target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable
        ) {
          return
        }
        e.preventDefault()
        dispatch({ type: 'OPEN_PALETTE' })
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [])

  useEffect(() => {
    const orig = {
      log: console.log,
      warn: console.warn,
      error: console.error,
    }

    function patch(level: 'log' | 'warn' | 'error') {
      return (...args: unknown[]) => {
        orig[level].apply(console, args)
        logBuffer.push({
          timestamp: new Date(),
          message: args
            .map((a) => (typeof a === 'string' ? a : JSON.stringify(a)))
            .join(' '),
          level,
        })
      }
    }

    console.log = patch('log')
    console.warn = patch('warn')
    console.error = patch('error')

    return () => {
      console.log = orig.log
      console.warn = orig.warn
      console.error = orig.error
    }
  }, [])

  return (
    <div className="dev-console-root">
      {children}
      {state.paletteOpen && (
        <DevConsolePalette
          commands={allCommands}
          query={state.query}
          selectedIndex={state.selectedIndex}
          dispatch={dispatch}
        />
      )}
      {state.activeCommand && (
        <DevConsolePanel command={state.activeCommand} dispatch={dispatch} />
      )}
    </div>
  )
}
