"use client"
import { useMemo, useState } from "react"
import type { CodeListing } from "@/lib/lesson-types"
import { DAYS, PURCHASES, firstDarkDay, plays } from "@/lib/drmlimit"
import { StepPlayer, type PlayerStep } from "../step-player"
import { Grid } from "./parts"
import "./drmlimit.css"

export function DrmlimitStepper({ listings }: { listings: CodeListing[] }) {
  const [shutdown, setShutdown] = useState(100)
  const steps: PlayerStep[] = useMemo(() => {
    const dark = (i: number) => firstDarkDay(PURCHASES[i].kind, shutdown, PURCHASES[i].lastOnline, PURCHASES[i].ttl)
    return [
      {
        title: "List what Alice bought", region: "model",
        figure: (
          <div className="dl-scroll"><table className="dl-table"><thead><tr><th scope="col">Purchase</th><th scope="col">Kind</th><th scope="col">Last asked the server</th><th scope="col">License lasts</th></tr></thead>
            <tbody>{PURCHASES.map((p) => <tr key={p.id}><th scope="row">{p.name}</th><td>{p.kind}</td><td className="num">{p.lastOnline < 0 ? "never" : `day ${p.lastOnline}`}</td><td className="num">{p.kind !== "stored" ? "not stored" : p.ttl === 0 ? "no end" : `${p.ttl} days`}</td></tr>)}</tbody></table></div>
        ),
        text: <p>Four numbers describe each purchase. The streamed film and the DRM-free file need none of the last two.</p>,
      },
      {
        title: "Find the first dark day", region: "end",
        figure: (
          <div className="dl-scroll"><table className="dl-table"><thead><tr><th scope="col">Purchase</th><th scope="col">First day it does not play</th></tr></thead>
            <tbody>{PURCHASES.map((p, i) => <tr key={p.id}><th scope="row">{p.name}</th><td className="num">{dark(i) === -1 ? "never" : `day ${dark(i)}`}</td></tr>)}</tbody></table></div>
        ),
        text: <p>With the server closing on day {shutdown}: the stream and the new phone stop that day. The 30-day license stops on {dark(1) === -1 ? "no day" : `day ${dark(1)}`}.</p>,
      },
      {
        title: "Ask about one day", region: "plays",
        figure: <Grid day={DAYS[2]} shutdown={shutdown} />,
        text: <p>Before the server closes, every purchase plays, because a missing or old license is fetched again. After it, only the end day decides. On day {DAYS[2]}, {PURCHASES.filter((p) => plays(p, DAYS[2], shutdown)).length} of {PURCHASES.length} play.</p>,
      },
      {
        title: "Print the table", region: "table",
        figure: (
          <div className="dl-scroll"><table className="dl-table"><thead><tr><th scope="col">Purchase</th>{DAYS.map((d) => <th scope="col" key={d}>Day {d}</th>)}</tr></thead>
            <tbody>{PURCHASES.map((p) => <tr key={p.id}><th scope="row">{p.id}</th>{DAYS.map((d) => <td key={d}>{plays(p, d, shutdown) ? "yes" : "no"}</td>)}</tr>)}</tbody></table></div>
        ),
        text: <p>The same rule, asked for five days. The last column is the one the DRM-free file wins.</p>,
      },
    ]
  }, [shutdown])
  return (
    <StepPlayer
      label="A store's license server closes"
      listings={listings}
      steps={steps}
      checkedLabel="Output of all five listings compared with each other and with lib/drmlimit.ts, on hand-worked days around each boundary."
      header={
        <div className="dl-ctl">
          <div className="u-field">
            <label htmlFor="dl-sd">The server closes on day {shutdown}</label>
            <input id="dl-sd" className="u-range" type="range" min={96} max={140} step={1} value={shutdown} onChange={(e) => setShutdown(Number(e.target.value))} />
          </div>
          <div className="dl-btns"><button type="button" className="u-btn-quiet" onClick={() => setShutdown(100)}>Reset to day 100</button></div>
        </div>
      }
    />
  )
}
