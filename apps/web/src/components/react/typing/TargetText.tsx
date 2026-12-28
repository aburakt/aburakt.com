interface Props {
  text: string
  typed: string
}

/** The text to type: right letters green, wrong ones red, the next one marked */
export default function TargetText({ text, typed }: Props) {
  const pos = typed.length
  return (
    <div className="rounded-lg border border-green-900/30 bg-black p-6 font-mono text-lg leading-relaxed tracking-wide">
      {text.split('').map((char, i) => {
        let cls = 'text-green-800'
        if (i < pos) {
          cls = typed[i] === char ? 'text-green-400' : 'text-red-400 underline'
        } else if (i === pos) {
          cls = 'bg-green-500/30 text-green-400 border-b-2 border-green-500'
        }
        return (
          <span key={i} className={cls}>
            {char === ' ' && i === pos ? '\u00A0' : char}
          </span>
        )
      })}
    </div>
  )
}
