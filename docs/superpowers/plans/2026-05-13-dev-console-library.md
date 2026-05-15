# dev-console Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a keyboard-triggered command palette React library that is a genuine no-op in production builds.

**Architecture:** `DevConsoleProvider` does a single env check at render time; in dev it `React.lazy`-loads `DevConsoleInner` which owns all state, listeners, CSS injection, and rendering. A module-level log buffer singleton powers `useDevLog` without React context. Built-in commands (`/log`, `/env`) are always merged first; consumer commands with matching names are dropped.

**Tech Stack:** React 19, TypeScript 5, Vite 6 (library mode), Vitest 3, React Testing Library 16, vite-plugin-dts

---

## File Map

| File | Responsibility |
|------|---------------|
| `src/env.ts` | `isDevEnabled()` — single env check, mockable in tests |
| `src/registry.ts` | `DevCommand` type + `mergeCommands()` |
| `src/types.ts` | `State` and `Action` types shared across Inner/Palette/Panel |
| `src/logBuffer.ts` | Module-level singleton: push / subscribe / getEntries / clear |
| `src/useDevLog.ts` | Public hook — no-op in prod, writes to buffer in dev |
| `src/DevConsoleProvider.tsx` | Thin shell: env check + lazy load of Inner |
| `src/DevConsoleInner.tsx` | Full dev console: useReducer state, keydown listener, CSS inject, renders Palette + Panel |
| `src/DevConsolePalette.tsx` | Floating palette UI: filter, keyboard nav, click-outside |
| `src/DevConsolePanel.tsx` | Panel overlay: renders active command's component, Escape/backdrop close |
| `src/panels/LogPanel.tsx` | Built-in: subscribes to logBuffer, renders scrollable entries |
| `src/panels/EnvPanel.tsx` | Built-in: reads `import.meta.env`, renders as table |
| `src/styles/base.css` | All styles with CSS custom properties, scoped to `.dev-console-root` |
| `src/index.ts` | Public exports only |
| `src/test-setup.ts` | `@testing-library/jest-dom` matchers |
| `src/registry.test.ts` | Tests for mergeCommands |
| `src/logBuffer.test.ts` | Tests for push/subscribe/clear |
| `src/useDevLog.test.ts` | Tests for no-op and write behaviour |
| `src/DevConsolePalette.test.tsx` | Tests for filter, keyboard nav, dispatch calls |
| `src/DevConsoleProvider.test.tsx` | Tests for prod no-op and dev render |
| `package.json` | Library config, peer deps, scripts |
| `tsconfig.json` | Strict TS, React JSX, vite/client types |
| `vite.config.ts` | Library mode build + Vitest config |
| `example/package.json` | Example app deps, aliases to `../src` |
| `example/vite.config.ts` | Standard Vite React app with path alias |
| `example/index.html` | App shell |
| `example/src/main.tsx` | React root mount |
| `example/src/App.tsx` | Registers consumer commands, uses `useDevLog` |
| `example/src/dev/StatePanel.tsx` | Consumer-defined panel showing fake app state |

---

## Task 0: Create branch

- [ ] **Step 1: Create and switch to the feature branch**

```bash
git checkout -b feat/dev-console-library
```

Expected: `Switched to a new branch 'feat/dev-console-library'`

---

## Task 1: Package configuration

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `vite.config.ts`
- Create: `src/test-setup.ts`

- [ ] **Step 1: Create `package.json`**

```json
{
  "name": "dev-console",
  "version": "0.1.0",
  "type": "module",
  "main": "./dist/dev-console.cjs.js",
  "module": "./dist/dev-console.es.js",
  "types": "./dist/index.d.ts",
  "exports": {
    ".": {
      "import": "./dist/dev-console.es.js",
      "require": "./dist/dev-console.cjs.js"
    }
  },
  "files": ["dist"],
  "scripts": {
    "build": "vite build",
    "test": "vitest run",
    "test:watch": "vitest",
    "typecheck": "tsc --noEmit"
  },
  "peerDependencies": {
    "react": ">=19.0.0",
    "react-dom": ">=19.0.0"
  },
  "devDependencies": {
    "@testing-library/jest-dom": "^6.6.3",
    "@testing-library/react": "^16.3.0",
    "@testing-library/user-event": "^14.6.1",
    "@types/react": "^19.1.4",
    "@types/react-dom": "^19.1.3",
    "@vitejs/plugin-react": "^4.4.1",
    "jsdom": "^26.1.0",
    "react": "^19.1.0",
    "react-dom": "^19.1.0",
    "typescript": "^5.8.3",
    "vite": "^6.3.5",
    "vite-plugin-dts": "^4.5.4",
    "vitest": "^3.2.1"
  }
}
```

