"use client"
// The from-scratch listing on the generic step player: one rotor pass, the step, one key press, a message, and a crib.
import { useMemo, useState } from "react"
import { ArrowCounterClockwise } from "@phosphor-icons/react"
import { ALPHA, BASE, MESSAGE, ROTORS, forward, idx, cribOffsets, run, step, win, winText } from "@/lib/enigma"
import type { CodeListing } from "@/lib/lesson-types"
import { StepPlayer, type PlayerStep } from "../step-player"
import { PathFigure, Windows } from "./parts"
import { CIPHER, CRIB } from "./crib-lab"
import "./enigma.css"

export function EnigmaStepper({ listings }: { listings: CodeListing[] }) {
  const [text, setText] = useState(MESSAGE)
  const clean = text || "A"
  const steps: PlayerStep[] = useMemo(() => {
    const r = run(clean, BASE)
    const first = idx(clean[0])
    const w1 = ROTORS.I
    let p = win("ADU")
    const walk = [p]
    for (let i = 0; i < 4; i++) { p = step(p, BASE.order); walk.push(p) }
    const spots = cribOffsets(CIPHER, CRIB)
    return [
      {
        title: "One turned rotor",
        region: "rotor",
        figure: (
          <div className="en-stp">
            {[0, 1, 2].map((t) => <p key={t}><span className="en-stp-l">turn {t}</span><span className="mono">A → {ALPHA[forward(0, w1, t)]}</span></p>)}
          </div>
        ),
        text: <p>Rotor I sends A to E when it is at rest. Turned one place, the same A meets another wire and comes out as {ALPHA[forward(0, w1, 1)]}. These two functions are the only places where the wiring tables are read.</p>,
      },
      {
        title: "Step the rotors",
        region: "step",
        figure: <div className="en-stp"><p className="mono">{walk.map(winText).join("  ")}</p><Windows pos={walk[4]} order={BASE.order} label="Window after four presses from ADU" /></div>,
        text: <p>From ADU the window goes ADV, AEW, BFX, BFY. The second press moves the middle rotor because the right one stood on V. The third moves the middle rotor again, as it stood on its own notch E, and the left rotor goes with it.</p>,
      },
      {
        title: `Press ${clean[0]}`,
        region: "letter",
        figure: <PathFigure c={first} pos={r.windows[0]} s={BASE} />,
        text: <p>The rotors have stepped to {winText(r.windows[0])}. The letter goes in through the right rotor, is paired by the reflector, and comes back through the left rotor first. {clean[0]} lights {r.out[0]}.</p>,
      },
      {
        title: "Encrypt the message",
        region: "message",
        figure: (
          <div className="en-stp">
            {[...clean].map((ch, i) => <p key={i}><span className="en-stp-l">{winText(r.windows[i])}</span><span className="mono">{ch} → {r.out[i]}</span></p>)}
          </div>
        ),
        text: <p>Step first, then press. {clean} becomes <span className="mono">{r.out}</span>. Change the letters under the stepper and the lamps change.</p>,
      },
      {
        title: "Place a crib",
        region: "crib",
        figure: <div className="en-stp"><p className="mono">{CIPHER}</p><p>{spots.length} of {CIPHER.length - CRIB.length + 1} offsets possible for {CRIB}: {spots.join(", ")}</p></div>,
        text: <p>Every offset where the guess meets a ciphertext letter equal to its own is struck out. For {CRIB} that leaves {spots.length} of {CIPHER.length - CRIB.length + 1}.</p>,
      },
    ]
  }, [clean])

  const header = (
    <>
      <div className="u-field">
        <label htmlFor="en-stp-t">Letters to type (A to Z, up to 12)</label>
        <input id="en-stp-t" className="mono" value={text} maxLength={12} onChange={(e) => setText(e.target.value.toUpperCase().replace(/[^A-Z]/g, ""))} spellCheck={false} autoComplete="off" />
      </div>
      <div className="sp-wide">
        <button type="button" className="u-link" onClick={() => setText(MESSAGE)} disabled={text === MESSAGE}><ArrowCounterClockwise size={14} aria-hidden /> Put the letters back</button>
      </div>
    </>
  )
  return <StepPlayer label="An Enigma step by step" listings={listings} steps={steps} header={header} checkedLabel="Run here: AAAAA gives BDZGO and 30 A's give the published 30 letters; the double step ADU to BFY; the lesson's crib count" />
}
