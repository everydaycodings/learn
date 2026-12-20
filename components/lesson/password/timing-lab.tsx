"use client"
// Timing lab: how a site that skips the hash for unknown names gives them away, and what a slow hash costs the server under load.
// Login times are the measured per-hash times in lib/password.ts plus a fixed 0.3 ms for the database lookup (an assumption, stated on the figure).
import { useId, useState } from "react"
import { SERVER, loginMs, loginTime, loginsPerSecond, type Kind } from "@/lib/password"
import "./pw.css"

const fmt = (n: number) => Math.round(n).toLocaleString("en-US")
const CHOICES: { kind: Kind; cost: number; label: string }[] = [
  { kind: "sha256", cost: 1, label: "SHA-256, one pass" },
  { kind: "pbkdf2", cost: 600_000, label: "PBKDF2, 600,000 iterations" },
  { kind: "bcrypt", cost: 10, label: "bcrypt, work factor 10" },
  { kind: "scrypt", cost: 17, label: "scrypt, N = 2^17" },
]
const CORES = [1, 4, 8, 16]
const ms = (x: number) => (x < 1 ? `${x.toFixed(2)} ms` : `${x < 10 ? x.toFixed(1) : Math.round(x)} ms`)

export function TimingLab() {
  const uid = useId()
  const [dummy, setDummy] = useState(false)
  const [pick, setPick] = useState(1)
  const [cores, setCores] = useState(8)
  const c = CHOICES[pick]
  const h = loginMs(c.kind, c.cost)
  const rows = [
    { label: "known name, wrong password", t: loginTime(true, dummy, h) },
    { label: "name that does not exist", t: loginTime(false, dummy, h) },
  ]
  const top = Math.max(...rows.map((r) => r.t))
  const gap = rows[0].t - rows[1].t
  const per = loginsPerSecond(cores, h)

  return (
    <section className="pw-pol u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Login timing and the cost of slow hashes</p>
      <div className="pw-lab-ctl">
        <div className="u-field">
          <label htmlFor={`${uid}-h2`}>How the site stores passwords</label>
          <select id={`${uid}-h2`} value={pick} onChange={(e) => setPick(+e.target.value)}>
            {CHOICES.map((x, i) => <option key={x.label} value={i}>{x.label}</option>)}
          </select>
        </div>
        <label className="u-toggle">
          <input type="checkbox" checked={dummy} onChange={(e) => setDummy(e.target.checked)} />
          Hash a dummy record for unknown names
        </label>
        <div className="u-field">
          <label htmlFor={`${uid}-c`}>Server cores doing logins</label>
          <select id={`${uid}-c`} value={cores} onChange={(e) => setCores(+e.target.value)}>
            {CORES.map((x) => <option key={x} value={x}>{x}</option>)}
          </select>
        </div>
      </div>
      <div className="pw-bars" role="group" aria-label="Time to answer a login">
        {rows.map((r) => (
          <div className="pw-row" key={r.label}>
            <span>{r.label}: <b>{ms(r.t)}</b></span>
            <i style={{ width: `${Math.max(1, (r.t / top) * 100)}%` }} aria-hidden />
          </div>
        ))}
      </div>
      <p className="u-verdict" role="status" aria-live="polite">
        {gap < 0.05
          ? "The two answers take the same time. Timing tells an attacker nothing about which names exist."
          : `The unknown name is refused ${fmt(rows[0].t / rows[1].t)} times faster. An attacker with a list of e-mail addresses can sort the real accounts from the rest by timing alone.`}
      </p>
      <div className="u-stats" role="group" aria-label="Cost under load">
        <p><b className="num">{ms(h)}</b><span>of one core for each hash</span></p>
        <p><b className="num">{fmt(per)}</b><span>logins a second that {cores} core{cores === 1 ? "" : "s"} can check</span></p>
        <p><b className="num">{fmt(per * 60)}</b><span>login requests a minute that would use every core</span></p>
      </div>
      <p className="u-cap">Hash times measured on {SERVER.cpu}; the database lookup is assumed to take 0.3 ms. Your server will differ: measure it.</p>
    </section>
  )
}
