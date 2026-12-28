import { type KeyboardEvent, useRef, useState } from 'react'
import { typedChar } from './typedChar'

export interface TypedRun {
  typed: string
  errors: number
  /** time of the first key, 0 before it */
  startedAt: number
}

const EMPTY: TypedRun = { typed: '', errors: 0, startedAt: 0 }

/**
 * What was typed over a target text. The truth lives in a ref, because fast
 * typing sends several keys before React renders again and state would be stale.
 */
export function useTypedText() {
  const run = useRef(EMPTY)
  const [view, setView] = useState(EMPTY)

  function set(next: TypedRun) {
    run.current = next
    setView(next)
  }

  /** Applies a key press; returns the new run, or null when the key typed nothing */
  function press(e: KeyboardEvent, text: string): TypedRun | null {
    const { typed, errors, startedAt } = run.current
    if (e.key === 'Backspace' && !e.metaKey) {
      e.preventDefault()
      // Ctrl/Option+Backspace deletes the word, as in any text field
      set({ ...run.current, typed: e.ctrlKey || e.altKey ? typed.replace(/\S*\s*$/, '') : typed.slice(0, -1) })
      return null
    }
    const char = typedChar(e)
    if (char === null || typed.length >= text.length) return null
    e.preventDefault()
    set({
      typed: typed + char,
      errors: errors + (char === text[typed.length] ? 0 : 1),
      startedAt: startedAt || Date.now(),
    })
    return run.current
  }

  return { run, view, press, reset: () => set(EMPTY) }
}
