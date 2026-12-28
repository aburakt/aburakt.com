// Who should get the next key press? Shared by the site navigation and the games.

const CONTROL = 'button, a, summary, [role="button"]'

/**
 * A clicked button keeps the focus, but the visitor who clicked it is not "on" it:
 * their next Space is not meant to press it again. `:focus-visible` cannot tell,
 * it matches a clicked button too as soon as any key is pressed.
 */
let clicked = new WeakSet<Element>()
if (typeof document !== 'undefined') {
  document.addEventListener(
    'pointerdown',
    (e) => {
      const control = e.target instanceof Element && e.target.closest(CONTROL)
      if (control) clicked.add(control)
    },
    true
  )
  document.addEventListener(
    'keydown',
    (e) => {
      // Tab inside a dialog does not move the visitor to another control of the page
      if (e.key === 'Tab' && !inDialog(e.target)) clicked = new WeakSet()
    },
    true
  )
}

/** An open command palette or help owns the keyboard, also while a game runs behind it */
export function inDialog(el: EventTarget | null): boolean {
  return el instanceof Element && el.closest('[role="dialog"]') !== null
}

let waiting: (() => void) | null = null

/** Moves the focus now, or when the open dialog closes: a game must not take the keyboard from it */
export function focusAfterDialog(focus: () => void) {
  if (document.querySelector('[role="dialog"]')) waiting = focus
  else focus()
}

/** For dialogs: gives the focus back to where it was, or to what asked for it in the meantime */
export function returnFocus(el: Element | null) {
  if (el instanceof HTMLElement && el !== document.body) el.focus({ preventScroll: true })
  waiting?.()
  waiting = null
}

/** Text fields, editors, typing areas and dialogs: they own every key pressed inside */
export function isEditable(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false
  return (
    el.isContentEditable ||
    el.closest('input, textarea, select, .cm-editor, [data-vim-insert], [role="dialog"]') !== null
  )
}

/** A focused button or link */
export function isControl(el: EventTarget | null): boolean {
  return el instanceof Element && el.matches(CONTROL)
}

/** A button or link that was reached with the keyboard: it keeps its Space and Enter */
export function isTabbedControl(el: EventTarget | null): boolean {
  return isControl(el) && !clicked.has(el as Element)
}
