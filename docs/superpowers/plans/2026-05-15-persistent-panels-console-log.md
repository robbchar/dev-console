# Persistent Panels & Console Capture Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add per-command persistent panels (no backdrop, left/right dock toggle, survives Escape) and automatically capture `console.log/warn/error` into the dev log with coloured level badges.

**Architecture:** `persistent?: boolean` on `DevCommand` controls whether `DevConsolePanel` renders a blocking backdrop + Escape listener or a floating, dockable panel. `DevConsoleInner` patches the three console methods on mount and restores them on unmount. `LogEntry` gains a required `level` field rendered as a coloured badge in `LogPanel`.

**Tech Stack:** React 19, TypeScript 5, Vite 6, Vitest + React Testing Library, Yarn Berry

---

## Branch Setup

All work on a new branch cut from the existing feature branch:

```bash
git checkout feat/dev-console-library
git checkout -b feat/persistent-panels-console-log
```

---

## File Map

| File | Change |
|------|--------|
| `src/logBuffer.ts` | Add required `level: 'log' \| 'warn' \| 'error'` to `LogEntry` |
| `src/logBuffer.test.ts` | Update all `push()` calls to include `level`; add level assertion |
| `src/useDevLog.ts` | Pass `level: 'log'` in `logBuffer.push()` call |
| `src/useDevLog.test.ts` | Assert `level: 'log'` on pushed entry |
| `src/registry.ts` | Add `persistent?: boolean` to `DevCommand` |
| `src/registry.test.ts` | Add test: `mergeCommands` preserves `persistent` flag |
| `src/DevConsoleInner.tsx` | Set `persistent: true` on builtin `log` command; add console-patching `useEffect` |
| `src/DevConsoleInner.test.tsx` | New — test console patching and restore |
| `src/DevConsolePanel.tsx` | Conditional backdrop, Escape listener, dock toggle based on `command.persistent` |
| `src/DevConsolePanel.test.tsx` | New — test persistent vs non-persistent rendering |
| `src/styles/base.css` | Add `--left`/`--right` panel variants, dock button styles, level badge styles |
| `src/panels/LogPanel.tsx` | Render level badge per entry; update empty-state text |
| `src/panels/LogPanel.test.tsx` | New — test level badge rendering |
| `README.md` | Document `persistent` flag and console capture |

---

### Task 1: Add `level` to `LogEntry` and fix all push call-sites in tests

**Files:**
- Modify: `src/logBuffer.ts`
- Modify: `src/logBuffer.test.ts`

- [ ] **Step 1: Write a failing test for level storage**

Add to the end of the `describe('logBuffer')` block in `src/logBuffer.test.ts`:

```ts
it('push stores the level field', () => {
  logBuffer.push({ timestamp: new Date(), message: 'ping', level: 'warn' })
  expect(logBuffer.getEntries()[0].level).toBe('warn')
})
```

- [ ] **Step 2: Run the test to see it fail**

```bash
yarn test --run src/logBuffer.test.ts
```

Expected: TypeScript error — `level` is not in `LogEntry` yet.

- [ ] **Step 3: Update `LogEntry` to require `level`**

Replace `src/logBuffer.ts` entirely:

```ts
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
```

- [ ] **Step 4: Update all existing `push()` calls in `src/logBuffer.test.ts` to include `level`**

Replace the entire file:

