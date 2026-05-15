# Claude Code Prompt: Dev Console Library

## Project

Build a React library called `dev-console` — a keyboard-triggered command palette for use during development and staging. It is NOT included in production builds. The first consumer will be an RCM (Revenue Cycle Management) web app built with React + Vite.

---

## Core Concept

When the user presses `/` anywhere in the app, a floating command palette appears. As the user types, it filters and suggests registered commands. When a command is confirmed, the palette closes and the command's associated panel component is rendered as an overlay. Pressing Escape (or clicking outside) closes the panel and returns to the normal app.

Think of it as: **Notion's `/` command palette** meets **React Query Devtools**.

---

## Architecture

### Registry

The heart of the library. A command registry maps command names to panel components:

```ts
type DevCommand = {
  name: string           // e.g. "network"
  description?: string   // shown in typeahead suggestion
  panel: React.ComponentType  // rendered when command is activated
}
```

The registry should be:
- Defined by the consumer (not hardcoded)
- Passed into the provider or a registration function
- Extensible — consumer can add their own commands alongside any built-ins

### Components

**`<DevConsoleProvider>`**
- Wraps the app (or a subtree)
- Accepts a `commands` prop (array of `DevCommand`)
- Manages global keydown listener for `/`
- Manages open/closed state for palette and active panel

**`<DevConsolePalette>`** (rendered by provider when triggered)
- Floating input overlay
- Filters commands by typed text (simple string match on name)
- Keyboard navigable (arrow keys, Enter to confirm, Escape to close)
- Shows command name + description in suggestion list

**`<DevConsolePanel>`** (rendered by provider when command confirmed)
- Full-screen or large overlay container
- Renders the active command's panel component
- Escape or click-outside closes it

### Trigger behavior
- `/` triggers the palette **always**, even if an input or textarea is focused (intercept and prevent default)
- This is intentional — the consumer accepts this tradeoff for dev tooling convenience

### Arguments
- Not supported in v1. Commands are name-only, no args.

---

## Built-in Commands

Ship **one** built-in command as a reference implementation and useful default:

**`/log`** — renders a `<LogPanel>` that displays a scrollable list of events/messages that consumers push via a `useDevLog()` hook:

```ts
const { log } = useDevLog()
log('User authenticated', { userId: 123 })
```

The panel shows timestamp, message, and optional data payload. This demonstrates the pattern for consumer-defined commands.

---

## Styling

- **Minimal default styles** using CSS custom properties (CSS vars) for all visual tokens
- Consumer can override by redefining the vars in their own CSS
- Default vars to define:
  - `--dc-bg` — palette/panel background
  - `--dc-border` — border color
  - `--dc-text` — primary text
  - `--dc-text-muted` — descriptions, timestamps
  - `--dc-accent` — highlighted/selected item
  - `--dc-overlay` — backdrop color/opacity
  - `--dc-radius` — border radius
  - `--dc-font` — font family
- Default aesthetic: dark, minimal, dev-tool feel (think VSCode command palette)
- Styles should be scoped to avoid leaking into consumer app

---

## Production Exclusion

`DevConsoleProvider` must be safe to import and use unconditionally in the consuming app. The library handles the env check internally:

- If `import.meta.env.DEV` is true OR `import.meta.env.VITE_ENABLE_DEV_CONSOLE === 'true'`, the full palette/panel functionality is active
- Otherwise, `DevConsoleProvider` renders **only its children** — a genuine no-op with no listeners, no overlay, no bundle weight from the palette/panel code
- Palette and panel code should be dynamically imported inside the provider so they are never bundled in prod

This means the consumer always writes:

```tsx
import { DevConsoleProvider } from 'dev-console'

export function App() {
  return (
    <DevConsoleProvider commands={commands}>
      <YourApp />
    </DevConsoleProvider>
  )
}
```

No conditional import gymnastics in the consuming app. The library owns the env check entirely.

- Staging uses `VITE_ENABLE_DEV_CONSOLE=true` with an otherwise production build
- Document this clearly in the README

---

## Repo Structure

```
dev-console/
├── src/
│   ├── index.ts              # public exports
│   ├── DevConsoleProvider.tsx
│   ├── DevConsolePalette.tsx
│   ├── DevConsolePanel.tsx
│   ├── registry.ts           # types + registry logic
│   ├── useDevLog.ts          # built-in log hook
│   ├── panels/
│   │   └── LogPanel.tsx      # built-in log panel
│   └── styles/
│       └── base.css          # default styles with CSS vars
├── example/                  # minimal Vite+React app demoing usage
│   ├── src/
│   │   ├── main.tsx
│   │   └── App.tsx           # registers /log + at least one custom command
│   └── vite.config.ts
├── package.json
├── tsconfig.json
├── vite.config.ts            # library mode build config
└── README.md
```

---

## Public API (exports from `index.ts`)

```ts
export { DevConsoleProvider } from './DevConsoleProvider'
export type { DevCommand } from './registry'
export { useDevLog } from './useDevLog'
```

---

## Example Usage (for README + example app)

```tsx
// main.tsx or App.tsx
import { DevConsoleProvider } from 'dev-console'
import type { DevCommand } from 'dev-console'
import { StatePanel } from './dev/StatePanel'  // consumer-defined

const commands: DevCommand[] = [
  {
    name: 'state',
    description: 'Inspect current app state',
    panel: StatePanel,
  },
  // /log is built-in, no need to register
]

export function App() {
  return (
    <DevConsoleProvider commands={commands}>
      <YourApp />
    </DevConsoleProvider>
  )
}
```

---

## Tech

- TypeScript throughout
- React 19+
- Vite in library mode for the build
- No runtime dependencies beyond React
- CSS Modules or plain scoped CSS (no Tailwind — this is a library, not an app)

---

## Deliverables

1. Full working library source in `src/`
2. Working `example/` app that demonstrates:
   - The `/` trigger and palette
   - The built-in `/log` command with `useDevLog()`
   - At least one consumer-defined custom command with a simple panel
3. `README.md` covering:
   - Installation (including GitHub direct install)
   - Basic usage
   - Registering custom commands
   - CSS var overrides
   - Production exclusion pattern (Vite)
4. Correct `package.json` with `main`, `module`, and `types` fields for library distribution