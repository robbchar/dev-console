import type { DevCommand } from './registry'

export type State = {
  readonly paletteOpen: boolean
  readonly query: string
  readonly selectedIndex: number
  readonly activeCommand: DevCommand | null
}

export type Action =
  | { type: 'OPEN_PALETTE' }
  | { type: 'CLOSE_PALETTE' }
  | { type: 'SET_QUERY'; query: string }
  | { type: 'SELECT_INDEX'; index: number }
  | { type: 'ACTIVATE_COMMAND'; command: DevCommand }
  | { type: 'CLOSE_PANEL' }
