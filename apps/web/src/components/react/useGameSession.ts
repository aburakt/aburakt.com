import { useEffect, useRef } from 'react'
import { focusAfterDialog, inDialog, isControl, isEditable, isTabbedControl } from './focus'
import { useVimSuspend } from './useVimSuspend'

const MODIFIERS = new Set(['Shift', 'Control', 'Alt', 'AltGraph', 'Meta', 'CapsLock', 'Fn', 'Dead'])

/** games being played on this page (0 or 1) */
let playingCount = 0
/** the result screen that owns Enter: the newest one, or the one clicked last */
let currentResult: HTMLElement | null = null

interface Session {
  playing: boolean
  /** puts the keyboard focus where the game reads its keys */
  focus: () => void
  /** `interrupted`: another game on the page was started, so do not take the focus */
  onQuit: (interrupted: boolean) => void
  /** Esc quits; vim games turn this off because Esc belongs to the editor */
  quitOnEscape?: boolean
}

/**
 * Keyboard rules shared by every game and typing screen while it runs:
 * site navigation is suspended, only one game runs at a time, a key pressed
 * after the focus was lost still reaches the game, and Esc quits.
 */
export function useGameSession({ playing, focus, onQuit, quitOnEscape = true }: Session) {
  const latest = useRef({ focus, onQuit })
  latest.current = { focus, onQuit }
  useVimSuspend(playing)

  useEffect(() => {
    if (!playing) return
    const self = {}
    document.dispatchEvent(new CustomEvent('game:start', { detail: self }))
    playingCount += 1
    // leaving this game must not hand Enter to the result of an earlier one
    currentResult = null
    latest.current.focus()

    function onOtherGame(e: Event) {
      if ((e as CustomEvent).detail !== self) latest.current.onQuit(true)
    }
    function onKey(e: KeyboardEvent) {
      // the command palette can be opened from the header during a game; its keys are its own
      if (inDialog(e.target)) return
      if (quitOnEscape && e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        latest.current.onQuit(false)
        return
      }
      // a click took the focus away: to <main tabindex="-1">, a button, an older result screen
      const lost = !isEditable(e.target) && !isTabbedControl(e.target)
      if (!lost || e.metaKey || MODIFIERS.has(e.key) || e.key === 'Tab' || /^F\d+$/.test(e.key)) return
      latest.current.focus()
      const el = document.activeElement
      if (!el || el === document.body) return
      e.stopPropagation()
      // the game sees the key first; if it leaves it alone, the browser types it into the focused field
      if (!el.dispatchEvent(new KeyboardEvent(e.type, e))) e.preventDefault()
    }

    document.addEventListener('game:start', onOtherGame)
    document.addEventListener('keydown', onKey, true)
    return () => {
      playingCount -= 1
      document.removeEventListener('game:start', onOtherGame)
      document.removeEventListener('keydown', onKey, true)
    }
  }, [playing, quitOnEscape])
}

const QUIET_MS = 700
const MAX_WAIT_MS = 3000

/**
 * Result screens: fingers are still typing when the time runs out, so keys are
 * swallowed until they pause; then site navigation comes back and Enter runs `onEnter`.
 * Attach the returned ref to the result container (with tabIndex={-1}).
 */
export function useResultKeys(done: boolean, onEnter: () => void) {
  const ref = useRef<HTMLDivElement>(null)
  const latest = useRef(onEnter)
  latest.current = onEnter

  useEffect(() => {
    if (!done) return
    document.dispatchEvent(new CustomEvent('vim:suspend'))
    const panel = ref.current
    const own = () => {
      currentResult = panel
    }
    own()
    panel?.addEventListener('focusin', own)
    focusAfterDialog(() => panel?.focus({ preventScroll: true }))

    let settled = false
    function settle() {
      if (settled) return
      settled = true
      clearTimeout(quiet)
      clearTimeout(limit)
      document.dispatchEvent(new CustomEvent('vim:resume'))
    }
    let quiet = setTimeout(settle, QUIET_MS)
    const limit = setTimeout(settle, MAX_WAIT_MS)

    function onKey(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || inDialog(e.target)) return
      if (!settled) {
        if (e.key.length > 1 && e.key !== 'Enter' && e.key !== 'Backspace') return
        e.preventDefault()
        e.stopPropagation()
        if (e.repeat) return
        clearTimeout(quiet)
        quiet = setTimeout(settle, QUIET_MS)
      } else if (e.key === 'Enter' && !e.repeat && !playingCount && currentResult === panel) {
        // also after a click on an empty part of the page, but a focused button keeps its Enter
        if (isEditable(document.activeElement) || isControl(document.activeElement)) return
        e.preventDefault()
        e.stopPropagation()
        latest.current()
      }
    }

    document.addEventListener('keydown', onKey, true)
    document.addEventListener('game:start', settle)
    return () => {
      panel?.removeEventListener('focusin', own)
      document.removeEventListener('keydown', onKey, true)
      document.removeEventListener('game:start', settle)
      settle()
    }
  }, [done])

  return ref
}
