"use client"
// The purchases table: one row per purchase, with what plays on one day. Every value comes from lib/drmlimit.ts.
import { CheckCircle, XCircle } from "@phosphor-icons/react"
import { PURCHASES, SHUTDOWN, firstDarkDay, plays } from "@/lib/drmlimit"
import "./drmlimit.css"

export function Grid({ day, shutdown = SHUTDOWN }: { day: number; shutdown?: number }) {
  return (
    <div className="dl-scroll">
      <table className="dl-table">
        <caption className="sr-only">What plays on day {day}, with the license server {day < shutdown ? "open" : "closed"}</caption>
        <thead><tr><th scope="col">What Alice bought</th><th scope="col">Stops on</th><th scope="col">Day {day}</th></tr></thead>
        <tbody>
          {PURCHASES.map((p) => {
            const end = firstDarkDay(p.kind, shutdown, p.lastOnline, p.ttl)
            const ok = plays(p, day, shutdown)
            return (
              <tr key={p.id}>
                <th scope="row">{p.name}</th>
                <td className="num">{end === -1 ? "never" : `day ${end}`}</td>
                <td className={ok ? "dl-ok" : "dl-no"}>
                  <span className="dl-yn">{ok ? <CheckCircle size={18} weight="fill" aria-hidden /> : <XCircle size={18} weight="fill" aria-hidden />}{ok ? "plays" : "does not play"}</span>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

export const serverWord = (day: number, shutdown = SHUTDOWN) => (day < shutdown ? "open" : "closed")