- [ ] **Step 2: Create `tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2020",
    "lib": ["ES2020", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "strict": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true,
    "outDir": "dist",
    "skipLibCheck": true,
    "allowImportingTsExtensions": true,
    "noEmit": true,
    "types": ["vite/client"]
  },
  "include": ["src"],
  "exclude": ["node_modules", "dist", "example"]
}
```

- [ ] **Step 3: Create `vite.config.ts`**

```ts
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import dts from 'vite-plugin-dts'
import { resolve } from 'path'

export default defineConfig({
  plugins: [
    react(),
    dts({ include: ['src'], exclude: ['src/**/*.test.*', 'src/test-setup.ts'] }),
  ],
  build: {
    lib: {
      entry: resolve(__dirname, 'src/index.ts'),
      name: 'DevConsole',
      formats: ['es', 'cjs'],
      fileName: (format) => `dev-console.${format === 'es' ? 'es' : 'cjs'}.js`,
    },
    rollupOptions: {
      external: ['react', 'react-dom', 'react/jsx-runtime'],
      output: {
        globals: {
          react: 'React',
          'react-dom': 'ReactDOM',
          'react/jsx-runtime': 'jsxRuntime',
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test-setup.ts'],
  },
})
```

- [ ] **Step 4: Create `src/test-setup.ts`**

```ts
import '@testing-library/jest-dom'
```

- [ ] **Step 5: Install dependencies**

```bash
yarn install
```

Expected: lock file created, `node_modules/` populated.

- [ ] **Step 6: Verify TypeScript compiles**

```bash
yarn typecheck
```

