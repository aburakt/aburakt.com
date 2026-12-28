import type { KeyboardEvent } from 'react'

/**
 * The character a key press types, or null for shortcuts and special keys.
 * AltGr (reported as Ctrl+Alt on Windows) and Option on a Mac type characters too.
 */
export function typedChar(e: KeyboardEvent): string | null {
  if (e.key.length !== 1 || e.metaKey) return null
  const altGr = e.getModifierState('AltGraph') || (e.ctrlKey && e.altKey)
  const macOption = e.altKey && !e.ctrlKey && /Mac/.test(navigator.platform)
  if ((e.ctrlKey || e.altKey) && !altGr && !macOption) return null
  return e.key
}

/** Share of typed characters that match the text, in percent */
export function accuracyOf(typed: string, text: string): number {
  if (!typed) return 100
  let correct = 0
  for (let i = 0; i < typed.length; i++) if (typed[i] === text[i]) correct++
  return Math.round((correct / typed.length) * 100)
}

/** Words per minute, one word = 5 characters */
export function wpmOf(chars: number, ms: number): number {
  return ms > 0 ? Math.round(chars / 5 / (ms / 60_000)) : 0
}
