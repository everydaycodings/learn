"use client"
// Levels 2 and 4: what each defence does to each threat. ThreatTable shows every cell; ThreatLab switches defences off.
import { useId, useState } from "react"
import { CheckCircle, MinusCircle, XCircle } from "@phosphor-icons/react"
import { DEFENCES, EFFECT, THREATS, WORDS, against, type Effect } from "@/lib/drmlimit"
import "./drmlimit.css"

const SHORT: Record<Effect, string> = { stops: "stops it", limits: "limits it", traces: "traces it", "may trace": "may trace it", none: "no effect" }
const Icon = ({ e }: { e: Effect }) => e === "stops" ? <CheckCircle size={16} weight="fill" aria-hidden /> : e === "none" ? <XCircle size={16} weight="fill" aria-hidden /> : <MinusCircle size={16} weight="fill" aria-hidden />

export function ThreatTable() {
  return (
    <div className="dl-scroll">
      <table className="dl-table">
        <caption className="sr-only">What each defence does against each threat</caption>
        <thead><tr><th scope="col">Threat</th>{DEFENCES.map((d) => <th scope="col" key={d.id}>{d.name}</th>)}</tr></thead>
        <tbody>
          {THREATS.map((t) => (
            <tr key={t.id}>
              <th scope="row">{t.name}</th>
              {EFFECT[t.id].map((e, i) => <td key={i} className={e === "stops" ? "dl-ok" : e === "none" ? "dl-no" : ""}><span className="dl-yn"><Icon e={e} />{SHORT[e]}</span></td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function ThreatLab() {
  const uid = useId()
  const [on, setOn] = useState<string[]>(DEFENCES.map((d) => d.id))
  const flip = (id: string) => setOn((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))
  const camera = against("camera", on)
  return (
    <section className="u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Switch defences on and off and see what is left against each threat</p>
      <fieldset className="dl-opts">
        <legend>Defences switched on</legend>
        <div className="dl-opts-grid">
          {DEFENCES.map((d) => (
            <label key={d.id} className="u-toggle"><input type="checkbox" checked={on.includes(d.id)} onChange={() => flip(d.id)} /> {d.name}: {d.says}</label>
          ))}
        </div>
        <div className="dl-btns">
          <button type="button" className="u-btn-quiet" onClick={() => setOn(DEFENCES.map((d) => d.id))}>All on</button>
          <button type="button" className="u-btn-quiet" onClick={() => setOn([])}>All off</button>
        </div>
      </fieldset>
      <div className="dl-scroll">
        <table className="dl-table">
          <caption className="sr-only">The best result against each threat with the chosen defences</caption>
          <thead><tr><th scope="col">Threat</th><th scope="col">Best result</th></tr></thead>
          <tbody>
            {THREATS.map((t) => {
              const e = against(t.id, on)
              return <tr key={t.id}><th scope="row">{t.name}</th><td className={e === "stops" ? "dl-ok" : e === "none" ? "dl-no" : ""}><span className="dl-yn"><Icon e={e} />{WORDS[e]}</span></td></tr>
            })}
          </tbody>
        </table>
      </div>
      <p className="u-verdict dl-res" role="status">{camera === "stops" ? "A camera is stopped." : `Against a camera: ${WORDS[camera]}.`} {on.length} of {DEFENCES.length} defences are on.</p>
    </section>
  )
}