Expected: no errors (only `src/index.ts` is missing — that's fine for now, skip if it errors on missing file).

- [ ] **Step 7: Commit**

```bash
git add package.json tsconfig.json vite.config.ts src/test-setup.ts yarn.lock
git commit -m "chore: scaffold package config and build setup"
```

---

## Task 2: Registry — DevCommand type and mergeCommands

**Files:**
- Create: `src/registry.ts`
- Create: `src/registry.test.ts`

- [ ] **Step 1: Write the failing tests in `src/registry.test.ts`**

```ts
import { describe, it, expect } from 'vitest'
import { mergeCommands } from './registry'
import type { DevCommand } from './registry'

const makeCmd = (name: string): DevCommand => ({
  name,
  description: `${name} description`,
  panel: () => null,
})

describe('mergeCommands', () => {
  it('returns built-ins first', () => {
    const builtins = [makeCmd('log'), makeCmd('env')]
    const consumer = [makeCmd('state')]
    const result = mergeCommands(builtins, consumer)
    expect(result.map((c) => c.name)).toEqual(['log', 'env', 'state'])
  })

  it('drops consumer commands that share a name with a built-in', () => {
    const builtins = [makeCmd('log')]
    const consumer = [makeCmd('log'), makeCmd('custom')]
    const result = mergeCommands(builtins, consumer)
    expect(result.map((c) => c.name)).toEqual(['log', 'custom'])
  })

  it('returns only built-ins when consumer list is empty', () => {
    const builtins = [makeCmd('log'), makeCmd('env')]
    const result = mergeCommands(builtins, [])
    expect(result.map((c) => c.name)).toEqual(['log', 'env'])
  })

  it('returns only consumer commands when built-ins list is empty', () => {
    const consumer = [makeCmd('state'), makeCmd('flags')]
    const result = mergeCommands([], consumer)
    expect(result.map((c) => c.name)).toEqual(['state', 'flags'])
  })
})
```

- [ ] **Step 2: Run tests to confirm they fail**

```bash
yarn test src/registry.test.ts
```

Expected: FAIL — `Cannot find module './registry'`

- [ ] **Step 3: Create `src/registry.ts`**

```ts
import type { ComponentType } from 'react'

export type DevCommand = {
  name: string
  description?: string
  panel: ComponentType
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

- [ ] **Step 4: Run tests to confirm they pass**

```bash
yarn test src/registry.test.ts
```

Expected: 4 tests PASS

- [ ] **Step 5: Commit**

```bash
git add src/registry.ts src/registry.test.ts
git commit -m "feat: add DevCommand type and mergeCommands"
```

---

## Task 3: Log buffer singleton

**Files:**
- Create: `src/logBuffer.ts`
- Create: `src/logBuffer.test.ts`

- [ ] **Step 1: Write failing tests in `src/logBuffer.test.ts`**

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
    logBuffer.push({ timestamp: new Date(), message: 'hello' })
    expect(logBuffer.getEntries()).toHaveLength(1)
    expect(logBuffer.getEntries()[0].message).toBe('hello')
  })

  it('push stores optional data payload', () => {
    logBuffer.push({ timestamp: new Date(), message: 'test', data: { x: 1 } })
    expect(logBuffer.getEntries()[0].data).toEqual({ x: 1 })
  })

  it('subscribe fires listener on push', () => {
    const listener = vi.fn()
    logBuffer.subscribe(listener)
    logBuffer.push({ timestamp: new Date(), message: 'ping' })
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('subscribe returns unsubscribe function that stops notifications', () => {
    const listener = vi.fn()
    const unsub = logBuffer.subscribe(listener)
    unsub()
    logBuffer.push({ timestamp: new Date(), message: 'silent' })
    expect(listener).not.toHaveBeenCalled()
  })

  it('clear removes all entries', () => {
    logBuffer.push({ timestamp: new Date(), message: 'a' })
    logBuffer.push({ timestamp: new Date(), message: 'b' })
    logBuffer.clear()
    expect(logBuffer.getEntries()).toHaveLength(0)
  })
})
```

- [ ] **Step 2: Run tests to confirm they fail**

```bash
yarn test src/logBuffer.test.ts
```

Expected: FAIL — `Cannot find module './logBuffer'`

- [ ] **Step 3: Create `src/logBuffer.ts`**

```ts
export type LogEntry = {
  timestamp: Date
  message: string
  data?: unknown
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

- [ ] **Step 4: Run tests to confirm they pass**

```bash
yarn test src/logBuffer.test.ts
```

Expected: 6 tests PASS

- [ ] **Step 5: Commit**

```bash
git add src/logBuffer.ts src/logBuffer.test.ts
git commit -m "feat: add logBuffer singleton"
```

---

## Task 4: Environment check helper

**Files:**
- Create: `src/env.ts`

No dedicated tests — this is a one-liner that other tests mock.

- [ ] **Step 1: Create `src/env.ts`**

```ts
export function isDevEnabled(): boolean {
  return (
    import.meta.env.DEV === true ||
    import.meta.env.VITE_ENABLE_DEV_CONSOLE === 'true'
  )
}
```

- [ ] **Step 2: Commit**

```bash
git add src/env.ts
git commit -m "feat: add isDevEnabled env check helper"
```

---

## Task 5: useDevLog hook

**Files:**
- Create: `src/useDevLog.ts`
- Create: `src/useDevLog.test.ts`

- [ ] **Step 1: Write failing tests in `src/useDevLog.test.ts`**

```ts
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { isDevEnabled } from './env'
import { useDevLog } from './useDevLog'
import { logBuffer } from './logBuffer'

vi.mock('./env', () => ({ isDevEnabled: vi.fn() }))

const mockIsDevEnabled = vi.mocked(isDevEnabled)

beforeEach(() => {
  logBuffer.clear()
  vi.clearAllMocks()
})

describe('useDevLog', () => {
  it('returns a no-op log function when not enabled', () => {
    mockIsDevEnabled.mockReturnValue(false)
    const { result } = renderHook(() => useDevLog())
    act(() => result.current.log('ignored', { x: 1 }))
    expect(logBuffer.getEntries()).toHaveLength(0)
  })

  it('pushes to log buffer when enabled', () => {
    mockIsDevEnabled.mockReturnValue(true)
    const { result } = renderHook(() => useDevLog())
    act(() => result.current.log('hello', { userId: 42 }))
    expect(logBuffer.getEntries()).toHaveLength(1)
    expect(logBuffer.getEntries()[0].message).toBe('hello')
    expect(logBuffer.getEntries()[0].data).toEqual({ userId: 42 })
  })

  it('log function is stable across renders', () => {
    mockIsDevEnabled.mockReturnValue(true)
    const { result, rerender } = renderHook(() => useDevLog())
    const first = result.current.log
    rerender()
    expect(result.current.log).toBe(first)
  })

  it('sets a timestamp on each entry', () => {
    mockIsDevEnabled.mockReturnValue(true)
    const before = new Date()
    const { result } = renderHook(() => useDevLog())
    act(() => result.current.log('timestamped'))
    const entry = logBuffer.getEntries()[0]
    expect(entry.timestamp.getTime()).toBeGreaterThanOrEqual(before.getTime())
  })
})
```

- [ ] **Step 2: Run tests to confirm they fail**

```bash
yarn test src/useDevLog.test.ts
```

Expected: FAIL — `Cannot find module './useDevLog'`

- [ ] **Step 3: Create `src/useDevLog.ts`**

```ts
import { useCallback } from 'react'
import { logBuffer } from './logBuffer'
import { isDevEnabled } from './env'

type LogFn = (message: string, data?: unknown) => void

const noop: LogFn = () => {}

export function useDevLog(): { log: LogFn } {
  const log = useCallback<LogFn>((message, data) => {
    if (isDevEnabled()) {
      logBuffer.push({ timestamp: new Date(), message, data })
    }
  }, [])

  if (!isDevEnabled()) {
    return { log: noop }
  }

  return { log }
}
```

- [ ] **Step 4: Run tests to confirm they pass**

```bash
yarn test src/useDevLog.test.ts
```

Expected: 4 tests PASS

- [ ] **Step 5: Commit**

```bash
git add src/useDevLog.ts src/useDevLog.test.ts
git commit -m "feat: add useDevLog hook"
```

---

## Task 6: Shared types

**Files:**
- Create: `src/types.ts`

No tests — these are plain types consumed by Inner, Palette, and Panel.

- [ ] **Step 1: Create `src/types.ts`**

```ts
import type { DevCommand } from './registry'

export type State = {
  paletteOpen: boolean
  query: string
  selectedIndex: number
  activeCommand: DevCommand | null
}

export type Action =
  | { type: 'OPEN_PALETTE' }
  | { type: 'CLOSE_PALETTE' }
  | { type: 'SET_QUERY'; query: string }
  | { type: 'SELECT_INDEX'; index: number }
  | { type: 'ACTIVATE_COMMAND'; command: DevCommand }
  | { type: 'CLOSE_PANEL' }
```

- [ ] **Step 2: Commit**

```bash
git add src/types.ts
git commit -m "feat: add shared State and Action types"
```

---

## Task 7: Base CSS styles

**Files:**
- Create: `src/styles/base.css`

- [ ] **Step 1: Create `src/styles/base.css`**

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
  border: none;
  background: none;
  width: 100%;
  text-align: left;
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
  right: 0;
  bottom: 0;
  width: 640px;
  max-width: 100vw;
  background: var(--dc-bg);
  border-left: 1px solid var(--dc-border);
  font-family: var(--dc-font);
  color: var(--dc-text);
  z-index: 9999;
  display: flex;
  flex-direction: column;
  overflow: hidden;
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
  margin-bottom: 2px;
}

.dev-console-log-entry__timestamp {
  color: var(--dc-text-muted);
  flex-shrink: 0;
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

- [ ] **Step 2: Commit**

```bash
git add src/styles/base.css
git commit -m "feat: add base CSS styles with custom properties"
```

---

## Task 8: DevConsolePalette

**Files:**
- Create: `src/DevConsolePalette.tsx`
- Create: `src/DevConsolePalette.test.tsx`

- [ ] **Step 1: Write failing tests in `src/DevConsolePalette.test.tsx`**

```tsx
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { DevCommand } from './registry'
import type { Action } from './types'
import { DevConsolePalette } from './DevConsolePalette'

const makeCmd = (name: string, description?: string): DevCommand => ({
  name,
  description,
  panel: () => null,
})

const allCommands: DevCommand[] = [
  makeCmd('log', 'View log entries'),
  makeCmd('env', 'View environment variables'),
  makeCmd('state', 'View app state'),
]

function renderPalette(
  overrides: Partial<{ query: string; selectedIndex: number; dispatch: (a: Action) => void }> = {},
) {
  const dispatch = overrides.dispatch ?? vi.fn()
  render(
    <DevConsolePalette
      commands={allCommands}
      query={overrides.query ?? ''}
      selectedIndex={overrides.selectedIndex ?? 0}
      dispatch={dispatch}
    />,
  )
  return { dispatch }
}

describe('DevConsolePalette', () => {
  it('renders an input with focus', () => {
    renderPalette()
    expect(screen.getByRole('textbox')).toHaveFocus()
  })

  it('shows all commands when query is empty', () => {
    renderPalette()
    expect(screen.getByText('log')).toBeInTheDocument()
    expect(screen.getByText('env')).toBeInTheDocument()
    expect(screen.getByText('state')).toBeInTheDocument()
  })

  it('filters commands by name substring (case-insensitive)', () => {
    renderPalette({ query: 'LO' })
    expect(screen.getByText('log')).toBeInTheDocument()
    expect(screen.queryByText('env')).not.toBeInTheDocument()
    expect(screen.queryByText('state')).not.toBeInTheDocument()
  })

  it('shows empty message when no commands match', () => {
    renderPalette({ query: 'zzz' })
    expect(screen.getByText(/no commands/i)).toBeInTheDocument()
  })

  it('dispatches SET_QUERY when user types', async () => {
    const dispatch = vi.fn()
    renderPalette({ dispatch })
    await userEvent.type(screen.getByRole('textbox'), 'l')
    expect(dispatch).toHaveBeenCalledWith({ type: 'SET_QUERY', query: 'l' })
  })

  it('dispatches SELECT_INDEX+1 on ArrowDown', async () => {
    const dispatch = vi.fn()
    renderPalette({ dispatch, selectedIndex: 0 })
    await userEvent.keyboard('{ArrowDown}')
    expect(dispatch).toHaveBeenCalledWith({ type: 'SELECT_INDEX', index: 1 })
  })

  it('does not go below 0 on ArrowUp at index 0', async () => {
    const dispatch = vi.fn()
    renderPalette({ dispatch, selectedIndex: 0 })
    await userEvent.keyboard('{ArrowUp}')
    expect(dispatch).not.toHaveBeenCalledWith({ type: 'SELECT_INDEX', index: -1 })
  })

  it('dispatches ACTIVATE_COMMAND on Enter for the selected item', async () => {
    const dispatch = vi.fn()
    renderPalette({ dispatch, selectedIndex: 0 })
    await userEvent.keyboard('{Enter}')
    expect(dispatch).toHaveBeenCalledWith({
      type: 'ACTIVATE_COMMAND',
      command: allCommands[0],
    })
  })

  it('dispatches CLOSE_PALETTE on Escape', async () => {
    const dispatch = vi.fn()
    renderPalette({ dispatch })
    await userEvent.keyboard('{Escape}')
    expect(dispatch).toHaveBeenCalledWith({ type: 'CLOSE_PALETTE' })
  })

  it('shows command description when present', () => {
    renderPalette()
    expect(screen.getByText('View log entries')).toBeInTheDocument()
  })
})
```

- [ ] **Step 2: Run tests to confirm they fail**

```bash
yarn test src/DevConsolePalette.test.tsx
```

Expected: FAIL — `Cannot find module './DevConsolePalette'`

- [ ] **Step 3: Create `src/DevConsolePalette.tsx`**

```tsx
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
          <div className="dev-console-palette__empty">No commands match "{query}"</div>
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
```

- [ ] **Step 4: Run tests to confirm they pass**

```bash
yarn test src/DevConsolePalette.test.tsx
```

Expected: all tests PASS

- [ ] **Step 5: Commit**

```bash
git add src/DevConsolePalette.tsx src/DevConsolePalette.test.tsx
git commit -m "feat: add DevConsolePalette with keyboard navigation"
```

---

## Task 9: DevConsolePanel

**Files:**
- Create: `src/DevConsolePanel.tsx`

No dedicated tests — it's a thin wrapper; coverage comes from integration in DevConsoleInner.

- [ ] **Step 1: Create `src/DevConsolePanel.tsx`**

```tsx
import type { Dispatch } from 'react'
import type { DevCommand } from './registry'
import type { Action } from './types'
import { useEffect } from 'react'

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
      <div className="dev-console-panel" role="dialog" aria-label={`Dev console: ${command.name}`}>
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
```

- [ ] **Step 2: Commit**

```bash
git add src/DevConsolePanel.tsx
git commit -m "feat: add DevConsolePanel overlay"
```

---

## Task 10: Built-in panels

**Files:**
- Create: `src/panels/LogPanel.tsx`
- Create: `src/panels/EnvPanel.tsx`

- [ ] **Step 1: Create `src/panels/LogPanel.tsx`**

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
    return unsub
  }, [])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [entries])

  if (entries.length === 0) {
    return (
      <div className="dev-console-log-panel__empty">
        No log entries yet. Call <code>log(message, data)</code> from <code>useDevLog()</code>.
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

- [ ] **Step 2: Create `src/panels/EnvPanel.tsx`**

```tsx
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
```

- [ ] **Step 3: Commit**

```bash
git add src/panels/LogPanel.tsx src/panels/EnvPanel.tsx
git commit -m "feat: add built-in LogPanel and EnvPanel"
```

---

## Task 11: DevConsoleInner

**Files:**
- Create: `src/DevConsoleInner.tsx`

- [ ] **Step 1: Create `src/DevConsoleInner.tsx`**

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
import rawStyles from './styles/base.css?raw'

const builtinCommands: DevCommand[] = [
  { name: 'log', description: 'View dev log entries', panel: LogPanel },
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
    default:
      return state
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
        e.preventDefault()
        dispatch({ type: 'OPEN_PALETTE' })
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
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

- [ ] **Step 2: Commit**

```bash
git add src/DevConsoleInner.tsx
git commit -m "feat: add DevConsoleInner with state, listeners, and CSS injection"
```

---

## Task 12: DevConsoleProvider

**Files:**
- Create: `src/DevConsoleProvider.tsx`
- Create: `src/DevConsoleProvider.test.tsx`

- [ ] **Step 1: Write failing tests in `src/DevConsoleProvider.test.tsx`**

```tsx
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { isDevEnabled } from './env'
import { DevConsoleProvider } from './DevConsoleProvider'

vi.mock('./env', () => ({ isDevEnabled: vi.fn() }))
vi.mock('./DevConsoleInner', () => ({
  default: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="dev-console-inner">{children}</div>
  ),
}))

