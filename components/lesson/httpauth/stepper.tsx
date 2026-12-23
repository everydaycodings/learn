"use client"
// The Digest listing on the generic step player: HA1 and HA2, the response, the server's check, and the replay and stolen-HA1 cases. The password and the count can be changed.
import { useMemo, useState } from "react"
import { ArrowCounterClockwise } from "@phosphor-icons/react"
import { CNONCE, NONCE, PASSWORD, SITE, USER, digestFields, ha1, ha2, makeDigestServer, ncText } from "@/lib/httpauth"
import type { CodeListing } from "@/lib/lesson-types"
import { StepPlayer, type PlayerStep } from "../step-player"
import "./ha.css"

export function DigestStepper({ listings }: { listings: CodeListing[] }) {
  const [password, setPassword] = useState(PASSWORD)
  const [nc, setNc] = useState(1)
  const steps: PlayerStep[] = useMemo(() => {
    const a = "SHA-256" as const
    const stored = ha1(a, USER, SITE, PASSWORD) // what the server holds
    const f = digestFields(a, { password, nc })
    const mine = ha1(a, USER, SITE, password)
    const server = makeDigestServer(a, { [USER]: stored })
    server.challenge(NONCE)
    const first = server.check(f)
    const again = server.check(f)
    const thief = makeDigestServer(a, { [USER]: stored }) // a fresh server state, so the thief's count is not in the way
    thief.challenge(NONCE)
    const theft = thief.check(digestFields(a, { h1: stored, nc, cnonce: "00ff00ff" })) // HA1 only: no password is used
    return [
      {
        title: "HA1 and HA2",
        region: "ha1",
        figure: (
          <div className="ha-stp">
            <p><span className="ha-stp-l">HA1 text</span><span className="mono">{USER}:{SITE}:{password}</span></p>
            <p><span className="ha-stp-l">HA1</span><span className="mono ha-key">{mine}</span></p>
            <p><span className="ha-stp-l">HA2 text</span><span className="mono">GET:{f.uri}</span></p>
            <p><span className="ha-stp-l">HA2</span><span className="mono">{ha2(a, "GET", f.uri)}</span></p>
          </div>
        ),
        text: <p>HA1 is the hash of user, realm and password. HA2 is the hash of the method and the page. Change the password under the stepper and HA1 changes completely. The server keeps only the HA1 of the real password.</p>,
      },
      {
        title: "The response",
        region: "response",
        figure: (
          <div className="ha-stp">
            <p><span className="ha-stp-l">nonce</span><span className="mono">{NONCE}</span></p>
            <p><span className="ha-stp-l">nc, cnonce</span><span className="mono">{f.nc}, {CNONCE}</span></p>
            <p><span className="ha-stp-l">response</span><span className="mono">{f.response}</span></p>
          </div>
        ),
        text: <p>One more hash joins HA1, the server&apos;s nonce, the count, alice&apos;s own cnonce, the word auth and HA2. Only this value is sent, with the user name, the nonce, the count and the cnonce. The password and HA1 never travel.</p>,
      },
      {
        title: "The server checks",
        region: "server",
        figure: (
          <div className="ha-stp">
            <p><span className="ha-stp-l">server holds</span><span className="mono">{stored}</span></p>
            <p><span className="ha-stp-l">first try</span><span className="mono">{first}</span></p>
            <p className="u-verdict" role="status">{first === "200 OK" ? "The responses match: accepted." : "The responses differ: refused."}</p>
          </div>
        ),
        text: <p>The server rebuilds the response from the HA1 it stores and compares in constant time. With a different password typed above, the two responses differ and the answer is 401.</p>,
      },
      {
        title: "A copy, and a stolen HA1",
        region: "demo",
        figure: (
          <div className="ha-stp">
            <p><span className="ha-stp-l">first</span><span className="mono">{first}</span></p>
            <p><span className="ha-stp-l">same again</span><span className="mono">{again}</span></p>
            <p><span className="ha-stp-l">stolen HA1 only</span><span className="mono">{theft}</span></p>
          </div>
        ),
        text: <p>The same request twice meets the same count, so the second is a replay. Someone who holds only HA1, with no password, still builds a response the server accepts. That is why the stored HA1 has to be guarded like a password.</p>,
      },
    ]
  }, [password, nc])
  const header = (
    <>
      <div className="u-field">
        <label htmlFor="ha-pw">Password the client uses</label>
        <input id="ha-pw" className="mono" value={password} maxLength={24} onChange={(e) => setPassword(e.target.value)} spellCheck={false} autoComplete="off" />
      </div>
      <div className="u-field">
        <label htmlFor="ha-nc">Request count (nc)</label>
        <select id="ha-nc" value={nc} onChange={(e) => setNc(Number(e.target.value))}>{[1, 2, 3].map((n) => <option key={n} value={n}>{ncText(n)}</option>)}</select>
      </div>
      <div className="sp-wide">
        <button type="button" className="u-link" onClick={() => { setPassword(PASSWORD); setNc(1) }} disabled={password === PASSWORD && nc === 1}><ArrowCounterClockwise size={14} aria-hidden /> Put the values back</button>
      </div>
    </>
  )
  return <StepPlayer label="Digest authentication step by step" listings={listings} steps={steps} header={header} checkedLabel="Run here: HA1, HA2, the response and the server's check, with the same hashing as the listing, and the RFC 7616 Mufasa vectors in the check file" />
}
