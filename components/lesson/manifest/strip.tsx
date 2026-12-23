"use client"
// A row of segments, one column each: the quality chosen (bar height and name), the line speed during the download, and any stall.
import { LADDER, type Run } from "@/lib/manifest"
import "./mn.css"

export const mbit = (bps: number) => (bps / 1e6).toFixed(1)

/** `shown` limits how many segments are filled in; the rest stay faint. */
export function Strip({ run, trace, shown = 8 }: { run: Run; trace: number[]; shown?: number }) {
  return (
    <ol className="mn-strip" aria-label="One column per 6 second segment, left to right">
      {run.steps.map((s, i) => {
        const on = i < shown
        return (
          <li key={i} className={`mn-col${on && s.stall > 0 ? " is-stall" : ""}${on ? "" : " is-off"}`}>
            <div className="mn-barwrap"><div className="mn-bar" style={{ height: `${(s.rung + 1) * 25}%` }} /></div>
            <span className="mn-name">{LADDER[s.rung].name}</span>
            <span className="mn-sub">{mbit(trace[i])}</span>
            <span className="mn-stalltag">{s.stall > 0 ? `stall ${s.stall.toFixed(1)}s` : ""}</span>
          </li>
        )
      })}
    </ol>
  )
}
