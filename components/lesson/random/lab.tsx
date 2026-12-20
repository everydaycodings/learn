"use client"
// Break-it lab, on the toy only: a reset token made from a clock seed is found by trying seeds one second at a time.
// The clock is a fixed example reading, so the page renders the same everywhere.
import { useState } from "react"
import { CheckCircle, XCircle } from "@phosphor-icons/react"
import { TOKEN_SPACE, crackToken, toyToken } from "@/lib/random"
import "./rnd.css"

const NOW = 1797000000 // a fixed example clock reading, in seconds
const WINDOW = 3600 // the attacker knows the request was made in the last hour
const fmt = (n: number) => n.toLocaleString("en-US")

export function ClockLab() {
  const [ago, setAgo] = useState(1234)
  const [secure, setSecure] = useState(false)
  const [drawn, setDrawn] = useState<string | null>(null)

  const draw = () => {
    const b = new Uint32Array(1)
    do crypto.getRandomValues(b); while (b[0] >= 4_294_000_000) // keep below a whole multiple of a million, so every six-digit code is equally likely
    setDrawn(String(b[0] % TOKEN_SPACE).padStart(6, "0"))
  }
  const token = secure ? (drawn ?? "------") : toyToken(NOW - ago)
  const run = secure && drawn === null ? null : crackToken(token, NOW, WINDOW)
  const found = run?.seed != null

  return (
    <section className="rnd-fig u-panel" aria-label="Break the clock-seeded reset token">
      <div className="rnd-row">
        <fieldset className="rnd-ctl">
          <legend>How the server makes the six-digit token (a toy, for this lab only)</legend>
          <button type="button" className="u-btn-quiet" aria-pressed={!secure} onClick={() => setSecure(false)}>Seeded from the clock</button>
          <button type="button" className="u-btn-quiet" aria-pressed={secure} onClick={() => setSecure(true)}>Drawn from the secure generator</button>
        </fieldset>
      </div>
      {!secure ? (
        <div className="u-field">
          <label htmlFor="rnd-lab-ago">The victim asked for the reset this many seconds ago: {ago}</label>
          <input id="rnd-lab-ago" type="range" className="u-range" min={0} max={WINDOW - 1} value={ago} onChange={(e) => setAgo(Number(e.target.value))} />
        </div>
      ) : (
        <div><button type="button" className="u-btn" onClick={draw}>{drawn ? "Draw another token" : "Draw the victim's token"}</button></div>
      )}
      <p className="rnd-math">clock reading: {NOW} · attacker knows: the request was in the last {fmt(WINDOW)} seconds · victim&apos;s token (hidden from the attacker): {token}</p>
      <div className="u-stats rnd-stats" role="status" aria-live="polite">
        <p><b>{run ? fmt(run.tries) : "0"}</b><span>seeds the attacker tried (one per second, newest first)</span></p>
        <p><b>{fmt(WINDOW)}</b><span>seeds possible in that hour</span></p>
        <p><b>{fmt(TOKEN_SPACE)}</b><span>six-digit tokens in all</span></p>
      </div>
      <p className="u-verdict" role="status" aria-live="polite">
        {run === null
          ? "Draw a token to see whether the attacker's list contains it."
          : found && secure
            ? <><CheckCircle size={20} weight="fill" aria-hidden /> The token happens to be in the attacker&apos;s list. That is a coincidence, about 1 in 280 draws, and no seed is behind it. Draw again.</>
          : found
            ? <><XCircle size={20} weight="fill" aria-hidden /> Found after {fmt(run.tries)} tries: the seed was {run.seed}, which is {NOW - run.seed!} seconds before the clock reading. The attacker did not need to read anything the server sent.</>
            : <><CheckCircle size={20} weight="fill" aria-hidden /> No seed in the hour makes this token. The attacker&apos;s {fmt(WINDOW)} candidates cover {((WINDOW / TOKEN_SPACE) * 100).toFixed(2)} percent of the {fmt(TOKEN_SPACE)} tokens, so they could only hit it by luck (a draw can land in that list now and then). A real token has no list to hide in.</>}
      </p>
    </section>
  )
}
