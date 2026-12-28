import { useEffect, useReducer, useRef, useState } from 'react'
import { saveTypingStat } from '../../useAuth'
import { wpmOf } from '../typedChar'
import { type Phase, WordGame, WordInput } from './WordGame'

interface Props {
  locale: string
}

interface FallingWord {
  id: number
  word: string
  x: number
  y: number
  speed: number
}

const enWords = [
  'code', 'type', 'fast', 'key', 'word', 'rain', 'game', 'test', 'run', 'bug',
  'fix', 'dev', 'app', 'web', 'api', 'log', 'git', 'npm', 'css', 'dom',
  'map', 'set', 'get', 'put', 'end', 'new', 'old', 'big', 'red', 'top',
  'node', 'loop', 'func', 'data', 'file', 'path', 'port', 'host', 'link',
  'push', 'pull', 'fork', 'diff', 'hash', 'sort', 'trim', 'join', 'find',
  'react', 'state', 'props', 'async', 'await', 'fetch', 'parse', 'merge',
  'build', 'clean', 'watch', 'start', 'debug', 'stack', 'queue', 'array',
]

const trWords = [
  'kod', 'hız', 'tuş', 'yaz', 'oku', 'sil', 'bul', 'çiz', 'aç', 'kur',
  'web', 'uç', 'alt', 'üst', 'son', 'baş', 'tam', 'boş', 'dol', 'dur',
  'git', 'gel', 'ver', 'al', 'de', 'yap', 'bak', 'bil', 'gör', 'sat',
  'dosya', 'veri', 'sayfa', 'ekran', 'satır', 'dizin', 'hücre',
  'yazı', 'alan', 'renk', 'boyut', 'değer', 'girdi', 'çıktı',
  'başla', 'bitir', 'kaydet', 'temiz', 'hızlı', 'kolay', 'doğru',
]

const MAX_MISSED = 5

const newGame = () => ({
  words: [] as FallingWord[],
  input: '',
  score: 0,
  missed: 0,
  combo: 0,
  maxCombo: 0,
  chars: 0,
  nextId: 0,
  startedAt: Date.now(),
  spawnedAt: Date.now(),
  frameAt: Date.now(),
})

