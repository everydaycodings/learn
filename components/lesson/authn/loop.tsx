"use client"
// The loop every login repeats: claim, challenge, proof, verify, remember. Shared by the hero and the scroll figure.
import { NONCES, USER, SITE } from "@/lib/authn"
import "./authn.css"

export const STAGES = [
  { id: "claim", t: "Claim", d: "The visitor says who they are.", v: `“I am ${USER}”`, hit: "" },
  { id: "challenge", t: "Challenge", d: "The site asks for proof, with a fresh one-time value.", v: `one-time value ${NONCES[0]}`, hit: "" },
  { id: "proof", t: "Proof", d: "The visitor answers.", v: "a 64-character answer", hit: "Phishing and credential stuffing hit here" },
  { id: "verify", t: "Verify", d: "The site checks the answer.", v: "accepted", hit: "Replay hits here" },
  { id: "remember", t: "Remember", d: "The site keeps a note that alice passed.", v: "note: this is alice", hit: "Theft of the result hits here" },
] as const

/** `active` is the stage to highlight, or -1 to show all five with their attacks. */
export function LoopFigure({ active, label }: { active: number; label: string }) {
  return (
    <figure className="an-fig" aria-label={label}>
      <ol className="an-loop">
        {STAGES.map((s, i) => (
          <li key={s.id} className={`an-st${active === i ? " is-on" : ""}${active >= 0 && active !== i ? " is-off" : ""}`} aria-current={active === i ? "step" : undefined}>
            <span className="an-st-n">Step {i + 1}</span>
            <p className="an-st-t">{s.t}</p>
            <p className="an-st-d">{s.d}</p>
            <p className="an-st-v mono">{s.v}</p>
            {s.hit && (active === i || active < 0) && <span className="an-hit">{s.hit}</span>}
          </li>
        ))}
      </ol>
      <p className="u-cap">{active >= 0 ? `Highlighted: step ${active + 1}, ${STAGES[active].t.toLowerCase()}. ` : ""}Values are for {USER} at {SITE}.</p>
    </figure>
  )
}
