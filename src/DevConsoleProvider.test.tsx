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
