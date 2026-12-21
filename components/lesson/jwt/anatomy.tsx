"use client"
// Level 1 figure: the three parts of the token, readable by anyone. Edit the payload and the signature stops fitting, unless the issuer signs again.
import { useId, useMemo, useState } from "react"
import { ArrowCounterClockwise, CheckCircle, XCircle } from "@phosphor-icons/react"
import { HEADER_TEXT, KEY, PAYLOAD_TEXT, TOKEN, b64urlText, b64urlToText, signHs256, split, verifyToken } from "@/lib/jwt"
import { TokenView, pretty } from "./parts"
import "./jw.css"

const [H, P, S] = split(TOKEN)

export function TokenAnatomy() {
  const uid = useId()
  const [payload, setPayload] = useState(PAYLOAD_TEXT)
  const [resign, setResign] = useState(false)

  const r = useMemo(() => {
    const token = resign ? signHs256(HEADER_TEXT, payload, KEY) : `${H}.${b64urlText(payload)}.${S}`
    const verdict = verifyToken(token)
    const p = split(token)
    // underline the part of the payload that is different from the original
    let a = 0
    while (a < P.length && a < p[1].length && P[a] === p[1][a]) a++
    return { token, verdict, readBack: b64urlToText(p[1]), changed: payload !== PAYLOAD_TEXT, a, sigSame: p[2] === S }
  }, [payload, resign])

  const sigStep = r.verdict.steps.find((s) => s.id === "signature")!
  return (
    <section className="jw-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Read and edit a token</p>
      <div className="u-field">
        <label htmlFor={`${uid}-p`}>Payload, as text. Edit it, for example change user to admin</label>
        <textarea id={`${uid}-p`} className="jw-area" value={payload} spellCheck={false} autoComplete="off" onChange={(e) => setPayload(e.target.value)} rows={4} />
      </div>
      <TokenView token={r.token} label="The token, in three parts" mark={r.changed ? { payload: [r.a, r.a + 8] } : undefined} />
      <p className="u-cap">
        {r.changed ? "The payload part changed from the underlined place on. " : "This is our token. "}
        {r.sigSame ? "The signature part is the one the issuer made for the original." : "The signature part was made again, for this payload."}
      </p>
      <div className="jw-row">
        <span>What anyone can read from the payload part, with no key at all</span>
        <pre className="jw-pre">{pretty(r.readBack)}</pre>
      </div>
      <div className="jw-btns">
        <label className="u-toggle"><input type="checkbox" checked={resign} onChange={(e) => setResign(e.target.checked)} /> Sign it again with the issuer&apos;s secret key (only the issuer can)</label>
        <button type="button" className="u-link" onClick={() => { setPayload(PAYLOAD_TEXT); setResign(false) }}><ArrowCounterClockwise size={14} aria-hidden /> Reset</button>
      </div>
      <div role="status" aria-live="polite" className="jw-row">
        <p className="jw-res">
          {r.verdict.accepted ? <CheckCircle size={20} weight="fill" aria-hidden /> : <XCircle size={20} weight="fill" aria-hidden />}
          <span>The server makes the signature again from the first two parts: {sigStep.status === "pass" ? "it matches, so the token is accepted" : sigStep.status === "fail" ? "it does not match, so the token is rejected" : "the token could not even be read"}.</span>
        </p>
        <p className="u-cap">{r.verdict.reason}.</p>
      </div>
    </section>
  )
}
