# dev-console — Design Spec

**Date:** 2026-05-13  
**Status:** Approved

---

## Overview

`dev-console` is a React library that renders a keyboard-triggered command palette during development and staging. Pressing `/` anywhere in the consuming app opens a floating palette; selecting a command renders its associated panel as an overlay. It is a genuine no-op in production builds — the library owns the environment check entirely so the consumer writes no conditional import logic.

---

## Architecture

### Prod/Dev Boundary — Single Lazy Import

`DevConsoleProvider` is the only always-imported component. It performs one environment check at render time:

```
import.meta.env.DEV === true  OR  import.meta.env.VITE_ENABLE_DEV_CONSOLE === 'true'
```

- **Prod:** renders `{children}` only. No listeners, no context, no bundle weight from palette/panel code.
- **Dev:** `React.lazy(() => import('./DevConsoleInner'))` wrapped in `<Suspense fallback={null}>`. All active logic lives inside this lazy boundary.

### Module Structure

```
DevConsoleProvider (thin shell, always bundled)
└── DevConsoleInner (lazy, never in prod bundle)
    ├── Owns all state via useReducer
    ├── Registers global '/' keydown listener
    ├── Injects CSS <style> tag on mount
    ├── Merges built-in + consumer commands
    ├── Renders {children}
    ├── Renders <DevConsolePalette> when palette open
    └── Renders <DevConsolePanel> when command active
```

### Log Buffer (module-level singleton)

A simple event-emitter pattern — no React context required:

```ts
type LogEntry = { timestamp: Date; message: string; data?: unknown }

const entries: LogEntry[] = []
const listeners = new Set<() => void>()

export const logBuffer = {
  push: (entry: LogEntry) => { entries.push(entry); listeners.forEach(fn => fn()) },
  getEntries: () => entries,
  subscribe: (fn: () => void) => { listeners.add(fn); return () => listeners.delete(fn) },
}
```

`useDevLog()` calls `logBuffer.push()` in dev. In prod it exports a no-op `log` function — importable everywhere, does nothing.

---

## Components

### `DevConsoleProvider`
- Props: `commands: DevCommand[]`, `children: React.ReactNode`
- Thin env-check shell, ~30 lines
- Passes commands to `DevConsoleInner` via props (not context — Inner owns all state)

### `DevConsoleInner` (lazy)
- Holds `useReducer` state:
  ```ts
  type State = {
    paletteOpen: boolean
    query: string
    selectedIndex: number
    activeCommand: DevCommand | null
  }
  ```
- Actions: `OPEN_PALETTE`, `CLOSE_PALETTE`, `SET_QUERY`, `SELECT_INDEX`, `ACTIVATE_COMMAND`, `CLOSE_PANEL`
- Merges `[...builtinCommands, ...props.commands]` — built-ins always first; consumer commands with a name matching a built-in are silently dropped (built-ins win)
- Registers `document` keydown listener for `/` (always intercepts, `preventDefault()` always called)

### `DevConsolePalette` (lazy, rendered by Inner)
- Floating input overlay
- Filters commands by `name.includes(query)` (case-insensitive)
- Keyboard: `ArrowUp`/`ArrowDown` navigate, `Enter` activates, `Escape` closes
- Click-outside via `mousedown` on `document`
- Input auto-focused on open

### `DevConsolePanel` (lazy, rendered by Inner)
- Full-screen overlay with backdrop
- Renders `<activeCommand.panel />`
- Escape and backdrop click dispatch `CLOSE_PANEL`

### `LogPanel` (lazy, built-in)
- Subscribes to `logBuffer` on mount
- Renders scrollable list of `{ timestamp, message, data }` entries
- Auto-scrolls to bottom on new entries

### `EnvPanel` (lazy, built-in)
- Renders a table of all `import.meta.env` key/value pairs
- Zero external dependencies, useful default

---

## Built-in Commands

Always merged into the registry — no consumer registration needed, no opt-out in v1:

| Command | Description | Panel |
|---------|-------------|-------|
| `/log`  | View dev log entries | `LogPanel` |
| `/env`  | Inspect environment variables | `EnvPanel` |

---

## Data Flow

