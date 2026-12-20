"use client"
// Signature interaction: change the salt, a label, or one bit of the secret, and see which of the three keys change.
import { useId, useMemo, useState } from "react"
import { ArrowCounterClockwise } from "@phosphor-icons/react"
import { LABELS, SALT_TEXT, SECRET, bitDiff, fromText, sessionKeys, type Job } from "@/lib/kdf"
import { KdRun } from "./run"
import "./kd.css"

const NAMES: Record<Job, string> = { c2s: "Client to server key", s2c: "Server to client key", nonce: "Nonce base" }
const BITS: Record<Job, number> = { c2s: 256, s2c: 256, nonce: 96 }
const BASE = sessionKeys()

export function DeriveLab() {
  const uid = useId()
  const [salt, setSalt] = useState(SALT_TEXT)
  const [labels, setLabels] = useState<Record<Job, string>>({ ...LABELS })
  const [flip, setFlip] = useState(false)
  const [bit, setBit] = useState(0)

  const r = useMemo(() => {
    const secret = SECRET.slice()
    if (flip) secret[bit >> 3] ^= 1 << (bit & 7)
    const k = sessionKeys(secret, fromText(salt), labels)
    const jobs = (Object.keys(NAMES) as Job[]).map((j) => ({ j, key: k[j], bits: bitDiff(k[j], BASE[j]) }))
    return { jobs, secret }
  }, [salt, labels, flip, bit])

  const changed = r.jobs.filter((x) => x.bits > 0)
  const same = r.jobs.filter((x) => x.bits === 0)
  const untouched = changed.length === 0
  const reset = () => { setSalt(SALT_TEXT); setLabels({ ...LABELS }); setFlip(false); setBit(0) }
  const summary = untouched
    ? "Nothing changed: these are our three keys."
    : `Changed: ${changed.map((x) => NAMES[x.j].toLowerCase()).join(", ")}.${same.length ? ` Unchanged: ${same.map((x) => NAMES[x.j].toLowerCase()).join(", ")}.` : " Nothing stayed the same."}`
  const secretMark = (i: number) => (flip && i === bit >> 3 ? ("mark" as const) : undefined)

  return (
    <section className="kd-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Change an input and see which keys change</p>
      <div className="kd-ctl is-two">
        <div className="u-field">
          <label htmlFor={`${uid}-salt`}>Salt (public text)</label>
          <input id={`${uid}-salt`} className="mono" value={salt} maxLength={40} spellCheck={false} autoComplete="off" onChange={(e) => setSalt(e.target.value)} />
        </div>
        <div className="u-field">
          <label htmlFor={`${uid}-bit`}>Bit of the secret to flip (0 to 255)</label>
          <input id={`${uid}-bit`} type="number" min={0} max={255} value={bit} onChange={(e) => setBit(Math.min(255, Math.max(0, Math.floor(+e.target.value || 0))))} />
        </div>
      </div>
      <label className="u-toggle"><input type="checkbox" checked={flip} onChange={(e) => setFlip(e.target.checked)} /> Flip that bit of the secret</label>
      <div className="kd-ctl">
        {(Object.keys(NAMES) as Job[]).map((j) => (
          <div className="u-field" key={j}>
            <label htmlFor={`${uid}-l-${j}`}>Label for the {NAMES[j].toLowerCase()}</label>
            <input id={`${uid}-l-${j}`} className="mono" value={labels[j]} maxLength={60} spellCheck={false} autoComplete="off" onChange={(e) => setLabels({ ...labels, [j]: e.target.value })} />
          </div>
        ))}
      </div>
      <div className="kd-row"><span>Shared secret (the marked byte holds the flipped bit)</span><KdRun bytes={r.secret} tone="key" label="Shared secret" limit={16} mark={secretMark} /></div>
      <div className="kd-keys">
        {r.jobs.map(({ j, key, bits }) => (
          <div key={j} className={`kd-keyrow ${bits ? "is-changed" : ""}`}>
            <b>{NAMES[j]}</b>
            <KdRun bytes={key} tone="key" label={NAMES[j]} limit={16} />
            <span className="u-cap">{bits ? `Changed: ${bits} of ${BITS[j]} bits differ from our key.` : "Same as our key."}</span>
          </div>
        ))}
      </div>
      <div className="kd-btns">
        <p className="u-verdict" role="status" aria-live="polite">{summary}</p>
        <button type="button" className="u-link" onClick={reset} disabled={untouched}><ArrowCounterClockwise size={14} aria-hidden /> Reset to our example</button>
      </div>
    </section>
  )
}