```ts
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { logBuffer } from './logBuffer'

beforeEach(() => {
  logBuffer.clear()
})

describe('logBuffer', () => {
  it('starts empty', () => {
    expect(logBuffer.getEntries()).toHaveLength(0)
  })

  it('push appends an entry', () => {
    logBuffer.push({ timestamp: new Date(), message: 'hello', level: 'log' })
    expect(logBuffer.getEntries()).toHaveLength(1)
    expect(logBuffer.getEntries()[0].message).toBe('hello')
  })

  it('push stores optional data payload', () => {
    logBuffer.push({ timestamp: new Date(), message: 'test', data: { x: 1 }, level: 'log' })
    expect(logBuffer.getEntries()[0].data).toEqual({ x: 1 })
  })

  it('push stores the level field', () => {
    logBuffer.push({ timestamp: new Date(), message: 'ping', level: 'warn' })
    expect(logBuffer.getEntries()[0].level).toBe('warn')
  })

  it('subscribe fires listener on push', () => {
    const listener = vi.fn()
    const unsub = logBuffer.subscribe(listener)
    logBuffer.push({ timestamp: new Date(), message: 'ping', level: 'log' })
    expect(listener).toHaveBeenCalledTimes(1)
    unsub()
  })

  it('subscribe returns unsubscribe function that stops notifications', () => {
    const listener = vi.fn()
    const unsub = logBuffer.subscribe(listener)
    unsub()
    logBuffer.push({ timestamp: new Date(), message: 'silent', level: 'log' })
    expect(listener).not.toHaveBeenCalled()
  })

  it('clear removes all entries', () => {
    logBuffer.push({ timestamp: new Date(), message: 'a', level: 'log' })
    logBuffer.push({ timestamp: new Date(), message: 'b', level: 'error' })
    logBuffer.clear()
    expect(logBuffer.getEntries()).toHaveLength(0)
  })
})
```

- [ ] **Step 5: Run tests**

```bash
yarn test --run src/logBuffer.test.ts
```

Expected: 7 tests pass. (TypeScript will catch remaining call-sites in other files in later tasks.)

- [ ] **Step 6: Commit**

```bash
git add src/logBuffer.ts src/logBuffer.test.ts
git commit -m "feat: add required level field to LogEntry"
```

---

### Task 2: Update `useDevLog` to pass `level: 'log'`

**Files:**
- Modify: `src/useDevLog.ts`
- Modify: `src/useDevLog.test.ts`

- [ ] **Step 1: Add a failing assertion to the existing "pushes to log buffer" test**

In `src/useDevLog.test.ts`, update the `'pushes to log buffer when enabled'` test to also assert the level:

```ts
it('pushes to log buffer when enabled', () => {
  mockIsDevEnabled.mockReturnValue(true)
  const { result } = renderHook(() => useDevLog())
  act(() => result.current.log('hello', { userId: 42 }))
  expect(logBuffer.getEntries()).toHaveLength(1)
  expect(logBuffer.getEntries()[0].message).toBe('hello')
  expect(logBuffer.getEntries()[0].data).toEqual({ userId: 42 })
  expect(logBuffer.getEntries()[0].level).toBe('log')
})
```

- [ ] **Step 2: Run to see it fail**

```bash
yarn test --run src/useDevLog.test.ts
```

Expected: FAIL — `level` is `undefined` (TypeScript will also error on the push call).

- [ ] **Step 3: Update `useDevLog.ts` to include `level`**

Replace `src/useDevLog.ts`:

```ts
import { useCallback } from 'react'
import { logBuffer } from './logBuffer'
import { isDevEnabled } from './env'

type LogFn = (message: string, data?: unknown) => void

export function useDevLog(): { log: LogFn } {
  const enabled = isDevEnabled()

  const log = useCallback<LogFn>(
    (message, data) => {
      if (enabled) {
        logBuffer.push({ timestamp: new Date(), message, data, level: 'log' })
      }
    },
    [enabled],
  )

  return { log }
}
```

- [ ] **Step 4: Run tests**

```bash
yarn test --run src/useDevLog.test.ts
```

Expected: 4 tests pass.

- [ ] **Step 5: Commit**

```bash
git add src/useDevLog.ts src/useDevLog.test.ts
git commit -m "feat: pass level: log from useDevLog to logBuffer"
```

---

### Task 3: Add `persistent` to `DevCommand`

**Files:**
- Modify: `src/registry.ts`
- Modify: `src/registry.test.ts`

- [ ] **Step 1: Write a failing test**

Add to `src/registry.test.ts` inside the `describe` block:

```ts
it('mergeCommands preserves persistent flag on consumer commands', () => {
  const builtins: DevCommand[] = [{ name: 'log', panel: () => null, persistent: true }]
  const consumer: DevCommand[] = [{ name: 'state', panel: () => null, persistent: true }]
  const result = mergeCommands(builtins, consumer)
  expect(result.find((c) => c.name === 'state')?.persistent).toBe(true)
})
```

- [ ] **Step 2: Run to see it fail**

```bash
yarn test --run src/registry.test.ts
```

Expected: TypeScript error — `persistent` not on `DevCommand`.

