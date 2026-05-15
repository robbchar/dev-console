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

  it('mergeCommands preserves persistent flag on consumer commands', () => {
    const builtins: DevCommand[] = [{ name: 'log', panel: () => null, persistent: true }]
    const consumer: DevCommand[] = [{ name: 'state', panel: () => null, persistent: true }]
    const result = mergeCommands(builtins, consumer)
    expect(result.find((c) => c.name === 'state')?.persistent).toBe(true)
  })
})
