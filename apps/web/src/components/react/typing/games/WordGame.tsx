import { type ReactNode, type Ref, useRef } from 'react'
import { useGameSession, useResultKeys } from '../../useGameSession'

export type Phase = 'idle' | 'playing' | 'done'

interface Props {
  tr: boolean
  title: string
  description: string
  phase: Phase
  onStart: () => void
  /** `interrupted`: another game on the page was started */
  onQuit: (interrupted: boolean) => void
  /** the running game; attach the ref to its input */
  children: (inputRef: Ref<HTMLInputElement>) => ReactNode
  result: ReactNode
}

/** Card, start and result screens and keyboard rules shared by the word games */
export function WordGame({ tr, title, description, phase, onStart, onQuit, children, result }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  useGameSession({ playing: phase === 'playing', focus: () => inputRef.current?.focus(), onQuit })
  const resultRef = useResultKeys(phase === 'done', onStart)

  return (
    <div className="rounded-xl border border-green-900/30 bg-green-950/20 p-6">
      <h2 className="text-lg font-semibold text-green-400">{title}</h2>
      <p className="mt-1 text-sm text-green-600">{description}</p>

      {phase === 'idle' && (
        <button
          type="button"
          onClick={onStart}
          className="mt-4 rounded-lg bg-green-600 px-6 py-2 text-sm font-medium text-black transition hover:bg-green-500"
        >
          {tr ? 'Başla' : 'Start'}
        </button>
      )}

      {phase === 'playing' && (
        <>
          {children(inputRef)}
          <p className="mt-2 text-xs text-green-700">Esc: {tr ? 'bırak' : 'quit'}</p>
        </>
      )}

      {phase === 'done' && (
        <div ref={resultRef} tabIndex={-1} className="mt-4 space-y-4 text-center outline-none">
          {result}
          <button
            type="button"
            onClick={onStart}
            className="rounded-lg bg-green-600 px-6 py-2 text-sm font-medium text-black transition hover:bg-green-500"
          >
            {tr ? 'Tekrar Oyna' : 'Play Again'}
          </button>
          <p className="text-xs text-green-700">Enter: {tr ? 'tekrar oyna' : 'play again'}</p>
        </div>
      )}
    </div>
  )
}

interface InputProps {
  tr: boolean
  ref: Ref<HTMLInputElement>
  value: string
  onChange: (value: string) => void
  className?: string
}

export function WordInput({ tr, ref, value, onChange, className = '' }: InputProps) {
  return (
    <input
      ref={ref}
      aria-label={tr ? 'Kelimeyi yazın' : 'Type the word'}
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`w-full rounded-lg border border-green-900/30 bg-black px-4 py-2 font-mono text-green-400 outline-none focus:border-green-500 ${className}`}
      autoComplete="off"
      autoCorrect="off"
      autoCapitalize="off"
      spellCheck={false}
    />
  )
}

/** The word to type, wrong letters in red */
export function CurrentWord({ word, input, className }: { word: string; input: string; className: string }) {
  return (
    <p className={`font-mono font-bold text-green-400 ${className}`} data-current-word={word}>
      {word.split('').map((char, i) => (
        <span key={i} className={i < input.length && input[i] !== char ? 'text-red-400' : 'text-green-400'}>
          {char}
        </span>
      ))}
    </p>
  )
}
