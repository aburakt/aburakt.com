import { useState, useEffect, useRef } from 'react'
import { returnFocus } from './focus'

interface Props {
  locale: string
}

const shortcuts = [
  { key: 'j', descTr: 'Aşağı kaydır', descEn: 'Scroll down' },
  { key: 'k', descTr: 'Yukarı kaydır', descEn: 'Scroll up' },
  { key: 'gg', descTr: 'Sayfa başı', descEn: 'Go to top' },
  { key: 'G', descTr: 'Sayfa sonu', descEn: 'Go to bottom' },
  { key: 'H', descTr: 'İlk görünür bölüm', descEn: 'First visible section' },
  { key: 'M', descTr: 'Orta bölüm', descEn: 'Middle section' },
  { key: 'L', descTr: 'Son bölüm', descEn: 'Last section' },
  { key: '/', descTr: 'Ara', descEn: 'Search' },
  { key: 'gi', descTr: "GitHub'a git", descEn: 'Go to GitHub' },
  { key: 'gc', descTr: "CV'ye git", descEn: 'Go to CV' },
  { key: 'gp', descTr: "Lab'a git", descEn: 'Go to Lab' },
  { key: 'gl', descTr: 'Dil değiştir', descEn: 'Switch language' },
  { key: '?', descTr: 'Bu yardımı göster', descEn: 'Show this help' },
  { key: 'Space', descTr: 'Leader key – komut menüsü', descEn: 'Leader key – command menu' },
  { key: 'Space v', descTr: 'Vim bölümüne git', descEn: 'Go to Vim zone' },
  { key: 'Space t', descTr: 'Typing bölümüne git', descEn: 'Go to Typing zone' },
  { key: 'Space g', descTr: "GitHub'a git", descEn: 'Go to GitHub' },
  { key: 'Space l', descTr: 'Dil değiştir', descEn: 'Switch language' },
  { key: 'Space ?', descTr: 'Bu yardımı göster', descEn: 'Show this help' },
  { key: 'Space s / Space Space', descTr: 'Arama / Komut paleti', descEn: 'Search / Command palette' },
  { key: ':', descTr: 'Komut paleti aç', descEn: 'Open command palette' },
  { key: 'Esc', descTr: 'Kapat', descEn: 'Close' },
]

export default function KeyboardCheatsheet({ locale }: Props) {
  const [open, setOpen] = useState(false)

  const dialogRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const toggle = () => setOpen((prev) => !prev)
    document.addEventListener('vim:cheatsheet', toggle)
    return () => document.removeEventListener('vim:cheatsheet', toggle)
  }, [])

  // While open the keyboard belongs to the dialog and the page behind stays still
  useEffect(() => {
    if (!open) return
    const returnTo = document.activeElement
    const root = document.documentElement
    const overflow = root.style.overflow
    root.style.overflow = 'hidden'
    dialogRef.current?.focus()

    function onKey(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (e.key === 'Escape' || e.key === '?') {
        e.preventDefault()
        setOpen(false)
      } else if (e.key === 'Tab') {
        // the close button is the only control here; Tab must not walk into the page behind
        e.preventDefault()
        closeRef.current?.focus()
      } else if (e.key === 'j' || e.key === 'k') {
        listRef.current?.scrollBy({ top: e.key === 'j' ? 60 : -60 })
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      root.style.overflow = overflow
      returnFocus(returnTo)
    }
  }, [open])

  if (!open) return null

  const title = locale === 'tr' ? 'Klavye Kısayolları' : 'Keyboard Shortcuts'

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center">
      <button
        type="button"
        tabIndex={-1}
        aria-label={locale === 'tr' ? 'Kapat' : 'Close'}
        onClick={() => setOpen(false)}
        className="absolute inset-0 cursor-default bg-black/60 backdrop-blur-sm"
      />
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="kbd-cheatsheet-title"
        className="relative mx-4 flex max-h-[calc(100dvh-2rem)] w-full max-w-md flex-col rounded-xl border border-green-900/30 bg-black p-6 shadow-2xl outline-none"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 id="kbd-cheatsheet-title" className="text-lg font-semibold text-green-400">{title}</h2>
          <button
            ref={closeRef}
            type="button"
            aria-label={locale === 'tr' ? 'Kapat' : 'Close'}
            onClick={() => setOpen(false)}
            className="text-green-600 transition hover:text-green-400"
          >
            <svg aria-hidden="true" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        <div ref={listRef} className="space-y-2 overflow-y-auto overscroll-contain pr-1">
          {shortcuts.map((s) => (
            <div key={s.key} className="flex items-center justify-between">
              <kbd className="rounded bg-green-950/20 px-2 py-0.5 font-mono text-sm text-green-400">
                {s.key}
              </kbd>
              <span className="text-sm text-green-600">
                {locale === 'tr' ? s.descTr : s.descEn}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
