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
