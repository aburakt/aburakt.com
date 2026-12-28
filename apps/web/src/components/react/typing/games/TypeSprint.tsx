import { useEffect, useReducer, useRef, useState } from 'react'
import { saveTypingStat } from '../../useAuth'
import { wpmOf } from '../typedChar'
import { CurrentWord, type Phase, WordGame, WordInput } from './WordGame'

interface Props {
  locale: string
}

const enWords = [
  'function', 'return', 'const', 'import', 'export', 'default', 'class',
  'interface', 'string', 'number', 'boolean', 'object', 'array', 'promise',
  'async', 'await', 'throw', 'catch', 'finally', 'while', 'break', 'switch',
  'component', 'render', 'state', 'effect', 'props', 'context', 'reducer',
  'dispatch', 'action', 'payload', 'middleware', 'selector', 'callback',
  'typescript', 'javascript', 'react', 'angular', 'express', 'server',
]

const trWords = [
  'fonksiyon', 'döndür', 'sabit', 'içeaktar', 'dışaaktar', 'varsayılan',
  'arayüz', 'metin', 'sayı', 'mantıksal', 'nesne', 'dizi', 'sözveri',
  'eşzamansız', 'bekle', 'fırlat', 'yakala', 'sonunda', 'döngü', 'kır',
  'bileşen', 'çiz', 'durum', 'etki', 'özellik', 'bağlam', 'indirgeyici',
  'gönder', 'eylem', 'yük', 'aracı', 'seçici', 'geriçağırma',
  'programlama', 'geliştirme', 'sunucu', 'istemci', 'veritabanı', 'sorgu',
]

const DURATION = 30

const newGame = () => ({ queue: [] as string[], prev: '', input: '', words: 0, errors: 0, chars: 0, endsAt: 0 })

export default function TypeSprint({ locale }: Props) {
  const tr = locale === 'tr'
  const pool = tr ? trWords : enWords

  const [phase, setPhase] = useState<Phase>('idle')
  const [timeLeft, setTimeLeft] = useState(DURATION)
  // The game lives in a ref: keys and the timer may both change it before React renders
  const game = useRef(newGame())
  const [, render] = useReducer((n: number) => n + 1, 0)

  const g = game.current
  const wpm = wpmOf(g.chars, DURATION * 1000)
  const accuracy = g.words > 0 ? Math.round((g.words / (g.words + g.errors)) * 100) : 0

  function refill() {
    if (game.current.queue.length < 2) game.current.queue.push(...[...pool].sort(() => Math.random() - 0.5))
  }

  function startGame() {
    game.current = { ...newGame(), endsAt: Date.now() + DURATION * 1000 }
    refill()
    setTimeLeft(DURATION)
    setPhase('playing')
  }

  useEffect(() => {
    if (phase !== 'playing') return
    const timer = setInterval(() => {
      const left = Math.max(Math.ceil((game.current.endsAt - Date.now()) / 1000), 0)
      setTimeLeft(left)
      if (left === 0) setPhase('done')
    }, 200)
    return () => clearInterval(timer)
  }, [phase])

  useEffect(() => {
    if (phase !== 'done') return
    saveTypingStat({ mode: 'game', wpm, accuracy, duration_s: DURATION, layout: tr ? 'tr' : 'en' })
  }, [phase, wpm, accuracy, tr])

  function handleInput(value: string) {
    const now = game.current
    if (!value.endsWith(' ')) {
      now.input = value
    } else {
      now.input = ''
      // a stray space before the word is not an attempt
      const typed = value.trim()
      if (typed) {
        const word = now.queue.shift() ?? ''
        if (typed === word) {
          now.words++
          now.chars += word.length + 1
        } else now.errors++
        now.prev = word
        refill()
      }
    }
    render()
  }

  return (
    <WordGame
      tr={tr}
      title="🏃 Type Sprint"
      description={
        tr
          ? `${DURATION} saniyede mümkün olduğunca çok kelime yazın. Boşluk ile onaylayın.`
          : `Type as many words as you can in ${DURATION} seconds. Press space to submit.`
      }
      phase={phase}
      onStart={startGame}
      onQuit={() => setPhase('idle')}
      result={
        <div className="rounded-lg bg-green-500/10 p-6">
          <p className="text-4xl font-bold text-green-400">{g.words}</p>
          <p className="text-sm text-green-700">{tr ? 'kelime' : 'words'}</p>
          <div className="mt-4 flex justify-center gap-6">
            <div>
              <p className="text-xl font-semibold text-green-400">{wpm}</p>
              <p className="text-xs text-green-700">WPM</p>
            </div>
            <div>
              <p className="text-xl font-semibold text-red-400">{g.errors}</p>
              <p className="text-xs text-green-700">{tr ? 'Hata' : 'Errors'}</p>
            </div>
            <div>
              <p className="text-xl font-semibold text-cyan-400">{accuracy}%</p>
              <p className="text-xs text-green-700">{tr ? 'Doğruluk' : 'Accuracy'}</p>
            </div>
          </div>
        </div>
      }
    >
      {(inputRef) => (
        <div className="mt-4 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-2xl font-bold text-green-400">{timeLeft}s</span>
            <span className="text-sm text-green-700">
              {g.words} {tr ? 'kelime' : 'words'} · {g.errors} {tr ? 'hata' : 'errors'}
            </span>
          </div>

          <div className="h-1 overflow-hidden rounded-full bg-green-900/30">
            <div
              className="h-full bg-green-500 transition-all"
              style={{ width: `${(timeLeft / DURATION) * 100}%` }}
            />
          </div>

          <div className="flex items-center justify-center gap-3 py-6">
            <span className="font-mono text-sm text-green-800">{g.prev}</span>
            <div className="rounded-lg bg-black px-6 py-4 text-center">
              <CurrentWord word={g.queue[0]} input={g.input} className="text-2xl" />
            </div>
            <span className="font-mono text-sm text-green-800">{g.queue[1]}</span>
          </div>

          <WordInput tr={tr} ref={inputRef} value={g.input} onChange={handleInput} className="text-center text-lg" />
        </div>
      )}
    </WordGame>
  )
}
