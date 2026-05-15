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

## Console capture

In dev mode, `console.log`, `console.warn`, and `console.error` are automatically captured and forwarded to the `/log` panel. Each entry shows a coloured level badge (`log` / `warn` / `error`). The original console methods still work normally — capture is purely additive.

## Persistent panels

By default panels close on Escape and backdrop click. Set `persistent: true` on a command to keep the panel open — the app remains fully interactive behind it, and a left/right dock toggle appears in the panel header so you can move it out of the way.

```tsx
const commands: DevCommand[] = [
  { name: 'state', description: 'App state', panel: StatePanel, persistent: true },
]
```

The built-in `/log` command is persistent by default. `/env` is not.

## Registering custom commands

A command is a `{ name, description?, panel, persistent? }` object where `panel` is any React component that takes no props:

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

Or set the variable in your CI/staging environment.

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
  name: string                        // shown in palette, used for filtering
  description?: string                // shown as subtitle in palette
  panel: React.ComponentType<object>  // rendered when command is activated, must take no props
  persistent?: boolean                // if true, panel stays open; app stays interactive behind it
}
```

### `useDevLog()`

Returns `{ log: (message: string, data?: unknown) => void }`. No-op in production.