const mockIsDevEnabled = vi.mocked(isDevEnabled)

beforeEach(() => {
  vi.clearAllMocks()
})

describe('DevConsoleProvider', () => {
  it('renders children without DevConsoleInner in prod', () => {
    mockIsDevEnabled.mockReturnValue(false)
    render(
      <DevConsoleProvider commands={[]}>
        <span>app content</span>
      </DevConsoleProvider>,
    )
    expect(screen.getByText('app content')).toBeInTheDocument()
    expect(screen.queryByTestId('dev-console-inner')).not.toBeInTheDocument()
  })

  it('renders DevConsoleInner in dev', async () => {
    mockIsDevEnabled.mockReturnValue(true)
    render(
      <DevConsoleProvider commands={[]}>
        <span>app content</span>
      </DevConsoleProvider>,
    )
    await waitFor(() =>
      expect(screen.getByTestId('dev-console-inner')).toBeInTheDocument(),
    )
    expect(screen.getByText('app content')).toBeInTheDocument()
  })
})
```

- [ ] **Step 2: Run tests to confirm they fail**

```bash
yarn test src/DevConsoleProvider.test.tsx
```

Expected: FAIL — `Cannot find module './DevConsoleProvider'`

- [ ] **Step 3: Create `src/DevConsoleProvider.tsx`**

```tsx
import { lazy, Suspense } from 'react'
import type { ReactNode } from 'react'
import type { DevCommand } from './registry'
import { isDevEnabled } from './env'