- [ ] **Step 3: Add `persistent` to `DevCommand`**

Replace `src/registry.ts`:

```ts
import type { ComponentType } from 'react'

export type DevCommand = {
  name: string
  description?: string
  panel: ComponentType<object>
  persistent?: boolean
}

export function mergeCommands(
  builtins: DevCommand[],
  consumer: DevCommand[],
): DevCommand[] {
  const builtinNames = new Set(builtins.map((c) => c.name))
  const filtered = consumer.filter((c) => !builtinNames.has(c.name))
  return [...builtins, ...filtered]
}
```

- [ ] **Step 4: Run tests**

```bash
yarn test --run src/registry.test.ts
```

Expected: 5 tests pass.

- [ ] **Step 5: Commit**

```bash
git add src/registry.ts src/registry.test.ts
git commit -m "feat: add optional persistent flag to DevCommand"
```

---

### Task 4: Console patching in `DevConsoleInner` + mark `/log` builtin as persistent

**Files:**
- Modify: `src/DevConsoleInner.tsx`
- Create: `src/DevConsoleInner.test.tsx`

- [ ] **Step 1: Write failing tests for console patching**

Create `src/DevConsoleInner.test.tsx`:

```tsx
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { render } from '@testing-library/react'
import { logBuffer } from './logBuffer'
import DevConsoleInner from './DevConsoleInner'

function renderInner() {
  return render(
    <DevConsoleInner commands={[]}>
      <div />
    </DevConsoleInner>,
  )
}

describe('DevConsoleInner console patching', () => {
  beforeEach(() => logBuffer.clear())

  it('forwards console.log to logBuffer with level log', () => {
    const { unmount } = renderInner()
    logBuffer.clear()
    console.log('test message')
    expect(logBuffer.getEntries().some((e) => e.message === 'test message' && e.level === 'log')).toBe(true)
    unmount()
  })

  it('forwards console.warn to logBuffer with level warn', () => {
    const { unmount } = renderInner()
    logBuffer.clear()
    console.warn('careful')
    expect(logBuffer.getEntries().some((e) => e.message === 'careful' && e.level === 'warn')).toBe(true)
    unmount()
  })

  it('forwards console.error to logBuffer with level error', () => {
    const { unmount } = renderInner()
    logBuffer.clear()
    console.error('oops')
    expect(logBuffer.getEntries().some((e) => e.message === 'oops' && e.level === 'error')).toBe(true)
    unmount()
  })

  it('restores console.log on unmount', () => {
    const original = console.log
    const { unmount } = renderInner()
    expect(console.log).not.toBe(original)
    unmount()
    expect(console.log).toBe(original)
  })

  it('restores console.warn on unmount', () => {
    const original = console.warn
    const { unmount } = renderInner()
    unmount()
    expect(console.warn).toBe(original)
  })

  it('restores console.error on unmount', () => {
    const original = console.error
    const { unmount } = renderInner()
    unmount()
    expect(console.error).toBe(original)
  })

  it('still calls the original console.log', () => {
    const calls: unknown[][] = []
    const original = console.log
    console.log = (...args: unknown[]) => { calls.push(args) }
    const { unmount } = renderInner()
    logBuffer.clear()
    console.log('hello')
    expect(calls.some((c) => c[0] === 'hello')).toBe(true)
    unmount()
    console.log = original
  })

  it('formats multiple args as space-joined string', () => {
    const { unmount } = renderInner()
    logBuffer.clear()
    console.log('count:', 42)
    expect(
      logBuffer.getEntries().some((e) => e.message === 'count: 42'),
    ).toBe(true)
    unmount()
  })
})
```

- [ ] **Step 2: Run to see them fail**

```bash
yarn test --run src/DevConsoleInner.test.tsx
```

Expected: FAIL — console is not patched yet.

- [ ] **Step 3: Update `DevConsoleInner.tsx`**

Replace `src/DevConsoleInner.tsx`:

```tsx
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
```

- [ ] **Step 4: Run tests**

```bash
yarn test --run src/DevConsoleInner.test.tsx
```

Expected: 8 tests pass.

- [ ] **Step 5: Run full suite to confirm no regressions**

```bash
yarn test --run
```

Expected: all tests pass.

- [ ] **Step 6: Commit**

