"use client"
// Level 1 lab: an ID token you can edit claim by claim. A checklist of the validation steps turns pass or fail, computed by the same validator as the listings.
import { useMemo, useState } from "react"
import { CLIENT, EXPECT, ISS, K1, MALLORY, NONCE, NOW, SUB, claimsText, describe, headerText, jwksOf, mint, signingInput, split, validate } from "@/lib/oidc"
import { Checklist, TokenStrip } from "./parts"
import "./oidc.css"

const ORIGINAL = mint(claimsText(), K1)
const START = { iss: ISS, aud: CLIENT, sub: SUB, nonce: NONCE, left: "500" }
const MODES = [
  { id: "original", label: "Keep example.com's old signature", note: "You edit the claims after example.com signed. Its signature was made for the old claims." },
  { id: "provider", label: "Example.com signs what I typed", note: "Example.com itself makes a token with these claims, as it would for a real sign-in." },
  { id: "own", label: "I sign with my own key", note: "You sign with a key of your own and write kid k1 in the header." },
] as const

export function IdTokenLab() {
  const [f, setF] = useState(START)
  const [mode, setMode] = useState<(typeof MODES)[number]["id"]>("provider")
  const secs = Number.parseInt(f.left, 10)
  const result = useMemo(() => {
    const payload = claimsText({ iss: f.iss, aud: f.aud, sub: f.sub, nonce: f.nonce === "" ? null : f.nonce, exp: NOW + (Number.isNaN(secs) ? 0 : secs) })
    const token = mode === "original" ? `${signingInput(headerText("k1"), payload)}.${split(ORIGINAL)[2]}` : mint(payload, mode === "provider" ? K1 : MALLORY)
    return { token, verdict: validate(token, jwksOf(K1), EXPECT, NOW) }
  }, [f, mode, secs])
  const set = (k: keyof typeof START) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }))
  const first = result.verdict.steps.find((s) => s.status === "fail")
  return (
    <div className="oi-lab u-panel" role="group" aria-label="Edit an ID token and watch printshop's checks">
      <p className="oi-note">Printshop&apos;s own records: it asked <b>{EXPECT.iss}</b>, it is client <b>{EXPECT.aud}</b>, it stored nonce <span className="mono">{NONCE}</span>, and its clock says {NOW}.</p>
      <div className="oi-cols">
        <div className="oi-form">
          <div className="u-field"><label htmlFor="oi-iss">iss: who made it</label><input id="oi-iss" value={f.iss} onChange={set("iss")} spellCheck={false} /></div>
          <div className="u-field"><label htmlFor="oi-aud">aud: which app it is for</label><input id="oi-aud" value={f.aud} onChange={set("aud")} spellCheck={false} /></div>
          <div className="u-field"><label htmlFor="oi-sub">sub: the person</label><input id="oi-sub" value={f.sub} onChange={set("sub")} spellCheck={false} /></div>
          <div className="u-field"><label htmlFor="oi-nonce">nonce (empty means none)</label><input id="oi-nonce" value={f.nonce} onChange={set("nonce")} spellCheck={false} /></div>
          <div className="u-field"><label htmlFor="oi-left">Seconds until it expires (negative: already past)</label><input id="oi-left" inputMode="numeric" value={f.left} onChange={set("left")} /></div>
          <fieldset className="oi-opts">
            <legend>Who signed it?</legend>
            {MODES.map((m) => (
              <button key={m.id} type="button" className="u-btn-quiet" aria-pressed={mode === m.id} onClick={() => setMode(m.id)}>{m.label}</button>
            ))}
          </fieldset>
          <p className="oi-note">{MODES.find((m) => m.id === mode)!.note}</p>
          <div className="oi-btns"><button type="button" className="u-btn-quiet" onClick={() => { setF(START); setMode("provider") }}>Reset</button></div>
        </div>
        <div className="oi-fig">
          <TokenStrip token={result.token} />
          <Checklist verdict={result.verdict} label="Printshop's checks, in order" />
          <p className="u-verdict" role="status">
            {result.verdict.accepted
              ? `Printshop signs in ${result.verdict.claims!.sub as string}.`
              : `Printshop refuses it at check ${first ? result.verdict.steps.indexOf(first) + 1 : "?"} (${describe(result.verdict)}).`}
          </p>
        </div>
      </div>
    </div>
  )
}