const DevConsoleInner = lazy(() => import('./DevConsoleInner'))

type Props = {
  commands: DevCommand[]
  children: ReactNode
}

export function DevConsoleProvider({ commands, children }: Props) {
  if (!isDevEnabled()) {
    return <>{children}</>
  }

  return (
    <Suspense fallback={null}>
      <DevConsoleInner commands={commands}>{children}</DevConsoleInner>
    </Suspense>
  )
}
```

- [ ] **Step 4: Run tests to confirm they pass**

```bash
yarn test src/DevConsoleProvider.test.tsx
```

Expected: all tests PASS

- [ ] **Step 5: Run full test suite**

```bash
yarn test
```

Expected: all tests across all files PASS

- [ ] **Step 6: Commit**

```bash
git add src/DevConsoleProvider.tsx src/DevConsoleProvider.test.tsx
git commit -m "feat: add DevConsoleProvider with prod/dev lazy boundary"
```

---

## Task 13: Public exports

**Files:**
- Create: `src/index.ts`

- [ ] **Step 1: Create `src/index.ts`**

```ts
export { DevConsoleProvider } from './DevConsoleProvider'
export type { DevCommand } from './registry'
export { useDevLog } from './useDevLog'
```

- [ ] **Step 2: Verify the build works**

```bash
yarn build
```

Expected: `dist/` directory created with `dev-console.es.js`, `dev-console.cjs.js`, and `index.d.ts`.

- [ ] **Step 3: Commit**

```bash
git add src/index.ts dist/
git commit -m "feat: add public exports and built dist"
```

---

## Task 14: Example app

**Files:**
- Create: `example/package.json`
- Create: `example/vite.config.ts`
- Create: `example/index.html`
- Create: `example/src/main.tsx`
- Create: `example/src/App.tsx`
- Create: `example/src/dev/StatePanel.tsx`

- [ ] **Step 1: Create `example/package.json`**

```json
{
  "name": "dev-console-example",
  "version": "0.0.1",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build"
  },
  "dependencies": {
    "react": "^19.1.0",
    "react-dom": "^19.1.0"
  },
  "devDependencies": {
    "@types/react": "^19.1.4",
    "@types/react-dom": "^19.1.3",
    "@vitejs/plugin-react": "^4.4.1",
    "typescript": "^5.8.3",
    "vite": "^6.3.5"
  }
}
```

- [ ] **Step 2: Create `example/vite.config.ts`**

```ts
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'path'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      'dev-console': resolve(__dirname, '../src/index.ts'),
    },
  },
})
```

- [ ] **Step 3: Create `example/index.html`**

```html
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>dev-console example</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