```bash
git add src/DevConsoleInner.tsx src/DevConsoleInner.test.tsx
git commit -m "feat: patch console.log/warn/error in dev, mark /log builtin as persistent"
```

---

### Task 5: Update `DevConsolePanel` for persistent behavior

**Files:**
- Modify: `src/DevConsolePanel.tsx`
- Create: `src/DevConsolePanel.test.tsx`

- [ ] **Step 1: Write failing tests**

Create `src/DevConsolePanel.test.tsx`:

```tsx
import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import type { DevCommand } from './registry'
import { DevConsolePanel } from './DevConsolePanel'

const makeCommand = (overrides?: Partial<DevCommand>): DevCommand => ({
  name: 'test',
  panel: () => <div>panel content</div>,
  ...overrides,
})

describe('DevConsolePanel — non-persistent (default)', () => {
  it('renders a backdrop', () => {
    render(<DevConsolePanel command={makeCommand()} dispatch={vi.fn()} />)
    expect(document.querySelector('.dev-console-panel-backdrop')).toBeInTheDocument()
  })

  it('dispatches CLOSE_PANEL on Escape', () => {
    const dispatch = vi.fn()
    render(<DevConsolePanel command={makeCommand()} dispatch={dispatch} />)
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(dispatch).toHaveBeenCalledWith({ type: 'CLOSE_PANEL' })
  })

  it('dispatches CLOSE_PANEL when backdrop is clicked', () => {
    const dispatch = vi.fn()
    render(<DevConsolePanel command={makeCommand()} dispatch={dispatch} />)
    fireEvent.mouseDown(document.querySelector('.dev-console-panel-backdrop')!)
    expect(dispatch).toHaveBeenCalledWith({ type: 'CLOSE_PANEL' })
  })

  it('dispatches CLOSE_PANEL when close button is clicked', () => {
    const dispatch = vi.fn()
    render(<DevConsolePanel command={makeCommand()} dispatch={dispatch} />)
    fireEvent.click(screen.getByRole('button', { name: /close panel/i }))
    expect(dispatch).toHaveBeenCalledWith({ type: 'CLOSE_PANEL' })
  })

  it('does not show a dock toggle button', () => {
    render(<DevConsolePanel command={makeCommand()} dispatch={vi.fn()} />)
    expect(screen.queryByRole('button', { name: /move panel/i })).not.toBeInTheDocument()
  })
})

describe('DevConsolePanel — persistent', () => {
  it('does not render a backdrop', () => {
    render(<DevConsolePanel command={makeCommand({ persistent: true })} dispatch={vi.fn()} />)
    expect(document.querySelector('.dev-console-panel-backdrop')).not.toBeInTheDocument()
  })

  it('does not dispatch CLOSE_PANEL on Escape', () => {
    const dispatch = vi.fn()
    render(<DevConsolePanel command={makeCommand({ persistent: true })} dispatch={dispatch} />)
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(dispatch).not.toHaveBeenCalledWith({ type: 'CLOSE_PANEL' })
  })

  it('dispatches CLOSE_PANEL when close button is clicked', () => {
    const dispatch = vi.fn()
    render(<DevConsolePanel command={makeCommand({ persistent: true })} dispatch={dispatch} />)
    fireEvent.click(screen.getByRole('button', { name: /close panel/i }))
    expect(dispatch).toHaveBeenCalledWith({ type: 'CLOSE_PANEL' })
  })

  it('shows a dock toggle button', () => {
    render(<DevConsolePanel command={makeCommand({ persistent: true })} dispatch={vi.fn()} />)
    expect(screen.getByRole('button', { name: /move panel to left/i })).toBeInTheDocument()
  })

  it('panel starts docked to the right', () => {
    render(<DevConsolePanel command={makeCommand({ persistent: true })} dispatch={vi.fn()} />)
    expect(document.querySelector('.dev-console-panel--right')).toBeInTheDocument()
  })

  it('dock toggle moves panel to left', () => {
    render(<DevConsolePanel command={makeCommand({ persistent: true })} dispatch={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: /move panel to left/i }))
    expect(document.querySelector('.dev-console-panel--left')).toBeInTheDocument()
    expect(document.querySelector('.dev-console-panel--right')).not.toBeInTheDocument()
  })

  it('dock toggle button label updates after toggle', () => {
    render(<DevConsolePanel command={makeCommand({ persistent: true })} dispatch={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: /move panel to left/i }))
    expect(screen.getByRole('button', { name: /move panel to right/i })).toBeInTheDocument()
  })
})
```

