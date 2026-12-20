"use client"
// Level 2: slide the English letter frequencies over the counts of a locked text and watch for a fit.
import { useId, useMemo, useState } from "react"
import { ENGLISH, countLetters, scoreShift } from "@/lib/classical"
import { Bars } from "./bars"
import { NAMES, TEXTS, englishAt, letter, share, top, type TextId } from "./data"
import "./classical.css"

const IDS: TextId[] = ["caesar", "substitution", "vigenere", "plain"]
const ENGLISH_SELF = ENGLISH.reduce((a, p) => a + p * p, 0) / 1000 // what English scores against itself, per letter
const FLAT = 1000 / 26 // what random letters score, per letter

export function FreqLab() {
  const uid = useId()
  const [id, setId] = useState<TextId>("caesar")
  const [shift, setShift] = useState(0)
  const r = useMemo(() => {
    const text = TEXTS[id], counts = countLetters(text), n = text.length
    const fit = Array.from({ length: 26 }, (_, s) => scoreShift(counts, s) / n)
    return { shares: share(text), fit, best: fit.indexOf(Math.max(...fit)) }
  }, [id])
  const now = r.fit[shift], best = r.fit[r.best]
  const verdict = best >= 60
    ? shift === r.best ? `A fit: the bars line up at shift ${shift}, so this text is a single shift of English.` : `Not yet. The best fit is at shift ${r.best}, which scores ${best.toFixed(1)}.`
    : `No shift fits. Even the best, shift ${r.best}, scores only ${best.toFixed(1)}, well below the ${ENGLISH_SELF.toFixed(1)} of real English.`

  return (
    <section className="cls-lab u-panel" aria-label="Slide English over the counts">
      <div className="cls-tabs" role="group" aria-label="Which text to count">
        {IDS.map((t) => <button key={t} type="button" className="u-btn-quiet" aria-pressed={id === t} onClick={() => { setId(t); setShift(0) }}>{NAMES[t]}</button>)}
      </div>
      <Bars shares={r.shares} marks={englishAt(shift)} hot={top(r.shares)} tone={id === "plain" ? "data" : "lock"} label={`Letter counts of the ${NAMES[id]} text as bars, with the English frequencies slid by ${shift} drawn as lines. The tallest bar is ${letter(top(r.shares))}.`} />
      <p className="u-cap">Bars: how often each letter appears in the {TEXTS[id].length}-letter text. Lines: how often English uses the letter that would sit there if the shift were {shift}. The tallest bar is outlined.</p>
      <div className="u-field">
        <label htmlFor={uid}>Slide English by: {shift}</label>
        <input id={uid} className="u-range" type="range" min={0} max={25} value={shift} onChange={(e) => setShift(+e.target.value)} aria-valuetext={`shift ${shift}, match ${now.toFixed(1)}`} />
      </div>
      <div className="u-stats" role="group" aria-label="Match scores">
        <p><b className="num">{now.toFixed(1)}</b><span>match at shift {shift}</span></p>
        <p><b className="num">{best.toFixed(1)}</b><span>best of all 26 (shift {r.best})</span></p>
        <p><b className="num">{ENGLISH_SELF.toFixed(1)}</b><span>English against itself (random letters: {FLAT.toFixed(1)})</span></p>
      </div>
      <p className="u-verdict" role="status" aria-live="polite">{verdict}</p>
    </section>
  )
}
