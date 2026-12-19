"use client"

import { useId, useState } from "react"
import { CheckCircleIcon, XCircleIcon } from "@phosphor-icons/react"

/** One self-check question. Nothing is stored. `answer` is the index of the correct option. */
export function Check({ question, options, answer, children }: { question: string; options: string[]; answer: number; children: React.ReactNode }) {
  const name = useId()
  const [picked, setPicked] = useState<number | null>(null)
  const [done, setDone] = useState(false)
  const right = picked === answer

  return (
    <form className="u-panel l-check" onSubmit={(e) => { e.preventDefault(); if (picked !== null) setDone(true) }}>
      <fieldset>
        <legend>{question}</legend>
        {options.map((o, i) => (
          <label key={i} className={done && i === answer ? "is-right" : done && i === picked ? "is-wrong" : undefined}>
            <input type="radio" name={name} value={i} checked={picked === i} disabled={done && right} onChange={() => { setPicked(i); setDone(false) }} />
            <span>{o}</span>
          </label>
        ))}
      </fieldset>
      <div className="l-check-foot">
        {!(done && right) && <button type="submit" className="u-btn" disabled={picked === null}>Check answer</button>}
        <div role="status" className="l-check-result">
          {done && (
            <>
              <p className={right ? "is-right" : "is-wrong"}>
                {right ? <CheckCircleIcon size={20} weight="fill" aria-hidden /> : <XCircleIcon size={20} weight="fill" aria-hidden />}
                {right ? "Correct." : "Not quite. Try another option."}
              </p>
              {right && <div className="u-why">{children}</div>}
            </>
          )}
        </div>
      </div>
    </form>
  )
}
