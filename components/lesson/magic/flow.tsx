"use client"
// Level 1 figure: the whole magic-link sign-in, one step at a time. The server's rows come from LinkStore in lib/magic.ts.
import { useState } from "react"
import { ALICE, GENERIC, LinkStore } from "@/lib/magic"
import { H1, LINK, T1, short } from "./parts"
import "./ml.css"

const DEVICE = "d-4f2a"
const STAGES = [
  "Alice opens login.example.com and types her address.",
  "The server makes a random token, keeps a hash of it, and mails the link.",
  "Alice opens the mail and follows the link. The page shows a button. Nothing is signed in yet.",
  "Alice presses the button. The server checks the token and marks it used. Alice is signed in.",
]

export function MagicFlow() {
  const [n, setN] = useState(0)
  const s = new LinkStore()
  if (n >= 1) s.request(ALICE, DEVICE, T1, 0)
  const verdict = n >= 3 ? s.confirm(T1, DEVICE, 30) : null
  const row = s.rows[0]
  const used = verdict?.ok === true
  return (
    <section className="ml-lab u-panel" aria-label="A magic-link sign-in, step by step">
      <p className="u-cap">Step {n + 1} of {STAGES.length}</p>
      <p role="status">{STAGES[n]}</p>
      <div className="ml-stage">
        <div className="ml-box">
          <b>Alice&apos;s browser</b>
          <span className="mono">{n === 0 ? `email: ${ALICE}` : n === 1 ? "cookie d-4f2a set" : n === 2 ? "GET: page with a Sign in button" : "signed in"}</span>
          {n >= 1 && <span className="mono">cookie id {DEVICE}</span>}
          {n >= 1 && <span className="ml-note">{n === 1 ? GENERIC : "The cookie was set when she asked, so the server knows this is the same browser."}</span>}
        </div>
        <div className="ml-box ml-box--key">
          <b>Alice&apos;s mailbox</b>
          {n >= 1 ? <span className="mono ml-token">{short(LINK, 46)}</span> : <span className="ml-note">empty</span>}
          {n >= 1 && <span className="ml-note">The token is the amber part. Whoever has it can sign in once, until it expires.</span>}
        </div>
        <div className="ml-box">
          <b>The server&apos;s table</b>
          {row ? (
            <>
              <span className="mono ml-hash">hash {short(H1, 16)}</span>
              <span className="mono">device {row.device}</span>
              <span className="mono">expires at 600 s</span>
              <span className="mono">used: {used ? "yes" : "no"}</span>
              <span className="ml-note">No token anywhere in the table.</span>
            </>
          ) : <span className="ml-note">empty</span>}
        </div>
      </div>
      <div className="ml-btns">
        <button type="button" className="u-btn-quiet" onClick={() => setN(Math.max(0, n - 1))} disabled={n === 0}>Back</button>
        <button type="button" className="u-btn" onClick={() => setN(Math.min(STAGES.length - 1, n + 1))} disabled={n === STAGES.length - 1}>Next step</button>
        <button type="button" className="u-btn-quiet" onClick={() => setN(0)}>Start again</button>
      </div>
    </section>
  )
}
