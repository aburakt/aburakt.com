import { type KeyboardEvent, useEffect, useRef, useState } from 'react'
import { saveTypingStat } from '../useAuth'
import { useGameSession, useResultKeys } from '../useGameSession'
import Keyboard from './Keyboard'
import { findKey, type Layout } from './keyboardLayouts'
import TargetText from './TargetText'
import { accuracyOf, wpmOf } from './typedChar'
import { useTypedText } from './useTypedText'

const BEST_KEY = 'typing-speed-best'
/** below this accuracy a run is key mashing, not a best score */
const BEST_MIN_ACCURACY = 90

interface Props {
  locale: string
}

const enWords = [
  'the', 'be', 'to', 'of', 'and', 'a', 'in', 'that', 'have', 'it',
  'for', 'not', 'on', 'with', 'he', 'as', 'you', 'do', 'at', 'this',
  'but', 'his', 'by', 'from', 'they', 'we', 'say', 'her', 'she', 'or',
  'an', 'will', 'my', 'one', 'all', 'would', 'there', 'their', 'what',
  'so', 'up', 'out', 'if', 'about', 'who', 'get', 'which', 'go', 'me',
  'when', 'make', 'can', 'like', 'time', 'no', 'just', 'him', 'know',
  'take', 'people', 'into', 'year', 'your', 'good', 'some', 'could',
  'them', 'see', 'other', 'than', 'then', 'now', 'look', 'only', 'come',
  'its', 'over', 'think', 'also', 'back', 'after', 'use', 'two', 'how',
  'our', 'work', 'first', 'well', 'way', 'even', 'new', 'want', 'because',
  'any', 'these', 'give', 'day', 'most', 'us', 'code', 'type', 'fast',
]

const trWords = [
  'bir', 'bu', 'ne', 've', 'ile', 'da', 'de', 'ben', 'sen', 'biz',
  'var', 'yok', 'her', 'çok', 'iyi', 'son', 'gün', 'olan', 'için',
  'daha', 'ama', 'hem', 'tam', 'yeni', 'eski', 'gibi', 'kadar', 'sonra',
  'önce', 'şimdi', 'zaman', 'gece', 'sabah', 'akşam', 'hafta', 'saat',
  'olmak', 'yapmak', 'gelmek', 'gitmek', 'bilmek', 'istemek', 'görmek',
  'vermek', 'almak', 'demek', 'bulmak', 'durmak', 'oturmak', 'kalkmak',
  'okumak', 'yazmak', 'düşünmek', 'konuşmak', 'anlamak', 'başlamak',
  'güzel', 'büyük', 'küçük', 'uzun', 'kısa', 'hızlı', 'yavaş',
  'kolay', 'doğru', 'yanlış', 'evet', 'hayır', 'belki', 'lütfen',
  'kod', 'hız', 'test', 'sayfa', 'tuş', 'ekran', 'program', 'yazılım',
]

function generateWords(pool: string[], count: number): string {
  const words: string[] = []
  for (let i = 0; i < count; i++) {
    words.push(pool[Math.floor(Math.random() * pool.length)])
  }
  return words.join(' ')
}