- [ ] **Step 2: Run to see them fail**

```bash
yarn test --run src/DevConsolePanel.test.tsx
```

Expected: FAIL — persistent behavior not implemented yet.

- [ ] **Step 3: Update `DevConsolePanel.tsx`**

Replace `src/DevConsolePanel.tsx`:

```tsx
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
```

- [ ] **Step 4: Run tests**

```bash
yarn test --run src/DevConsolePanel.test.tsx
```

Expected: 12 tests pass.

- [ ] **Step 5: Run full suite**

```bash
yarn test --run
```

Expected: all tests pass.

- [ ] **Step 6: Commit**

```bash
git add src/DevConsolePanel.tsx src/DevConsolePanel.test.tsx
git commit -m "feat: persistent panels with dock toggle, conditional backdrop and Escape"
```

---

### Task 6: CSS — persistent panel variants and log level badges

**Files:**
- Modify: `src/styles/base.css`

There are no new tests for CSS (visual). The panel class changes (`--left`/`--right`) are already covered by Task 5 tests.

- [ ] **Step 1: Update `src/styles/base.css`**

Replace the entire file:

```css
.dev-console-root {
  --dc-bg: #1e1e1e;
  --dc-border: #3e3e3e;
  --dc-text: #d4d4d4;
  --dc-text-muted: #858585;
  --dc-accent: #264f78;
  --dc-overlay: rgba(0, 0, 0, 0.6);
  --dc-radius: 6px;
  --dc-font: ui-monospace, 'Cascadia Code', 'Source Code Pro', monospace;
}

/* ── Palette ─────────────────────────────────────────── */

.dev-console-palette-backdrop {
  position: fixed;
  inset: 0;
  z-index: 9998;
}

.dev-console-palette {
  position: fixed;
  top: 20%;
  left: 50%;
  transform: translateX(-50%);
  width: 560px;
  max-width: calc(100vw - 32px);
  background: var(--dc-bg);
  border: 1px solid var(--dc-border);
  border-radius: var(--dc-radius);
  font-family: var(--dc-font);
  color: var(--dc-text);
  z-index: 9999;
  box-shadow: 0 16px 70px rgba(0, 0, 0, 0.5);
  overflow: hidden;
}

.dev-console-palette__input {
  width: 100%;
  padding: 12px 16px;
  background: transparent;
  border: none;
  border-bottom: 1px solid var(--dc-border);
  color: var(--dc-text);
  font-family: var(--dc-font);
  font-size: 14px;
  outline: none;
  box-sizing: border-box;
}

.dev-console-palette__input::placeholder {
  color: var(--dc-text-muted);
}

.dev-console-palette__list {
  list-style: none;
  margin: 0;
  padding: 4px 0;
  max-height: 320px;
  overflow-y: auto;
}

.dev-console-palette__item {
  display: flex;
  flex-direction: column;
  padding: 8px 16px;
  cursor: pointer;
  gap: 2px;
}

.dev-console-palette__item:hover,
.dev-console-palette__item--active {
  background: var(--dc-accent);
}

.dev-console-palette__name {
  font-size: 13px;
  color: var(--dc-text);
}

.dev-console-palette__description {
  font-size: 11px;
  color: var(--dc-text-muted);
}

.dev-console-palette__empty {
  padding: 12px 16px;
  font-size: 13px;
  color: var(--dc-text-muted);
}

/* ── Panel ───────────────────────────────────────────── */

.dev-console-panel-backdrop {
  position: fixed;
  inset: 0;
  background: var(--dc-overlay);
  z-index: 9998;
}

.dev-console-panel {
  position: fixed;
  top: 0;
  bottom: 0;
  width: 640px;
  max-width: 100vw;
  background: var(--dc-bg);
  font-family: var(--dc-font);
  color: var(--dc-text);
  z-index: 9999;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.dev-console-panel--right {
  right: 0;
  border-left: 1px solid var(--dc-border);
}

.dev-console-panel--left {
  left: 0;
  border-right: 1px solid var(--dc-border);
}

.dev-console-panel__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  border-bottom: 1px solid var(--dc-border);
  flex-shrink: 0;
}

.dev-console-panel__title {
  font-size: 13px;
  color: var(--dc-text);
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.dev-console-panel__header-actions {
  display: flex;
  align-items: center;
  gap: 4px;
}

.dev-console-panel__dock {
  background: none;
  border: none;
  color: var(--dc-text-muted);
  cursor: pointer;
  font-size: 16px;
  padding: 0 4px;
  line-height: 1;
}

.dev-console-panel__dock:hover {
  color: var(--dc-text);
}

.dev-console-panel__close {
  background: none;
  border: none;
  color: var(--dc-text-muted);
  cursor: pointer;
  font-size: 18px;
  padding: 0 4px;
  line-height: 1;
}

.dev-console-panel__close:hover {
  color: var(--dc-text);
}

.dev-console-panel__content {
  flex: 1;
  overflow-y: auto;
  padding: 0;
}

/* ── Log Panel ───────────────────────────────────────── */

.dev-console-log-panel__empty {
  padding: 16px;
  font-size: 13px;
  color: var(--dc-text-muted);
}

.dev-console-log-entry {
  padding: 8px 16px;
  border-bottom: 1px solid var(--dc-border);
  font-size: 12px;
}

.dev-console-log-entry__meta {
  display: flex;
  gap: 8px;
  align-items: baseline;
  margin-bottom: 2px;
}

.dev-console-log-entry__timestamp {
  color: var(--dc-text-muted);
  flex-shrink: 0;
}

.dev-console-log-entry__level {
  font-size: 10px;
  font-weight: 600;
  padding: 1px 5px;
  border-radius: 3px;
  flex-shrink: 0;
  text-transform: uppercase;
}

.dev-console-log-entry__level--log {
  background: var(--dc-border);
  color: var(--dc-text-muted);
}

.dev-console-log-entry__level--warn {
  background: rgba(255, 200, 0, 0.15);
  color: #e5c07b;
}

.dev-console-log-entry__level--error {
  background: rgba(224, 108, 117, 0.2);
  color: #e06c75;
}

.dev-console-log-entry__message {
  color: var(--dc-text);
}

.dev-console-log-entry__data {
  color: var(--dc-text-muted);
  margin-top: 4px;
  white-space: pre-wrap;
  word-break: break-all;
}

/* ── Env Panel ───────────────────────────────────────── */

.dev-console-env-panel {
  padding: 8px 0;
}

.dev-console-env-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}

.dev-console-env-table th {
  text-align: left;
  padding: 6px 16px;
  color: var(--dc-text-muted);
  font-weight: normal;
  border-bottom: 1px solid var(--dc-border);
  position: sticky;
  top: 0;
  background: var(--dc-bg);
}

.dev-console-env-table td {
  padding: 6px 16px;
  border-bottom: 1px solid var(--dc-border);
  vertical-align: top;
}

.dev-console-env-table td:first-child {
  color: var(--dc-text-muted);
  width: 40%;
  word-break: break-all;
}

.dev-console-env-table td:last-child {
  color: var(--dc-text);
  word-break: break-all;
}
```

