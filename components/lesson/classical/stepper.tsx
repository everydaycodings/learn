"use client"
// The Vigenère listing on the generic step player: type a message and a keyword and follow each letter being locked.
import { useId, useState } from "react"
import { ArrowCounterClockwise, WarningCircle } from "@phosphor-icons/react"
import { KEYWORD, SHORT, shiftLetter, vigenere } from "@/lib/classical"
import type { CodeListing } from "@/lib/lesson-types"
import { StepPlayer, type PlayerStep } from "../step-player"
import "./classical.css"

const num = (ch: string) => ch.charCodeAt(0) - 65
const MAX = 20 // letters followed one by one

export function ClsStepper({ listings }: { listings: CodeListing[] }) {
  const uid = useId()
  const [text, setText] = useState(SHORT)
  const [key, setKey] = useState(KEYWORD)
  const message = text.toUpperCase()
  const keyOk = /^[A-Z]+$/.test(key.toUpperCase())
  const k = keyOk ? key.toUpperCase() : KEYWORD
  const letters = Array.from(message).filter((c) => c >= "A" && c <= "Z").slice(0, MAX)
  const locked = vigenere(message, k)

  const steps: PlayerStep[] = (() => {
    const lockedLetters = letters.map((c, i) => shiftLetter(c, num(k[i % k.length])))
    const first: PlayerStep = {
      title: "Letters are numbers",
      region: "shift",
      figure: <p className="mono cls-big">A=0 B=1 C=2 … Z=25</p>,
      text: <p>Moving a letter along the alphabet is arithmetic on its number. Add the shift, take the remainder after dividing by 26 so Z wraps to A, and turn the number back into a letter.</p>,
    }
    const each: PlayerStep[] = letters.map((c, i) => {
      const kc = k[i % k.length]
      return {
        title: `Letter ${i + 1}: ${c}`,
        region: "cipher",
        figure: (
          <div className="cls-calcrow">
            <span className="mono cls-chip">{c}<small className="num">{num(c)}</small></span>
            <span aria-hidden>+</span>
            <span className="mono cls-chip is-key">{kc}<small className="num">{num(kc)}</small></span>
            <span aria-hidden>=</span>
            <span className="mono cls-chip is-lock">{lockedLetters[i]}<small className="num">{(num(c) + num(kc)) % 26}</small></span>
          </div>
        ),
        text: <p>The key letter is number {i % k.length + 1} of {k.length}, {kc}, so it moves the letter by {num(kc)}. {num(c) + num(kc) >= 26 ? `${num(c)} + ${num(kc)} is ${num(c) + num(kc)}, which wraps past Z to ${(num(c) + num(kc)) % 26}. ` : ""}Locked so far: <span className="mono">{lockedLetters.slice(0, i + 1).join("")}</span></p>,
      }
    })
    const last: PlayerStep = {
      title: "Locked message",
      region: "demo",
      figure: <p className="mono cls-big">{locked}</p>,
      text: <p>Spaces and punctuation were copied across and did not use up a key letter. A one-letter key such as D moves every letter by 3, which is exactly a Caesar cipher.</p>,
    }
    return [first, ...each, last]
  })()

  const header = (
    <>
      <div className="u-field">
        <label htmlFor={`${uid}-m`}>Message</label>
        <input id={`${uid}-m`} className="mono" value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} autoComplete="off" />
      </div>
      <div className="u-field">
        <label htmlFor={`${uid}-k`}>Keyword (capitals A to Z)</label>
        <input id={`${uid}-k`} className="mono" value={key} onChange={(e) => setKey(e.target.value)} spellCheck={false} autoComplete="off" aria-invalid={!keyOk} aria-describedby={keyOk ? undefined : `${uid}-e`} />
        {!keyOk && <p id={`${uid}-e`} className="u-err" role="alert"><WarningCircle size={16} weight="fill" aria-hidden /> The keyword needs one or more letters from A to Z. Showing {KEYWORD} until it does.</p>}
      </div>
      <div className="st-result sp-wide">
        <span className="u-cap">Locked message</span>
        <output className="mono num" aria-label="Locked message">{locked}</output>
        <button type="button" className="u-link" onClick={() => { setText(SHORT); setKey(KEYWORD) }} disabled={text === SHORT && key === KEYWORD}>
          <ArrowCounterClockwise size={14} aria-hidden /> Reset to the running example
        </button>
      </div>
    </>
  )
  return <StepPlayer label="Vigenère step by step" listings={listings} steps={steps} header={header} checkedLabel="Run here: reproduces DMZX DV IO RFFV and the shift-3 Caesar" />
}
