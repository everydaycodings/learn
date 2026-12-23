"use client"
// Level 4 break-it lab: Alice is refunded in the middle of the film. How long does a license already issued keep working?
import { useId, useState } from "react"
import { revokeTail } from "@/lib/licserver"
import "./licserver.css"

const FILM = 120
const KINDS: { id: string; label: string; len: number; film: number }[] = [
  { id: "5", label: "Stream, license of 5 minutes", len: 5, film: FILM },
  { id: "15", label: "Stream, license of 15 minutes", len: 15, film: FILM },
  { id: "60", label: "Stream, license of 1 hour", len: 60, film: FILM },
  { id: "360", label: "Stream, license of 6 hours", len: 360, film: FILM },
  { id: "off", label: "Offline copy, 48 hours of rental", len: 2880, film: 2880 },
]
const mins = (n: number) => (n >= 120 ? `${Math.floor(n / 60)} h ${n % 60} min` : `${n} min`)

export function RevokeLab() {
  const uid = useId()
  const [kind, setKind] = useState("15")
  const [at, setAt] = useState(61)
  const k = KINDS.find((x) => x.id === kind)!
  const r = revokeTail(k.len, at, k.film)
  const total = k.film
  return (
    <section className="u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Refund Alice and see how long her license keeps working</p>
      <fieldset className="ls-opts">
        <legend>What her player holds</legend>
        <div className="ls-opts-grid">
          {KINDS.map((x) => <label key={x.id} className="u-toggle"><input type="radio" name={`${uid}-k`} checked={kind === x.id} onChange={() => setKind(x.id)} /> {x.label}</label>)}
        </div>
      </fieldset>
      <div className="u-field">
        <label htmlFor={`${uid}-m`}>Refund and cancel the rental at minute {at} of the {FILM}-minute film</label>
        <input id={`${uid}-m`} className="u-range" type="range" min={0} max={FILM - 1} step={1} value={at} onChange={(e) => setAt(Number(e.target.value))} />
      </div>
      <div className="ls-bar" role="img" aria-label={`The first ${at} minutes were already watched. She keeps access for ${r.keeps} more minutes.`}>
        <span className="ls-cut" style={{ width: `${(at / total) * 100}%` }} />
        <span className="ls-kept" style={{ width: `${(r.keeps / total) * 100}%` }} />
      </div>
      <p className="u-cap">Hatched: already watched when the rental is cancelled. Blue with a bar at its end: still playable with the license she already holds.</p>
      <p className="u-verdict ls-res" role="status">
        She can keep watching for <b className="num">{mins(r.keeps)}</b> after the cancellation. Her player asks the server for {r.requests} license{r.requests === 1 ? "" : "s"} over the film.
      </p>
    </section>
  )
}
