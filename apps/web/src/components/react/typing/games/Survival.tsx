import { useEffect, useReducer, useRef, useState } from 'react'
import { saveTypingStat } from '../../useAuth'
import { wpmOf } from '../typedChar'
import { CurrentWord, type Phase, WordGame, WordInput } from './WordGame'

interface Props {
  locale: string
}

const enWords = [
  'a', 'I', 'to', 'the', 'and', 'is', 'in', 'it', 'of', 'for',
  'on', 'you', 'do', 'my', 'we', 'go', 'no', 'up', 'if', 'so',
  'be', 'he', 'me', 'or', 'an', 'at', 'as', 'by', 'us', 'am',
  'code', 'type', 'fast', 'key', 'word', 'test', 'run', 'app', 'web',
  'dev', 'bug', 'fix', 'log', 'git', 'api', 'css', 'dom', 'map',
  'node', 'loop', 'data', 'file', 'port', 'link', 'push', 'pull',
  'react', 'state', 'async', 'fetch', 'build', 'clean', 'start',
  'component', 'function', 'variable', 'interface', 'typescript',
  'development', 'programming', 'application', 'performance',
]

const trWords = [
  'a', 'o', 'bu', 'ne', 've', 'de', 'da', 'mi', 'ki', 'ya',
  'bir', 'var', 'yok', 'ben', 'sen', 'biz', 'siz', 'iyi', 'çok',
  'kod', 'hız', 'tuş', 'yaz', 'oku', 'sil', 'bul', 'çiz', 'aç',
  'dosya', 'veri', 'sayfa', 'ekran', 'satır', 'dizin', 'değer',
  'başla', 'bitir', 'kaydet', 'temiz', 'hızlı', 'kolay', 'doğru',
  'fonksiyon', 'değişken', 'arayüz', 'bileşen', 'geliştirme',
  'programlama', 'uygulama', 'performans', 'veritabanı',
]

const LIVES = 3

/** The higher the score, the longer the words */
function pickWord(pool: string[], score: number, previous: string): string {
  const maxLength = score < 5 ? 3 : score < 15 ? 5 : score < 30 ? 8 : Number.POSITIVE_INFINITY
  const words = pool.filter((w) => w.length <= maxLength && w !== previous)
  return words[Math.floor(Math.random() * words.length)]
}

/** 5 seconds for the first word, 1.5 at the end */
const timeFor = (score: number) => Math.max(5000 - score * 100, 1500)

const newGame = () => ({
  word: '',
  input: '',
  score: 0,
  streak: 0,
  lives: LIVES,
  chars: 0,
  startedAt: Date.now(),
  wordAt: Date.now(),
})

export default function Survival({ locale }: Props) {
  const tr = locale === 'tr'
  const pool = tr ? trWords : enWords

  const [phase, setPhase] = useState<Phase>('idle')
  // The game lives in a ref: keys and the timer may both change it before React renders
  const game = useRef(newGame())
  const [, render] = useReducer((n: number) => n + 1, 0)

  function nextWord() {
    const g = game.current
    g.word = pickWord(pool, g.score, g.word)
    g.input = ''
    g.wordAt = Date.now()
  }

  function loseLife() {
    const g = game.current
    g.lives--
    g.streak = 0
    g.input = ''
    if (g.lives > 0) return
    setPhase('done')
    const elapsed = Date.now() - g.startedAt
    saveTypingStat({
      mode: 'game',
      wpm: wpmOf(g.chars, elapsed),
      accuracy: Math.round((g.score / (g.score + LIVES)) * 100),
      duration_s: Math.round(elapsed / 1000),
      layout: tr ? 'tr' : 'en',
    })
  }

  function startGame() {
    game.current = newGame()
    nextWord()
    setPhase('playing')
  }

  // the timer has to call this render's functions, not those of the first one
  const tick = useRef(() => {})
  tick.current = () => {
    const g = game.current
    if (Date.now() - g.wordAt >= timeFor(g.score)) {
      loseLife()
      if (g.lives > 0) nextWord()
    }
    render()
  }
  useEffect(() => {
    if (phase !== 'playing') return
    const timer = setInterval(() => tick.current(), 50)
    return () => clearInterval(timer)
  }, [phase])

  function handleInput(value: string) {
    const g = game.current
    if (g.lives === 0) return
    const typed = value.trim()
    if (!value.endsWith(' ')) g.input = value
    // a stray space before the word is not an attempt
    else if (!typed) g.input = ''
    else if (typed === g.word) {
      g.score++
      g.streak++
      g.chars += g.word.length + 1
      nextWord()
    } else loseLife()
    render()
  }

  const g = game.current
  const maxTime = timeFor(g.score)
  const timePercent = Math.max(100 - ((Date.now() - g.wordAt) / maxTime) * 100, 0)
  const timeColor = timePercent > 50 ? 'bg-green-500' : timePercent > 25 ? 'bg-yellow-500' : 'bg-red-500'

  return (
    <WordGame
      tr={tr}
      title="💀 Survival"
      description={
        tr
          ? 'Her kelimeyi süre dolmadan yazıp boşluk ile onaylayın. Zorluk giderek artar. 3 can hakkınız var.'
          : 'Type each word before time runs out, press space to submit. Difficulty increases. You have 3 lives.'
      }
      phase={phase}
      onStart={startGame}
      onQuit={() => setPhase('idle')}
      result={
        <div className="rounded-lg bg-green-500/10 p-6">
          <p className="text-4xl font-bold text-green-400">{g.score}</p>
          <p className="text-sm text-green-700">{tr ? 'kelime' : 'words'}</p>
        </div>
      }
    >
      {(inputRef) => (
        <div className="mt-4 space-y-4">
          <div className="flex items-center justify-between text-xs text-green-700">
            <span>
              {tr ? 'Skor' : 'Score'}: <span className="text-green-400 font-bold">{g.score}</span>
            </span>
            <span>
              {tr ? 'Seri' : 'Streak'}: <span className="text-amber-400">{g.streak}</span>
            </span>
            <span className="text-lg">{'❤️'.repeat(g.lives)}</span>
          </div>

          <div className="h-2 overflow-hidden rounded-full bg-green-900/30">
            <div
              className={`h-full transition-all duration-100 ${timeColor}`}
              style={{ width: `${timePercent}%` }}
            />
          </div>

          <div className="rounded-lg bg-black px-6 py-8 text-center">
            <CurrentWord word={g.word} input={g.input} className="text-3xl" />
          </div>

          <WordInput tr={tr} ref={inputRef} value={g.input} onChange={handleInput} className="text-center text-lg" />
        </div>
      )}
    </WordGame>
  )
}
