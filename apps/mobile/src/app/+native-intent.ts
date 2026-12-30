/** A share opens the app at `oswp://expo-sharing`, which is not a screen. Etta's screen handles it. */
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  return path.includes('expo-sharing') ? '/' : path
}