```
user presses '/' anywhere
  → document keydown listener (always intercepts, preventDefault)
  → dispatch OPEN_PALETTE
  → DevConsolePalette renders, input auto-focused

user types
  → SET_QUERY → filter commands by name.includes(query)
  → ArrowUp/Down → SELECT_INDEX cycles through results

user presses Enter (or clicks suggestion)
  → ACTIVATE_COMMAND
  → palette closes
  → DevConsolePanel renders with active command's panel component

Escape / click-outside
  → CLOSE_PALETTE (if palette open) or CLOSE_PANEL (if panel open)
```

---

## Styling

### Injection Strategy

`base.css` is imported as a raw string at build time (Vite `?raw` suffix) and injected once into `<head>` as `<style id="dev-console-styles">` when `DevConsoleInner` mounts. Idempotent — checks for existing tag before inserting.

All styles are scoped under `.dev-console-root` to prevent leaking into the consumer app.

### CSS Custom Properties

```css
.dev-console-root {
  --dc-bg:         #1e1e1e;
  --dc-border:     #3e3e3e;
  --dc-text:       #d4d4d4;
  --dc-text-muted: #858585;
  --dc-accent:     #264f78;
  --dc-overlay:    rgba(0, 0, 0, 0.5);
  --dc-radius:     6px;
  --dc-font:       ui-monospace, monospace;
}
```

Consumer overrides by redefining any var on `:root` or an ancestor element — standard CSS cascade applies.

---

## Build Configuration

### Output Format — Dual ESM + CJS

```
dist/
  dev-console.es.js     ← module field
  dev-console.cjs.js    ← main field
  index.d.ts            ← types field
```

`React.lazy(() => import('./DevConsoleInner'))` creates the code-split boundary automatically. Vite library mode emits `DevConsoleInner` and everything it imports (palette, panels, styles) as a separate chunk — they are never pulled into the prod bundle when the lazy import is not reached.

### package.json fields
```json
{
  "main": "./dist/dev-console.cjs.js",
  "module": "./dist/dev-console.es.js",
  "types": "./dist/index.d.ts",
  "exports": {
    ".": {
      "import": "./dist/dev-console.es.js",
      "require": "./dist/dev-console.cjs.js"
    }
  }
}
```

---

## Public API

```ts
export { DevConsoleProvider } from './DevConsoleProvider'
export type { DevCommand } from './registry'
export { useDevLog } from './useDevLog'
```

---

## Testing

**Framework:** Vitest + React Testing Library, co-located alongside source files.

**Coverage targets:**

| File | What is tested |
|------|---------------|
| `registry.ts` | Command merging, built-ins always first, no duplicates |
| `logBuffer.ts` | Push appends, subscribe fires listeners, unsubscribe cleans up |
| `useDevLog.ts` | No-op in prod (import.meta.env check), writes to buffer in dev |
| `DevConsolePalette` | Filtering by query, arrow key navigation, Enter activates, Escape closes |
| `DevConsoleProvider` | Renders children-only in prod env, renders Inner in dev env |

---

## Repo Structure

```
dev-console/
├── src/
│   ├── index.ts
│   ├── DevConsoleProvider.tsx
│   ├── DevConsoleInner.tsx
│   ├── DevConsolePalette.tsx
│   ├── DevConsolePanel.tsx
│   ├── registry.ts
│   ├── logBuffer.ts
│   ├── useDevLog.ts
│   ├── panels/
│   │   ├── LogPanel.tsx
│   │   └── EnvPanel.tsx
│   └── styles/
│       └── base.css
├── example/
│   ├── src/
│   │   ├── main.tsx
│   │   └── App.tsx
│   └── vite.config.ts
├── package.json
├── tsconfig.json
├── vite.config.ts
└── README.md
```

---

## Branch

All implementation work on branch: `feat/dev-console-library`

---

## Production Exclusion — Consumer Guide

```tsx
// Always safe to import unconditionally:
import { DevConsoleProvider } from 'dev-console'

export function App() {
  return (
    <DevConsoleProvider commands={commands}>
      <YourApp />
    </DevConsoleProvider>
  )
}
```

For staging with a production build, set in your Vite build environment:
```
VITE_ENABLE_DEV_CONSOLE=true
```

The library checks `import.meta.env.DEV` (Vite dev server) and `import.meta.env.VITE_ENABLE_DEV_CONSOLE` (explicit opt-in). All other environments get a children-only no-op.
