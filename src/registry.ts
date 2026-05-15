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
