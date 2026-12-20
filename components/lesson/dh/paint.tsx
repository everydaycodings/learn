"use client"
// Level 1: the paint story. Pick each side's secret paint, step through the exchange, see both reach the same colour.
import { useId, useState } from "react"
import { COMMON, Chip, SECRETS, mixOf, shared, type Secret } from "./parts"
import "./dh.css"

const STEPS = [
  "Agree on a common paint, out loud. Everyone hears it, including the eavesdropper.",
  "Each person picks a secret paint and keeps it. Nobody else sees it.",
  "Each person mixes one part of their secret paint into one part of the common paint.",
  "They swap the two mixed pots in the open. The eavesdropper can now see both pots.",
  "Each person pours one part of their own secret paint into the pot they received. Each pot now holds one part of each of the three paints.",
  "Compare the two results. The order of mixing does not matter, so the colour is the same on both sides. That colour is the shared secret.",
]

export function PaintFigure() {
  const uid = useId()
  const [step, setStep] = useState(0)
  const [aId, setA] = useState<Secret["id"]>("violet")
  const [bId, setB] = useState<Secret["id"]>("lime")
  const A = SECRETS.find((s) => s.id === aId)!, B = SECRETS.find((s) => s.id === bId)!
  const same = aId === bId
  const pick = (who: string, v: Secret["id"], set: (v: Secret["id"]) => void) => (
    <fieldset className="dh-seg">
      <legend>{who} secret paint</legend>
      {SECRETS.map((s) => <button key={s.id} type="button" className="u-btn-quiet" aria-pressed={v === s.id} onClick={() => set(s.id)}>{s.name}</button>)}
    </fieldset>
  )
  const mixA = mixOf(A.hex), mixB = mixOf(B.hex), end = shared(A.hex, B.hex)
  return (
    <figure className="dh-fig u-panel" aria-label="Paint mixing: two people agree on a colour in public">
      <div className="dh-ctl">{pick("Alice's", aId, setA)}{pick("Bob's", bId, setB)}</div>
      {same && <p className="u-cap">Both picked {A.name}, which works but is a poor secret: pick different paints to see the pots differ.</p>}
      <div className="dh-cols">
        <div className="dh-col">
          <h4>Alice</h4>
          {step >= 0 && <div className="dh-row"><span className="u-cap">Common paint</span><Chip hex={COMMON.hex} label="Teal" note="common, public" /></div>}
          {step >= 1 && <div className="dh-row"><span className="u-cap">Her secret</span><Chip hex={A.hex} label={`${A.name[0].toUpperCase()}${A.name.slice(1)}`} note="never leaves her" kind="secret" /></div>}
          {step >= 2 && <div className="dh-row"><span className="u-cap">Her mix</span><Chip hex={mixA} label={`Teal + ${A.name}`} note="1 part + 1 part" /></div>}
          {step >= 3 && <div className="dh-row"><span className="u-cap">She receives</span><Chip hex={mixB} label={`Teal + ${B.name}`} note="from Bob" /></div>}
          {step >= 4 && <div className="dh-row"><span className="u-cap">Her result</span><Chip hex={end} label={`Teal + ${A.name} + ${B.name}`} note="shared secret" kind="shared" /></div>}
        </div>
        <div className="dh-col">
          <h4>Bob</h4>
          {step >= 0 && <div className="dh-row"><span className="u-cap">Common paint</span><Chip hex={COMMON.hex} label="Teal" note="common, public" /></div>}
          {step >= 1 && <div className="dh-row"><span className="u-cap">His secret</span><Chip hex={B.hex} label={`${B.name[0].toUpperCase()}${B.name.slice(1)}`} note="never leaves him" kind="secret" /></div>}
          {step >= 2 && <div className="dh-row"><span className="u-cap">His mix</span><Chip hex={mixB} label={`Teal + ${B.name}`} note="1 part + 1 part" /></div>}
          {step >= 3 && <div className="dh-row"><span className="u-cap">He receives</span><Chip hex={mixA} label={`Teal + ${A.name}`} note="from Alice" /></div>}
          {step >= 4 && <div className="dh-row"><span className="u-cap">His result</span><Chip hex={end} label={`Teal + ${A.name} + ${B.name}`} note="shared secret" kind="shared" /></div>}
        </div>
      </div>
      <div className="dh-eve">
        <span className="u-cap">What an eavesdropper has seen</span>
        <div className="dh-chips">
          <Chip hex={COMMON.hex} label="Teal" note="common paint" />
          {step >= 3 && <Chip hex={mixA} label={`Teal + ${A.name}`} note="Alice's pot" />}
          {step >= 3 && <Chip hex={mixB} label={`Teal + ${B.name}`} note="Bob's pot" />}
        </div>
        <p className="u-cap">{step >= 5 ? "To get the shared colour the eavesdropper would need one of the two secret paints, and neither was ever sent." : "Neither secret paint has been sent."}</p>
      </div>
      <p className="u-verdict" role="status" aria-live="polite" id={`${uid}-s`}>Step {step + 1} of {STEPS.length}. {STEPS[step]}</p>
      <div className="dh-seg">
        <button type="button" className="u-btn-quiet" onClick={() => setStep(step - 1)} disabled={step === 0}>Back</button>
        <button type="button" className="u-btn" onClick={() => setStep(step + 1)} disabled={step === STEPS.length - 1} aria-describedby={`${uid}-s`}>Next step</button>
        <button type="button" className="u-link" onClick={() => setStep(0)} disabled={step === 0}>Start again</button>
      </div>
    </figure>
  )
}