export default function WordRain({ locale }: Props) {
  const tr = locale === 'tr'
  const pool = tr ? trWords : enWords

  const [phase, setPhase] = useState<Phase>('idle')
  // The game lives in a ref: keys and the frame loop may both change it before React renders
  const game = useRef(newGame())
  const [, render] = useReducer((n: number) => n + 1, 0)

  const g = game.current
  const level = Math.floor(g.score / 10) + 1

  function startGame() {
    game.current = newGame()
    setPhase('playing')
  }

  function finish() {
    const { chars, score, missed, startedAt } = game.current
    setPhase('done')
    const elapsed = Date.now() - startedAt
    saveTypingStat({
      mode: 'game',
      wpm: wpmOf(chars, elapsed),
      accuracy: score > 0 ? Math.round((score / (score + missed)) * 100) : 0,
      duration_s: Math.round(elapsed / 1000),
      layout: tr ? 'tr' : 'en',
    })
  }

  // the frame loop has to call this render's function, not that of the first one
  const step = useRef(() => {})
  step.current = () => {
    const now = Date.now()
    if (now - g.spawnedAt > Math.max(2000 - level * 200, 800)) {
      g.spawnedAt = now
      g.words.push({
        id: g.nextId++,
        word: pool[Math.floor(Math.random() * pool.length)],
        x: Math.random() * 80 + 10,
        y: 0,
        speed: 0.3 + level * 0.1 + Math.random() * 0.2,
      })
    }

    // Speed is tuned per 60 fps frame; scale by real elapsed time so the game
    // is not twice as fast on a 120 Hz screen.
    const frames = Math.min((now - g.frameAt) / (1000 / 60), 4)
    g.frameAt = now
    for (const w of g.words) w.y += w.speed * frames
    const landed = g.words.filter((w) => w.y >= 100).length
    if (landed > 0) {
      g.words = g.words.filter((w) => w.y < 100)
      g.missed = Math.min(g.missed + landed, MAX_MISSED)
      g.combo = 0
      if (g.missed === MAX_MISSED) finish()
    }
    render()
  }
  useEffect(() => {
    if (phase !== 'playing') return
    let frame = requestAnimationFrame(function loop() {
      frame = requestAnimationFrame(loop)
      step.current()
    })
    return () => cancelAnimationFrame(frame)
  }, [phase])

  const lower = (s: string) => s.toLocaleLowerCase(tr ? 'tr' : 'en')

  function handleInput(value: string) {
    const typed = lower(value.trim())
    const submitted = value.endsWith(' ')
    // the one closest to the ground, when the same word falls twice
    const match = g.words.filter((w) => w.word === typed).sort((a, b) => b.y - a.y)[0]
    // "al" while "alan" is falling too: wait for the next letter or for Space
    const ambiguous = g.words.some((w) => w.word !== typed && w.word.startsWith(typed))
    if (match && (submitted || !ambiguous)) {
      g.words = g.words.filter((w) => w !== match)
      g.score++
      g.chars += match.word.length
      g.combo++
      g.maxCombo = Math.max(g.maxCombo, g.combo)
      g.input = ''
    } else g.input = submitted ? '' : value
    render()
  }

  return (
    <WordGame
      tr={tr}
      title="🌧️ Word Rain"
      description={
        tr
          ? 'Düşen kelimeleri yere ulaşmadan önce yazın. 5 kelime kaçırırsanız oyun biter. Boşluk kutuyu temizler.'
          : 'Type falling words before they hit the ground. Miss 5 and the game is over. Space clears the box.'
      }
      phase={phase}
      onStart={startGame}
      onQuit={(interrupted) => (interrupted ? setPhase('idle') : finish())}
      result={
        <div className="rounded-lg bg-green-500/10 p-4">
          <p className="text-lg font-semibold text-green-400">
            {tr ? 'Skor' : 'Score'}: {g.score}
          </p>
          <p className="mt-1 text-sm text-green-700">
            {tr ? 'En yüksek kombo' : 'Max combo'}: {g.maxCombo} · {tr ? 'Seviye' : 'Level'}: {level}
          </p>
        </div>
      }
    >
      {(inputRef) => (
        <div className="mt-4 space-y-2">
          <div className="flex items-center justify-between text-xs text-green-700">
            <span>
              {tr ? 'Skor' : 'Score'}: <span className="text-green-400">{g.score}</span>
            </span>
            <span>
              {tr ? 'Kombo' : 'Combo'}: <span className="text-amber-400">{g.combo}</span>
            </span>
            <span>
              {tr ? 'Seviye' : 'Level'}: {level}
            </span>
            <span className="text-red-400">
              {'❤'.repeat(MAX_MISSED - g.missed)}
              {'🖤'.repeat(g.missed)}
            </span>
          </div>

          <div className="relative h-64 overflow-hidden rounded-lg border border-green-900/30 bg-black">
            {g.words.map((w) => {
              const typed = g.input && w.word.startsWith(lower(g.input)) ? g.input.length : 0
              return (
                <div
                  key={w.id}
                  data-word={w.word}
                  className="absolute font-mono text-sm font-medium text-green-600 transition-none"
                  style={{ left: `${w.x}%`, top: `${w.y}%`, transform: 'translateX(-50%)' }}
                >
                  <span className="text-green-300">{w.word.slice(0, typed)}</span>
                  {w.word.slice(typed)}
                </div>
              )
            })}
            <div className="absolute bottom-0 left-0 right-0 h-px bg-red-500/50" />
          </div>

          <WordInput tr={tr} ref={inputRef} value={g.input} onChange={handleInput} />
        </div>
      )}
    </WordGame>
  )
}
