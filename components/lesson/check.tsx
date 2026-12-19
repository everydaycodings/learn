"use client"

import { useId, useState } from "react"
import { CheckCircleIcon, XCircleIcon } from "@phosphor-icons/react"
import "./memory.css"

/**
 * One self-check question. Nothing is stored. `answer` is the index of the correct option.
 * `whys[i]` explains why option i is wrong (shown after that pick); `hints` are revealed one at a time after a wrong pick,
 * then "Show the answer". With hints, the right option stays unmarked until it is found or shown.
 */
export function Check({ question, options, answer, whys, hints, children }: { question: string; options: string[]; answer: number; whys?: (string | null)[]; hints?: string[]; children: React.ReactNode }) {
  const name = useId()
  const [picked, setPicked] = useState<number | null>(null)
  const [done, setDone] = useState(false)
  const [shown, setShown] = useState(0) // hints revealed
  const [given, setGiven] = useState(false) // the answer was revealed, not found
  const right = picked === answer
  const solved = (done && right) || given
  const wrong = done && !right && !given
  const why = wrong && picked !== null ? whys?.[picked] : null

  return (
    <form className="u-panel l-check" onSubmit={(e) => { e.preventDefault(); if (picked !== null) setDone(true) }}>
      <fieldset>
        <legend>{question}</legend>
        {options.map((o, i) => (
          <label key={i} className={(solved || (done && !hints)) && i === answer ? "is-right" : done && i === picked ? "is-wrong" : undefined}>
            <input type="radio" name={name} value={i} checked={given ? i === answer : picked === i} disabled={solved} onChange={() => { setPicked(i); setDone(false) }} />
            <span>{o}</span>
          </label>
        ))}
      </fieldset>
      <div className="l-check-foot">
        {!solved && <button type="submit" className="u-btn" disabled={picked === null}>Check answer</button>}
        <div role="status" className="l-check-result">
          {(done || given) && (
            <>
              <p className={solved ? "is-right" : "is-wrong"}>
                {solved ? <CheckCircleIcon size={20} weight="fill" aria-hidden /> : <XCircleIcon size={20} weight="fill" aria-hidden />}
                {given ? "Here is the answer." : right ? "Correct." : "Not quite. Try another option."}
              </p>
              {why && <p className="u-why mem-why">{why}</p>}
              {wrong && hints && shown > 0 && (
                <ol className="u-why mem-hints">
                  {hints.slice(0, shown).map((h, i) => <li key={i}>{h}</li>)}
                </ol>
              )}
              {solved && <div className="u-why">{children}</div>}
            </>
          )}
        </div>
      </div>
      {wrong && hints && (
        <div className="mem-actions">
          {shown < hints.length
            ? <button type="button" className="u-btn-quiet" onClick={() => setShown(shown + 1)}>{shown ? "Another hint" : "Show a hint"}</button>
            : <button type="button" className="u-btn-quiet" onClick={() => setGiven(true)}>Show the answer</button>}
        </div>
      )}
    </form>
  )
}