export default function SpeedChallenge({ locale }: Props) {
  const tr = locale === 'tr'
  const layout: Layout = tr ? 'tr' : 'en'
  const pool = tr ? trWords : enWords

  const [state, setState] = useState<'idle' | 'playing' | 'done'>('idle')
  const [text, setText] = useState('')
  const { run, view, press, reset } = useTypedText()
  const { typed, errors, startedAt } = view
  const [finalWpm, setFinalWpm] = useState(0)
  const [wpmHistory, setWpmHistory] = useState<number[]>([])
  const [bestWpm, setBestWpm] = useState(() => Number(localStorage.getItem(BEST_KEY)) || 0)
  const containerRef = useRef<HTMLDivElement>(null)

  useGameSession({
    playing: state === 'playing',
    focus: () => containerRef.current?.focus(),
    onQuit: () => setState('idle'),
  })
  const resultRef = useResultKeys(state === 'done', startGame)

  const next = text[typed.length]
  const keyDef = next ? findKey(layout, next) : undefined
  const elapsed = startedAt ? Date.now() - startedAt : 0
  const liveWpm = elapsed > 1000 ? wpmOf(typed.length, elapsed) : 0
  const accuracy = accuracyOf(typed, text)

  // One WPM sample a second, from the first key on
  useEffect(() => {
    if (state !== 'playing' || !startedAt) return
    const timer = setInterval(() => {
      const wpm = wpmOf(run.current.typed.length, Date.now() - startedAt)
      setWpmHistory((h) => [...h, wpm])
    }, 1000)
    return () => clearInterval(timer)
  }, [state, startedAt, run])

  function startGame() {
    setText(generateWords(pool, 40))
    reset()
    setWpmHistory([])
    setState('playing')
  }

  function handleKeyDown(e: KeyboardEvent) {
    const now = press(e, text)
    if (!now || now.typed.length < text.length) return
    const ms = Date.now() - now.startedAt
    const wpm = wpmOf(now.typed.length, ms)
    setFinalWpm(wpm)
    if (wpm > bestWpm && accuracyOf(now.typed, text) >= BEST_MIN_ACCURACY) {
      setBestWpm(wpm)
      localStorage.setItem(BEST_KEY, String(wpm))
    }
    setState('done')
    saveTypingStat({
      mode: 'speed',
      wpm,
      accuracy: accuracyOf(now.typed, text),
      duration_s: Math.round(ms / 1000),
      layout,
    })
  }

  // Simple ASCII WPM sparkline
  const maxWpm = Math.max(...wpmHistory, 1)
  const sparkBars = '▁▂▃▄▅▆▇█'

  return (
    <div className="space-y-6">
      {state === 'idle' && (
        <div className="text-center">
          <p className="mb-4 text-sm text-green-600">
            {tr
              ? 'Rastgele kelimelerle hız yarışı. En yüksek WPM skorunuzu kırın!'
              : 'Race through random words. Beat your best WPM score!'}
          </p>
          {bestWpm > 0 && (
            <p className="mb-4 text-sm text-green-700">
              {tr ? 'En iyi' : 'Best'}: <span className="font-mono text-green-400">{bestWpm} WPM</span>
            </p>
          )}
          <button type="button"
            onClick={startGame}
            className="rounded-lg bg-green-600 px-8 py-3 text-sm font-medium text-black transition hover:bg-green-500"
          >
            {tr ? 'Başla' : 'Start'}
          </button>
        </div>
      )}

      {state === 'playing' && (
        <div
          ref={containerRef}
          tabIndex={-1}
          role="application"
          aria-label={tr ? 'Yazma alanı' : 'Typing area'}
          onKeyDown={handleKeyDown}
          data-vim-insert
          className="outline-none"
        >
          <div className="mb-4 flex items-center justify-between text-xs text-green-700">
            <span className="text-lg font-bold text-green-400">{liveWpm} <span className="text-xs font-normal">WPM</span></span>
            <span>{accuracy}% {tr ? 'doğruluk' : 'accuracy'}</span>
            <span>{errors} {tr ? 'hata' : 'errors'}</span>
          </div>

          <TargetText text={text} typed={typed} />

          {wpmHistory.length > 5 && (
            <div className="mt-3 font-mono text-xs text-green-800">
              {wpmHistory.slice(-30).map((w) => {
                const idx = Math.min(Math.floor((w / maxWpm) * (sparkBars.length - 1)), sparkBars.length - 1)
                return sparkBars[idx]
              }).join('')}
            </div>
          )}

          <p className="mt-3 text-xs text-green-700">Esc: {tr ? 'bırak' : 'quit'}</p>

          <div className="mt-4">
            <Keyboard layout={layout} activeKey={keyDef?.key} activeFinger={keyDef?.finger} />
          </div>
        </div>
      )}

      {state === 'done' && (
        <div ref={resultRef} tabIndex={-1} className="space-y-6 text-center outline-none">
          <div className="rounded-xl bg-green-950/20 p-8">
            <p className="text-5xl font-bold text-green-400">{finalWpm}</p>
            <p className="mt-1 text-sm text-green-700">WPM</p>
            <div className="mt-6 flex justify-center gap-8">
              <div>
                <p className="text-2xl font-semibold text-green-400">{accuracy}%</p>
                <p className="text-xs text-green-700">{tr ? 'Doğruluk' : 'Accuracy'}</p>
              </div>
              <div>
                <p className="text-2xl font-semibold text-red-400">{errors}</p>
                <p className="text-xs text-green-700">{tr ? 'Hata' : 'Errors'}</p>
              </div>
              <div>
                <p className="text-2xl font-semibold text-amber-400">{bestWpm}</p>
                <p className="text-xs text-green-700">{tr ? 'En İyi' : 'Best'}</p>
              </div>
            </div>
            {accuracy < BEST_MIN_ACCURACY && (
              <p className="mt-4 text-xs text-green-700">
                {tr
                  ? `En iyi skor için doğruluk en az %${BEST_MIN_ACCURACY} olmalı.`
                  : `A best score needs at least ${BEST_MIN_ACCURACY}% accuracy.`}
              </p>
            )}
          </div>

          {wpmHistory.length > 2 && (
            <div className="rounded-lg bg-green-950/20 p-4">
              <p className="mb-2 text-xs text-green-700">{tr ? 'WPM Grafiği' : 'WPM Graph'}</p>
              <div className="flex h-16 items-end gap-px">
                {wpmHistory.map((w, i) => (
                  <div
                    key={i}
                    className="flex-1 rounded-t bg-green-500/60"
                    style={{ height: `${Math.max((w / maxWpm) * 100, 4)}%` }}
                  />
                ))}
              </div>
            </div>
          )}

          <button type="button"
            onClick={startGame}
            className="rounded-lg bg-green-600 px-8 py-3 text-sm font-medium text-black transition hover:bg-green-500"
          >
            {tr ? 'Tekrar Dene' : 'Try Again'}
          </button>
          <p className="text-xs text-green-700">Enter: {tr ? 'tekrar dene' : 'try again'}</p>
        </div>
      )}
    </div>
  )
}
