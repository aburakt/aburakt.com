import { type KeyboardEvent, useRef, useState } from 'react'
import { useGameSession } from '../useGameSession'
import Keyboard from './Keyboard'
import { findKey, type Layout } from './keyboardLayouts'
import TargetText from './TargetText'
import { accuracyOf, wpmOf } from './typedChar'
import { useTypedText } from './useTypedText'

interface Props {
  text: string
  layout: Layout
  onComplete: (stats: TypingStats) => void
  /** Esc, or another game on the page was started */
  onQuit: () => void
}

export interface TypingStats {
  wpm: number
  accuracy: number
  /** seconds */
  time: number
  errors: number
}

/** One text to type. Mount it again (with a new `key`) for the next text. */
export default function TypingEngine({ text, layout, onComplete, onQuit }: Props) {
  const tr = layout === 'tr'
  const { run: current, view, press } = useTypedText()
  const [stats, setStats] = useState<TypingStats | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  useGameSession({ playing: !stats, focus: () => containerRef.current?.focus(), onQuit })

  const { typed, errors, startedAt } = view
  const next = text[typed.length]
  const keyDef = next ? findKey(layout, next) : undefined
  const elapsed = startedAt ? Date.now() - startedAt : 0

  function handleKeyDown(e: KeyboardEvent) {
    // a finished text stays as it is, even when its box is clicked and typed into
    if (current.current.typed.length >= text.length) return
    const run = press(e, text)
    if (!run || run.typed.length < text.length) return
    const ms = Date.now() - run.startedAt
    const result = {
      wpm: wpmOf(run.typed.length, ms),
      accuracy: accuracyOf(run.typed, text),
      time: Math.round(ms / 100) / 10,
      errors: run.errors,
    }
    setStats(result)
    onComplete(result)
  }

  return (
    <div
      ref={containerRef}
      tabIndex={-1}
      role="application"
      aria-label={tr ? 'Yazma alanı' : 'Typing area'}
      onKeyDown={handleKeyDown}
      data-vim-insert={stats ? undefined : true}
      className="outline-none"
    >
      {startedAt > 0 && !stats && (
        <div className="mb-4 flex gap-6 text-xs text-green-700">
          <span>
            WPM:{' '}
            <span className="font-mono text-green-400">{elapsed > 1000 ? wpmOf(typed.length, elapsed) : 0}</span>
          </span>
          <span>
            {tr ? 'Hata' : 'Errors'}: <span className="font-mono text-red-400">{errors}</span>
          </span>
          <span>
            {tr ? 'İlerleme' : 'Progress'}:{' '}
            <span className="font-mono text-green-400">{Math.round((typed.length / text.length) * 100)}%</span>
          </span>
        </div>
      )}

      <TargetText text={text} typed={typed} />

      {stats && (
        <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="rounded-lg bg-green-500/10 p-3 text-center">
            <p className="text-2xl font-bold text-green-400">{stats.wpm}</p>
            <p className="text-xs text-green-700">WPM</p>
          </div>
          <div className="rounded-lg bg-green-500/10 p-3 text-center">
            <p className="text-2xl font-bold text-green-400">{stats.accuracy}%</p>
            <p className="text-xs text-green-700">{tr ? 'Doğruluk' : 'Accuracy'}</p>
          </div>
          <div className="rounded-lg bg-cyan-500/10 p-3 text-center">
            <p className="text-2xl font-bold text-cyan-400">{stats.time}s</p>
            <p className="text-xs text-green-700">{tr ? 'Süre' : 'Time'}</p>
          </div>
          <div className="rounded-lg bg-red-500/10 p-3 text-center">
            <p className="text-2xl font-bold text-red-400">{stats.errors}</p>
            <p className="text-xs text-green-700">{tr ? 'Hata' : 'Errors'}</p>
          </div>
        </div>
      )}

      {!stats && (
        <div className="mt-6">
          <Keyboard layout={layout} activeKey={keyDef?.key} activeFinger={keyDef?.finger} />
        </div>
      )}
    </div>
  )
}
