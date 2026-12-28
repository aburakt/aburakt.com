import { useState } from 'react'
import { saveTypingStat } from '../useAuth'
import { useResultKeys } from '../useGameSession'
import type { Layout } from './keyboardLayouts'
import { lessons } from './lessonData'
import type { TypingStats } from './TypingEngine'
import TypingEngine from './TypingEngine'

interface Props {
  locale: string
}

export default function TypingLessons({ locale }: Props) {
  const tr = locale === 'tr'
  const layout: Layout = tr ? 'tr' : 'en'
  const [selectedLesson, setSelectedLesson] = useState<string | null>(null)
  /** results of the current run through the lesson, one per typed text */
  const [results, setResults] = useState<TypingStats[]>([])
  const [textIndex, setTextIndex] = useState(0)
  const [finished, setFinished] = useState<Set<string>>(new Set())
  const [attempt, setAttempt] = useState(0)

  const lesson = lessons.find((l) => l.id === selectedLesson)
  const texts = lesson ? (tr ? lesson.textsTr : lesson.texts) : []
  const isTextDone = results.length > textIndex
  const isLessonDone = lesson !== undefined && results.length >= texts.length
  const resultRef = useResultKeys(isTextDone, () => (isLessonDone ? openLesson(null) : setTextIndex(textIndex + 1)))

  function openLesson(id: string | null) {
    setSelectedLesson(id)
    setResults([])
    setTextIndex(0)
    setAttempt((n) => n + 1)
  }

  function handleComplete(stats: TypingStats) {
    if (!lesson) return
    setResults([...results, stats])
    if (results.length + 1 >= texts.length) setFinished(new Set(finished).add(lesson.id))
    saveTypingStat({ mode: 'lesson', wpm: stats.wpm, accuracy: stats.accuracy, duration_s: stats.time, layout })
  }

  const average = (field: 'wpm' | 'accuracy') =>
    Math.round(results.reduce((sum, r) => sum + r[field], 0) / results.length)

  if (!lesson) {
    return (
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          {lessons.map((l) => {
            // the home row of a Turkish Q keyboard has no ;
            const keys = tr ? l.keys.filter((k) => k !== ';') : l.keys
            return (
              <button type="button"
                key={l.id}
                onClick={() => openLesson(l.id)}
                className="group rounded-xl border border-green-900/30 bg-green-950/20 p-5 text-left transition hover:border-green-500/50"
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-green-400 group-hover:text-green-300">
                    {tr ? l.titleTr : l.title}
                  </h3>
                  {finished.has(l.id) && <span className="text-green-400">✓</span>}
                </div>
                <p className="mt-1 text-sm text-green-700">
                  {tr ? l.descriptionTr : l.description}
                </p>
                {keys.length > 0 && (
                  <div className="mt-3 flex gap-1">
                    {keys.slice(0, 8).map((k) => (
                      <span key={k} className="rounded bg-green-900/30 px-2 py-0.5 font-mono text-xs text-green-400">
                        {k}
                      </span>
                    ))}
                    {keys.length > 8 && (
                      <span className="text-xs text-green-700">+{keys.length - 8}</span>
                    )}
                  </div>
                )}
              </button>
            )
          })}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <button type="button" onClick={() => openLesson(null)} className="text-sm text-green-400 hover:text-green-300">
          ← {tr ? 'Dersler' : 'Lessons'}
        </button>
        <span className="text-xs text-green-700">
          {textIndex + 1} / {texts.length}
        </span>
      </div>

      <div>
        <h2 className="text-xl font-semibold text-green-400">{tr ? lesson.titleTr : lesson.title}</h2>
        <p className="mt-1 text-sm text-green-700">{tr ? lesson.descriptionTr : lesson.description}</p>
      </div>

      <div className="h-1 overflow-hidden rounded-full bg-green-900/30">
        <div
          className="h-full bg-green-500 transition-all"
          style={{ width: `${(results.length / texts.length) * 100}%` }}
        />
      </div>

      <TypingEngine
        key={`${attempt}-${textIndex}`}
        text={texts[textIndex]}
        layout={layout}
        onComplete={handleComplete}
        onQuit={() => openLesson(null)}
      />

      {isTextDone && (
        <div ref={resultRef} tabIndex={-1} className="space-y-4 text-center outline-none">
          {!isLessonDone && (
            <div className="flex justify-center">
              <button type="button"
                onClick={() => setTextIndex(textIndex + 1)}
                className="rounded-lg bg-green-600 px-6 py-2 text-sm font-medium text-black transition hover:bg-green-500"
              >
                {tr ? 'Sonraki Metin' : 'Next Text'} →
              </button>
            </div>
          )}

          {isLessonDone && (
            <div className="space-y-4 text-center">
              <div className="rounded-lg bg-green-500/10 p-4">
                <p className="text-lg font-semibold text-green-400">
                  {tr ? 'Ders Tamamlandı!' : 'Lesson Complete!'}
                </p>
                <p className="mt-1 text-sm text-green-700">
                  {tr ? 'Ortalama' : 'Average'} WPM: {average('wpm')}
                  {' · '}
                  {tr ? 'Doğruluk' : 'Accuracy'}: {average('accuracy')}%
                </p>
              </div>
              <div className="flex justify-center gap-3">
                <button type="button"
                  onClick={() => openLesson(lesson.id)}
                  className="rounded-lg border border-green-900/30 px-4 py-2 text-sm text-green-400 transition hover:border-green-500/50"
                >
                  {tr ? 'Tekrarla' : 'Retry'}
                </button>
                <button type="button"
                  onClick={() => openLesson(null)}
                  className="rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-black transition hover:bg-green-500"
                >
                  {tr ? 'Diğer Dersler' : 'Other Lessons'}
                </button>
              </div>
            </div>
          )}
          <p className="text-xs text-green-700">
            Enter: {isLessonDone ? (tr ? 'diğer dersler' : 'other lessons') : tr ? 'sonraki metin' : 'next text'}
          </p>
        </div>
      )}
    </div>
  )
}
