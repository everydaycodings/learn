"use client"
// The challenge-response listing on the generic step player: the answer, the check, and a copy refused. The secret and the nonce can be changed.
import { useMemo, useState } from "react"
import { ArrowCounterClockwise } from "@phosphor-icons/react"
import { NONCES, SECRET, USER, challengeText, respond, verify } from "@/lib/authn"
import type { CodeListing } from "@/lib/lesson-types"
import { StepPlayer, type PlayerStep } from "../step-player"
import "./authn.css"

export function AuthnStepper({ listings }: { listings: CodeListing[] }) {
  const [secret, setSecret] = useState(SECRET)
  const [nonce, setNonce] = useState(NONCES[0])
  const steps: PlayerStep[] = useMemo(() => {
    const real = respond(SECRET, USER, nonce) // the server holds the real secret
    const mine = respond(secret, USER, nonce) // what the visitor computes with the secret typed above
    const issued = NONCES
    const first = verify(SECRET, USER, issued, [], nonce, mine)
    const second = verify(SECRET, USER, issued, [nonce], nonce, mine)
    return [
      {
        title: "Respond",
        region: "respond",
        figure: (
          <div className="an-stp">
            <p><span className="an-stp-l">text</span><span className="mono">{challengeText(USER, nonce)}</span></p>
            <p><span className="an-stp-l">secret</span><span className="mono">{secret}</span></p>
            <p><span className="an-stp-l">answer</span><span className="mono">{mine}</span></p>
          </div>
        ),
        text: <p>The text names the site, the user and the nonce. HMAC mixes it with the secret. Change the nonce or the secret under the stepper and the answer changes completely. Only the answer crosses the network.</p>,
      },
      {
        title: "Verify",
        region: "verify",
        figure: (
          <div className="an-stp">
            <p><span className="an-stp-l">server makes</span><span className="mono">{real}</span></p>
            <p><span className="an-stp-l">visitor sent</span><span className="mono">{mine}</span></p>
            <p className="u-verdict" role="status">{first === "accepted" ? "Same: accepted." : first === "bad response" ? "Different: bad response." : first}</p>
          </div>
        ),
        text: <p>The server never receives the secret. It builds the answer itself and compares in constant time. With the secret changed, the two answers differ and the login fails.</p>,
      },
      {
        title: "A copy is refused",
        region: "demo",
        figure: (
          <div className="an-stp">
            <p><span className="an-stp-l">first try</span><span className="mono">{first}</span></p>
            <p><span className="an-stp-l">same again</span><span className="mono">{second}</span></p>
          </div>
        ),
        text: <p>The nonce was spent by the first try, so sending the same bytes again gets “already used”, even when the answer was right.</p>,
      },
    ]
  }, [secret, nonce])
  const header = (
    <>
      <div className="u-field">
        <label htmlFor="an-nonce">Challenge (nonce)</label>
        <select id="an-nonce" value={nonce} onChange={(e) => setNonce(e.target.value)}>{NONCES.map((n) => <option key={n} value={n}>{n}</option>)}</select>
      </div>
      <div className="u-field">
        <label htmlFor="an-secret">Secret the visitor uses</label>
        <input id="an-secret" className="mono" value={secret} maxLength={24} onChange={(e) => setSecret(e.target.value)} spellCheck={false} autoComplete="off" />
      </div>
      <div className="sp-wide">
        <button type="button" className="u-link" onClick={() => setSecret(SECRET)} disabled={secret === SECRET}><ArrowCounterClockwise size={14} aria-hidden /> Put the secret back</button>
      </div>
    </>
  )
  return <StepPlayer label="Challenge-response step by step" listings={listings} steps={steps} header={header} checkedLabel="Run here: the answer, the check and a refused copy, with the same HMAC code as the listing" />
}
