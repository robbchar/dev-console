export function isDevEnabled(): boolean {
  return (
    import.meta.env.DEV === true ||
    import.meta.env.VITE_ENABLE_DEV_CONSOLE === 'true'
  )
}
