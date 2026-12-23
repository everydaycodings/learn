"use client"
// The `tokens` listing on the generic step player: change the scope, the clock or the header, and watch each check answer.
import { useId, useMemo, useState } from "react"
import { ArrowCounterClockwise } from "@phosphor-icons/react"
import type { CodeListing } from "@/lib/lesson-types"
import { ACCESS_TTL, NOW, TOKEN, bearerOf, handle, issueAccess, payloadText, swapPayload, verifyAccess } from "@/lib/bearer"
import { StepPlayer, type PlayerStep } from "../step-player"
import "./br.css"

const short = (s: string, n = 20) => (s.length > n ? `${s.slice(0, n)}…` : s)
const Parts = ({ token }: { token: string }) => {
  const [h, p, s] = token.split(".")
  return <p className="br-hdr mono br-tok" role="img" aria-label={`Token in three parts: header ${h?.length ?? 0} characters, payload ${p?.length ?? 0}, signature ${s?.length ?? 0}`}><i>{short(h ?? "", 14)}</i>.<i>{short(p ?? "", 14)}</i>.<i>{short(s ?? "", 14)}</i></p>
}

export function BearerStepper({ listings }: { listings: CodeListing[] }) {
  const uid = useId()
  const [scope, setScope] = useState("read")
  const [seconds, setSeconds] = useState(0)
  const [edited, setEdited] = useState(false)
  const [header, setHeader] = useState(`Bearer ${TOKEN}`)
  const reset = () => { setScope("read"); setSeconds(0); setEdited(false); setHeader(`Bearer ${TOKEN}`) }
  const changed = scope !== "read" || seconds !== 0 || edited || header !== `Bearer ${TOKEN}`

  const steps: PlayerStep[] = useMemo(() => {
    const made = issueAccess({ scope })
    const sent = edited ? swapPayload(TOKEN, payloadText({ scope: "admin" })) : made
    const now = NOW + seconds
    const v = verifyAccess(sent, now)
    const found = bearerOf(header)
    const sentHeader = header === `Bearer ${TOKEN}` ? `Bearer ${sent}` : header
    const answer = handle(bearerOf(sentHeader) === null ? null : sentHeader, now)
    return [
      { title: "Read the header", region: "header", figure: <div className="br-fig"><p className="br-hdr mono">Authorization: {short(header, 48)}</p></div>,
        text: <p>{found === null ? <>No usable token: the answer is <code>401 no credentials</code>.</> : <>The token is the part after <code>Bearer</code> and the spaces: {found.length} characters. Try a different scheme, or remove the token, in the box above.</>}</p> },
      { title: "Sign", region: "sign", figure: <div className="br-fig"><Parts token={made} /></div>,
        text: <p>With scope <code>{scope}</code> the token is {made.length} characters, and its signature changes with every character of the payload. The signature starts <code>{made.split(".")[2].slice(0, 10)}</code>.</p> },
      { title: "Verify", region: "verify", figure: <div className="br-fig"><Parts token={sent} /><p className="u-cap">Clock: second {seconds} of {ACCESS_TTL}.</p></div>,
        text: <p>{edited ? <>The scope was changed to admin after signing, so the signature no longer fits: </> : null}the checks end with <b>{v.ok ? "ok" : v.reason}</b>. {!v.ok && seconds >= ACCESS_TTL && !edited ? "The clock has reached exp." : ""}</p> },
      { title: "The answer", region: "demo", figure: <div className="br-fig"><p className="br-hdr mono">{answer}</p></div>,
        text: <p>The client is told <code>{answer}</code>. On a refusal the reason stays in the server log.</p> },
    ]
  }, [scope, seconds, edited, header])

  return (
    <StepPlayer label="Access token API" listings={listings} steps={steps} checkedLabel="The listing runs in all five languages and its output is compared with lib/bearer.ts, which is tested against RFC 4231 (HMAC-SHA-256) and RFC 6750 (the header)."
      header={
        <div className="br-ctl">
          <div className="u-field"><label htmlFor={`${uid}-h`}>Authorization header</label><input id={`${uid}-h`} className="mono" value={header} onChange={(e) => setHeader(e.target.value)} spellCheck={false} /></div>
          <div className="u-field"><label htmlFor={`${uid}-s`}>Scope in the token</label><select id={`${uid}-s`} value={scope} onChange={(e) => setScope(e.target.value)}><option>read</option><option>write</option><option>admin</option></select></div>
          <div className="u-field"><label htmlFor={`${uid}-t`}>Seconds since it was made: {seconds}</label><input id={`${uid}-t`} className="u-range" type="range" min={0} max={ACCESS_TTL + 100} step={1} value={seconds} onChange={(e) => setSeconds(Number(e.target.value))} /></div>
          <label className="u-toggle"><input type="checkbox" checked={edited} onChange={(e) => setEdited(e.target.checked)} /> Change the scope to admin, keep the signature</label>
          {changed && <button type="button" className="u-btn-quiet" onClick={reset}><ArrowCounterClockwise size={16} aria-hidden /> Reset</button>}
        </div>
      } />
  )
}