- [ ] **Step 4: Create `example/src/dev/StatePanel.tsx`**

```tsx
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
```

- [ ] **Step 5: Create `example/src/App.tsx`**

```tsx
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
```

- [ ] **Step 6: Create `example/src/main.tsx`**

```tsx
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
```

- [ ] **Step 7: Install example deps and verify it starts**

```bash
cd example && yarn install
yarn dev
```

Expected: Vite dev server starts, open browser to the shown URL, press `/` and verify the palette appears with `log`, `env`, and `state` commands.

- [ ] **Step 8: Verify `/log` shows entries, `/env` shows variables, `/state` shows the fake state JSON**

Manual test in the browser.

- [ ] **Step 9: Commit**

```bash
cd ..
git add example/
git commit -m "feat: add example app demonstrating all commands"
```

---

## Task 15: README

**Files:**
- Modify: `README.md`

- [ ] **Step 1: Write `README.md`**

```markdown
# dev-console

A keyboard-triggered command palette for React apps — active during development and staging, a genuine no-op in production.

Press `/` anywhere in your app to open the palette. Type to filter commands. Press Enter to open a panel. Press Escape to close.

## Installation

```bash
# From GitHub
yarn add git+https://github.com/<your-org>/dev-console.git
```

## Basic usage

```tsx
import { DevConsoleProvider } from 'dev-console'
import type { DevCommand } from 'dev-console'

