"use client"

import { useId, useState } from "react"
import "./memory.css"

/** Explain it in your own words, then compare with a model answer and tick the points you covered. Not graded; nothing is saved or sent. */
export function ExplainBack({ prompt, points, children }: { prompt: string; points: string[]; children: React.ReactNode }) {
  const id = useId()
  const [text, setText] = useState("")
  const [open, setOpen] = useState(false)
  const [ticked, setTicked] = useState<boolean[]>(() => points.map(() => false))
  const count = ticked.filter(Boolean).length

  return (
    <section className="u-panel mem-eb" aria-labelledby={`${id}-p`}>
      <label id={`${id}-p`} htmlFor={`${id}-t`} className="mem-prompt">{prompt}</label>
      <textarea id={`${id}-t`} className="mem-text" rows={4} value={text} onChange={(e) => setText(e.target.value)} aria-describedby={`${id}-n`} />
      <p id={`${id}-n`} className="u-cap">In your own words. It stays in this tab: nothing is saved or sent.</p>
      {!open && (
        <div className="mem-actions">
          <button type="button" className="u-btn" onClick={() => setOpen(true)}>Compare</button>
          <span className="u-cap">You can compare without writing.</span>
        </div>
      )}
      {open && (
        <div className="mem-compare">
          <div className="mem-cols">
            <div>
              <h4>What you wrote</h4>
              {text.trim() ? <p className="mem-mine">{text}</p> : <p className="u-cap">Nothing written. That is fine: read the model answer, then tick what you already knew.</p>}
            </div>
            <div>
              <h4>A model answer</h4>
              <div className="mem-model">{children}</div>
            </div>
          </div>
          <fieldset className="mem-points">
            <legend>Did your answer cover these?</legend>
            {points.map((p, i) => (
              <label key={i}>
                <input type="checkbox" checked={ticked[i]} onChange={(e) => setTicked(ticked.map((t, j) => (j === i ? e.target.checked : t)))} />
                <span>{p}</span>
              </label>
            ))}
          </fieldset>
          <p role="status" className="u-cap">{count} of {points.length} covered. Whatever you missed is worth one more read.</p>
        </div>
      )}
    </section>
  )
}