- [ ] **Step 2: Run full suite to confirm nothing broken**

```bash
yarn test --run
```

Expected: all tests pass.

- [ ] **Step 3: Commit**

```bash
git add src/styles/base.css
git commit -m "feat: add panel left/right variants, dock button, and log level badge styles"
```

---

### Task 7: Level badges in `LogPanel`

**Files:**
- Modify: `src/panels/LogPanel.tsx`
- Create: `src/panels/LogPanel.test.tsx`

- [ ] **Step 1: Write failing tests**

Create `src/panels/LogPanel.test.tsx`:

```tsx
import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { logBuffer } from '../logBuffer'
import { LogPanel } from './LogPanel'

describe('LogPanel', () => {
  beforeEach(() => logBuffer.clear())

  it('shows empty message when no entries', () => {
    render(<LogPanel />)
    expect(screen.getByText(/no log entries/i)).toBeInTheDocument()
  })

  it('empty message mentions console.log', () => {
    render(<LogPanel />)
    expect(screen.getByText(/console\.log/i)).toBeInTheDocument()
  })

  it('renders entry message', () => {
    logBuffer.push({ timestamp: new Date(), message: 'hello world', level: 'log' })
    render(<LogPanel />)
    expect(screen.getByText('hello world')).toBeInTheDocument()
  })

  it('renders a log-level badge', () => {
    logBuffer.push({ timestamp: new Date(), message: 'info', level: 'log' })
    render(<LogPanel />)
    const badge = screen.getByText('log')
    expect(badge).toHaveClass('dev-console-log-entry__level--log')
  })

  it('renders a warn-level badge with warn class', () => {
    logBuffer.push({ timestamp: new Date(), message: 'careful', level: 'warn' })
    render(<LogPanel />)
    const badge = screen.getByText('warn')
    expect(badge).toHaveClass('dev-console-log-entry__level--warn')
  })

  it('renders an error-level badge with error class', () => {
    logBuffer.push({ timestamp: new Date(), message: 'boom', level: 'error' })
    render(<LogPanel />)
    const badge = screen.getByText('error')
    expect(badge).toHaveClass('dev-console-log-entry__level--error')
  })

  it('renders multiple entries', () => {
    logBuffer.push({ timestamp: new Date(), message: 'first', level: 'log' })
    logBuffer.push({ timestamp: new Date(), message: 'second', level: 'warn' })
    render(<LogPanel />)
    expect(screen.getByText('first')).toBeInTheDocument()
    expect(screen.getByText('second')).toBeInTheDocument()
  })
})
```