const commands: DevCommand[] = [
  {
    name: 'state',
    description: 'Inspect current app state',
    panel: StatePanel,
  },
]

export function App() {
  return (
    <DevConsoleProvider commands={commands}>
      <YourApp />
    </DevConsoleProvider>
  )
}
```

## Built-in commands

These are always registered — no configuration needed:

| Command | Description |
|---------|-------------|
| `/log`  | View entries written via `useDevLog()` |
| `/env`  | Inspect all `import.meta.env` variables |

## Logging from anywhere

```tsx
import { useDevLog } from 'dev-console'

function MyComponent() {
  const { log } = useDevLog()

  useEffect(() => {
    log('Component mounted', { id: 42 })
  }, [log])
}
```

`log(message, data?)` — `data` is optional and displayed as formatted JSON in the `/log` panel.

## Registering custom commands

A command is a `{ name, description?, panel }` object where `panel` is any React component:

```tsx
import type { DevCommand } from 'dev-console'

const commands: DevCommand[] = [
  { name: 'state', description: 'App state', panel: StatePanel },
  { name: 'flags', description: 'Feature flags', panel: FlagsPanel },
]
```

Pass the array to `<DevConsoleProvider commands={commands}>`. Built-in commands always appear first. If you register a command with the same name as a built-in, your command is silently dropped.

## CSS overrides

All visual tokens are CSS custom properties. Override any of them on `:root` or an ancestor element:

```css
:root {
  --dc-bg: #ffffff;
  --dc-border: #e0e0e0;
  --dc-text: #111111;
  --dc-text-muted: #666666;
  --dc-accent: #0070f3;
  --dc-overlay: rgba(0, 0, 0, 0.3);
  --dc-radius: 8px;
  --dc-font: system-ui, sans-serif;
}
```

## Production exclusion

`DevConsoleProvider` is safe to import unconditionally. The library checks the environment internally:

- Active when `import.meta.env.DEV === true` (Vite dev server)
- Active when `import.meta.env.VITE_ENABLE_DEV_CONSOLE === 'true'` (explicit opt-in)
- Otherwise: renders only `{children}` — no listeners, no overlay, no bundle weight

**Staging setup** — enable in a production build without touching source code:

```bash
VITE_ENABLE_DEV_CONSOLE=true vite build
```

Or in your CI/staging environment variables.

## Running the example app

```bash
cd example
yarn install
yarn dev
```

## API

### `<DevConsoleProvider>`

| Prop | Type | Description |
|------|------|-------------|
| `commands` | `DevCommand[]` | Consumer-defined commands to register |
| `children` | `ReactNode` | Your app |

### `DevCommand`

```ts
type DevCommand = {
  name: string           // shown in palette, used for filtering
  description?: string   // shown as subtitle in palette
  panel: React.ComponentType  // rendered when command is activated
}
```

### `useDevLog()`

Returns `{ log: (message: string, data?: unknown) => void }`. No-op in production.
```

- [ ] **Step 2: Commit**

```bash
git add README.md
git commit -m "docs: write README with installation, usage, and API reference"
```

---

## Task 16: Final verification

- [ ] **Step 1: Run the full test suite from the root**

```bash
yarn test
```

Expected: all tests PASS, no failures.

- [ ] **Step 2: Run typecheck**

```bash
yarn typecheck
```

Expected: no TypeScript errors.

- [ ] **Step 3: Run the library build**

```bash
yarn build
```

Expected: `dist/` contains `dev-console.es.js`, `dev-console.cjs.js`, `index.d.ts`.

- [ ] **Step 4: Start the example app and do a full manual walkthrough**

```bash
cd example && yarn dev
```

Verify:
- Press `/` — palette opens, `log`, `env`, `state` appear
- Type `lo` — only `log` shown
- Press Enter on `log` — LogPanel opens showing 3 entries from mount
- Press Escape — panel closes
- Press `/` → `env` — EnvPanel shows a table of env vars
- Press `/` → `state` — StatePanel shows fake state JSON
- Click outside panel — panel closes

- [ ] **Step 5: Commit any fixes, then push the branch**

```bash
git push -u origin feat/dev-console-library
```
```
