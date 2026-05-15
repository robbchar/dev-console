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
