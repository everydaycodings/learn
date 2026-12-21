"use client"
// Signature interaction: edit a token and watch a careful server and a careless one decide, check by check.
import { useId, useMemo, useState } from "react"
import { ArrowCounterClockwise, CheckCircle, XCircle } from "@phosphor-icons/react"
import { CAREFUL, CARELESS, CASES, IAT, KEY, NOW, b64urlText, b64urlToText, signHs256, split, verifyToken, type Verdict } from "@/lib/jwt"
import { CheckList, TokenView } from "./parts"
import "./jw.css"

const PRESETS = [
  { id: "genuine", label: "Real token" },
  { id: "edited", label: "Payload edited" },
  { id: "none", label: 'Algorithm "none"' },
  { id: "expired", label: "Old token" },
  { id: "aud", label: "Other service" },
  { id: "typ", label: "Other token type" },
] as const

const load = (id: string) => {
  const t = split(CASES.find((c) => c.id === id)!.token)
  return { header: b64urlToText(t[0]) ?? "", payload: b64urlToText(t[1]) ?? "", signature: t[2] }
}

function Server({ title, verdict, uid }: { title: string; verdict: Verdict; uid: string }) {
  return (
    <section className="jw-server" aria-labelledby={`${uid}-t`}>
      <h3 id={`${uid}-t`}>{title}</h3>
      <CheckList steps={verdict.steps} label={`${title}: checks in order`} />
      <p className="jw-res">
        {verdict.accepted ? <CheckCircle size={20} weight="fill" aria-hidden /> : <XCircle size={20} weight="fill" aria-hidden />}
        <span>{verdict.accepted ? `Accepted. ${verdict.reason.replace("accepted ", "Logged in with ")}` : `Rejected. ${verdict.reason.replace("rejected: ", "Reason: ")}`}</span>
      </p>
    </section>
  )
}

export function JwtLab() {
  const uid = useId()
  const [preset, setPreset] = useState("genuine")
  const [header, setHeader] = useState(() => load("genuine").header)
  const [payload, setPayload] = useState(() => load("genuine").payload)
  const [signature, setSignature] = useState(() => load("genuine").signature)
  const [resign, setResign] = useState(false)
  const [clock, setClock] = useState(NOW - IAT)

  const r = useMemo(() => {
    const sig = resign ? split(signHs256(header, payload, KEY))[2] : signature
    const token = `${b64urlText(header)}.${b64urlText(payload)}.${sig}`
    return { token, careful: verifyToken(token, CAREFUL, IAT + clock), careless: verifyToken(token, CARELESS, IAT + clock) }
  }, [header, payload, signature, resign, clock])

  const pick = (id: string) => {
    const l = load(id)
    setPreset(id); setHeader(l.header); setPayload(l.payload); setSignature(l.signature); setResign(false); setClock(NOW - IAT)
  }
  const reset = () => pick("genuine")

  return (
    <section className="jw-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Send a token to two servers</p>
      <fieldset className="jw-ctl">
        <legend>Start from a token, then edit it</legend>
        <div className="jw-chips">
          {PRESETS.map((p) => <button key={p.id} type="button" className="u-btn-quiet" aria-pressed={preset === p.id} onClick={() => pick(p.id)}>{p.label}</button>)}
        </div>
      </fieldset>
      <div className="jw-ctl is-two">
        <div className="u-field">
          <label htmlFor={`${uid}-hd`}>Header, as text</label>
          <textarea id={`${uid}-hd`} className="jw-area" rows={3} value={header} spellCheck={false} autoComplete="off" onChange={(e) => setHeader(e.target.value)} />
        </div>
        <div className="u-field">
          <label htmlFor={`${uid}-pl`}>Payload, as text</label>
          <textarea id={`${uid}-pl`} className="jw-area" rows={5} value={payload} spellCheck={false} autoComplete="off" onChange={(e) => setPayload(e.target.value)} />
        </div>
      </div>
      <div className="jw-ctl is-two">
        <div className="u-field">
          <label htmlFor={`${uid}-sg`}>Signature part, as sent</label>
          <input id={`${uid}-sg`} className="jw-mono" value={resign ? "(made again with the issuer's key)" : signature} disabled={resign} spellCheck={false} autoComplete="off" onChange={(e) => setSignature(e.target.value)} />
        </div>
        <div className="u-field">
          <label htmlFor={`${uid}-ck`}>The server&apos;s clock: {clock} seconds after the token was made (it lives for 900)</label>
          <input id={`${uid}-ck`} type="range" className="u-range" min={0} max={1200} step={10} value={clock} onChange={(e) => setClock(Number(e.target.value))} />
        </div>
      </div>
      <div className="jw-btns">
        <label className="u-toggle"><input type="checkbox" checked={resign} onChange={(e) => setResign(e.target.checked)} /> The issuer signs this exact header and payload (with the real key)</label>
        <button type="button" className="u-link" onClick={reset}><ArrowCounterClockwise size={14} aria-hidden /> Reset</button>
      </div>
      <TokenView token={r.token} label="The token as the servers receive it" />
      <p className="u-verdict" role="status" aria-live="polite">{`Careful server: ${r.careful.reason.replace("rejected: ", "rejected, ")}. Careless server: ${r.careless.reason.replace("rejected: ", "rejected, ")}.`}</p>
      <div className="jw-servers">
        <Server title="Careful server" verdict={r.careful} uid={`${uid}-c`} />
        <Server title="Careless server" verdict={r.careless} uid={`${uid}-d`} />
      </div>
      <p className="u-cap">The careless server trusts the algorithm named in the header, so it accepts &quot;none&quot;. It checks the expiry, and it skips the issuer, audience and type.</p>
    </section>
  )
}
