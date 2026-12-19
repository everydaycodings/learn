"use client"
// "Predict, then see": the reader commits to a guess, then the answer is shown with its reason.
// Wrong answers use neutral ink styling on purpose: red means "locked" in this site's diagrams.
import { useEffect, useId, useRef, useState, type ReactNode } from "react"
import { ArrowCounterClockwise, CheckCircle, Info } from "@phosphor-icons/react"
import "./predict.css"

type Status = "idle" | "wrong" | "right" | "shown"
export type PredictChoice = { value: string; label: string; mono?: boolean }
export type PredictPick = (s: { guess: string | null; revealed: boolean; answer: (v: string) => void }) => ReactNode

type Props = {
  answer: string // value of the correct choice
  hint: string // shown after a wrong guess
  why: ReactNode // shown once revealed
  reveal?: ReactNode // optional working, shown above `why`
  children: ReactNode // the question
} & ({ choices: PredictChoice[]; pick?: undefined } | { pick: PredictPick; choices?: undefined })

export function Predict({ answer, hint, why, reveal, children, choices, pick }: Props) {
  const uid = useId()
  const [status, setStatus] = useState<Status>("idle")
  const [guess, setGuess] = useState<string | null>(null)
  const [near, setNear] = useState(false)
  const revealed = status === "right" || status === "shown"
  const root = useRef<HTMLElement>(null)

  const guessed = (v: string) => {
    setGuess(v)
    setStatus(v === answer ? "right" : "wrong")
  }
  const reset = () => { setGuess(null); setStatus("idle") }

  // While this question is on screen inside a Scrolly, its pinned figure steps aside (see scrolly.css).
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { rootMargin: "-20% 0px -20% 0px" })
    io.observe(root.current!)
    return () => io.disconnect()
  }, [])
  useEffect(() => {
    const scr = root.current?.closest<HTMLElement>(".scr")
    if (!scr || !near) return
    scr.dataset.predict = revealed ? "revealed" : "open"
    return () => { delete scr.dataset.predict }
  }, [near, revealed])

  return (
    <section className="pd u-panel" ref={root} aria-labelledby={`${uid}-q`}>
      <div className="pd-q" id={`${uid}-q`}>{children}</div>

      {pick ? pick({ guess, revealed, answer: guessed }) : (
        <div className="pd-choices" role="group" aria-labelledby={`${uid}-q`}>
          {choices!.map((c) => (
            <button
              key={c.value}
              type="button"
              className={`u-choice${c.mono ? " mono" : ""}${revealed && c.value === answer ? " is-right" : ""}${status === "wrong" && c.value === guess ? " is-wrong" : ""}`}
              aria-pressed={guess === c.value}
              disabled={revealed}
              onClick={() => guessed(c.value)}
            >
              {c.label}
            </button>
          ))}
        </div>
      )}

      <div className="pd-result" role="status" aria-live="polite">
        {status === "right" && <p className="pd-verdict"><CheckCircle size={20} weight="fill" aria-hidden /> Correct.</p>}
        {status === "shown" && <p className="pd-verdict"><Info size={20} weight="fill" aria-hidden /> Here is the real answer.</p>}
        {status === "wrong" && <p className="pd-verdict"><Info size={20} weight="fill" aria-hidden /> Not quite. {hint}</p>}
      </div>

      {revealed && <div className="pd-reveal">{reveal}<div className="u-why">{why}</div></div>}

      <div className="pd-foot">
        {status === "wrong" && <button type="button" className="u-btn" onClick={reset}><ArrowCounterClockwise size={16} aria-hidden /> Try again</button>}
        {(status === "idle" || status === "wrong") && <button type="button" className="u-link" onClick={() => setStatus("shown")}>Show me</button>}
        {revealed && <button type="button" className="u-link" onClick={reset}>Predict again</button>}
      </div>
    </section>
  )
}
