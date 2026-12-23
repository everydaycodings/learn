"use client"
// Signature figure of level 1: a thief copies a token. How long do they keep access?
import { useId, useState } from "react"
import { thiefSeconds, type Kind } from "@/lib/bearer"
import "./br.css"

const LIVES: [string, number][] = [["5 minutes", 300], ["15 minutes", 900], ["1 hour", 3600], ["1 day", 86400], ["30 days", 2592000]]

export function human(s: number): string {
  if (s <= 0) return "no time at all"
  if (s < 60) return `${s} seconds`
  const w = (n: number, u: string) => `${n} ${u}${n === 1 ? "" : "s"}`
  if (s < 3600) return s % 60 ? `${w(Math.floor(s / 60), "minute")} ${w(s % 60, "second")}` : w(s / 60, "minute")
  if (s < 86400) return Math.round(s / 60) % 60 ? `${w(Math.floor(s / 3600), "hour")} ${w(Math.round(s / 60) % 60, "minute")}` : w(Math.floor(s / 3600), "hour")
  const d = s / 86400
  return Number.isInteger(d) ? w(d, "day") : `${(Math.round(d * 10) / 10)} days`
}

export function ThiefTimeline() {
  const uid = useId()
  const [ttl, setTtl] = useState(900)
  const [pct, setPct] = useState(33)
  const [kind, setKind] = useState<Kind>("self")
  const [out, setOut] = useState(false)
  const copied = Math.round((ttl * pct) / 100)
  const signOut = out ? Math.min(ttl, copied + 60) : null
  const secs = thiefSeconds(ttl, copied, kind, signOut)
  const x = (s: number) => Math.round(20 + (560 * s) / ttl)
  const end = copied + secs
  const verdict = `The thief copies the token ${human(copied)} after it was made and can use it for ${human(secs)}.`
  return (
    <figure className="br-fig u-panel" aria-label="A stolen access token and how long it works">
      <div className="br-ctl">
        <div className="u-field">
          <label htmlFor={`${uid}-ttl`}>Lifetime of the access token</label>
          <select id={`${uid}-ttl`} value={ttl} onChange={(e) => setTtl(Number(e.target.value))}>
            {LIVES.map(([l, v]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        <div className="u-field">
          <label htmlFor={`${uid}-pct`}>When the copy is made: {human(copied)} after it was issued</label>
          <input id={`${uid}-pct`} className="u-range" type="range" min={0} max={100} step={1} value={pct} onChange={(e) => setPct(Number(e.target.value))} />
        </div>
      </div>
      <div className="br-ctl">
        <fieldset className="br-opts">
          <legend>How the server checks tokens</legend>
          <label className="u-toggle"><input type="radio" name={`${uid}-k`} checked={kind === "self"} onChange={() => setKind("self")} /> Self-contained (verified)</label>
          <label className="u-toggle"><input type="radio" name={`${uid}-k`} checked={kind === "opaque"} onChange={() => setKind("opaque")} /> Opaque (looked up)</label>
        </fieldset>
        <label className="u-toggle"><input type="checkbox" checked={out} onChange={(e) => setOut(e.target.checked)} /> alice signs out a minute after the copy</label>
      </div>
      <svg className="br-bar" viewBox="0 0 600 92" role="img" aria-label={verdict}>
        <defs>
          <pattern id="br-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="var(--blue-soft)" /><line x1="0" y1="0" x2="0" y2="8" stroke="var(--blue)" strokeWidth="3" /></pattern>
        </defs>
        <rect className="br-life" x={20} y={22} width={560} height={30} />
        {secs > 0 && <rect className="br-thief" x={x(copied)} y={22} width={Math.max(2, x(end) - x(copied))} height={30} />}
        <line className="br-mark" x1={x(copied)} x2={x(copied)} y1={14} y2={60} />
        <text x={Math.min(Math.max(x(copied), 60), 540)} y={10} textAnchor="middle">copied</text>
        {signOut !== null && <><line className="br-mark" strokeDasharray="3 3" x1={x(signOut)} x2={x(signOut)} y1={14} y2={60} /><text x={Math.min(Math.max(x(signOut), 40), 560)} y={78} textAnchor="middle">alice signs out</text></>}
        <text className="br-axis" x={20} y={90}>made</text>
        <text className="br-axis" x={580} y={90} textAnchor="end">expires, after {human(ttl)}</text>
      </svg>
      <p className="u-verdict" role="status">{verdict}{kind === "self" && out ? " Signing out changed nothing: a self-contained token works until it expires." : ""}{kind === "opaque" && out ? " The server marked the token revoked, so the lookup fails from then on." : ""}</p>
    </figure>
  )
}