- [ ] **Step 2: Run to see them fail**

```bash
yarn test --run src/panels/LogPanel.test.tsx
```

Expected: FAIL — no level badge rendered, empty message doesn't mention console.log.

- [ ] **Step 3: Update `LogPanel.tsx`**

Replace `src/panels/LogPanel.tsx`:

```tsx
import { useState, useEffect, useRef } from 'react'
import { logBuffer } from '../logBuffer'
import type { LogEntry } from '../logBuffer'

export function LogPanel() {
  const [entries, setEntries] = useState<readonly LogEntry[]>(logBuffer.getEntries())
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const unsub = logBuffer.subscribe(() => {
      setEntries(logBuffer.getEntries())
    })
    // Sync entries that arrived between initial render and subscription
    setEntries(logBuffer.getEntries())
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
```

- [ ] **Step 4: Run tests**

```bash
yarn test --run src/panels/LogPanel.test.tsx
```

Expected: 7 tests pass.

- [ ] **Step 5: Run full suite**

```bash
yarn test --run
```

Expected: all tests pass.

- [ ] **Step 6: Typecheck**

```bash
yarn typecheck
```

Expected: zero errors.

- [ ] **Step 7: Commit**

```bash
git add src/panels/LogPanel.tsx src/panels/LogPanel.test.tsx
git commit -m "feat: render level badges in LogPanel, update empty state text"
```

---

### Task 8: Update README

**Files:**
- Modify: `README.md`

- [ ] **Step 1: Add `persistent` flag documentation after the "Registering custom commands" section**

In `README.md`, after the existing custom commands section, add:

```markdown
## Persistent panels

By default, panels close on Escape and backdrop click. Set `persistent: true` on a command to keep the panel open — the app remains interactive behind it, and a left/right dock toggle appears in the panel header.

```tsx
const commands: DevCommand[] = [
  { name: 'state', description: 'App state', panel: StatePanel, persistent: true },
]
```

The built-in `/log` command is persistent by default. `/env` is not.
```

- [ ] **Step 2: Add console capture section after the "Logging from anywhere" section**

After the `useDevLog` section, add:

```markdown
## Console capture

In dev mode, `console.log`, `console.warn`, and `console.error` are automatically captured and forwarded to the `/log` panel alongside `useDevLog()` entries. Each entry shows a coloured level badge (`log` / `warn` / `error`). The original console methods still work normally — capture is purely additive.
```

- [ ] **Step 3: Run full suite one last time**

```bash
yarn test --run
```

Expected: all tests pass.

- [ ] **Step 4: Commit**

```bash
git add README.md
git commit -m "docs: document persistent flag and console capture"
```

---

## Done

At this point all tasks are complete. The implementer should report:
- Total test count and pass rate
- Output of `yarn typecheck`
- The list of commits on the branch
