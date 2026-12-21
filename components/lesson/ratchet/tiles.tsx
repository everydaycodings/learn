// The chat as tiles: each message is locked or open to the thief, with a word and an icon, not only a colour.
import { LockOpen, LockSimple } from "@phosphor-icons/react"
import type { Reading, Turn } from "@/lib/ratchet"
import { NAME } from "./data"
import "./rt.css"

export function Tiles({ turns, readings, t, label }: { turns: Turn[]; readings: Reading[]; t: number; label: string }) {
  return (
    <ol className="rt-tiles" aria-label={label}>
      {turns.map((x) => {
        const r = readings[x.i - 1]
        const when = x.i <= t ? "sent before the theft" : "sent after the theft"
        return (
          <li key={x.i} className="rt-tile" data-open={r.opened || undefined} data-past={x.i <= t || undefined} aria-label={`Message ${x.i} from ${NAME[x.from]}, ${when}: ${r.opened ? `the thief reads it, "${r.text}"` : "still locked"}`}>
            <span className="rt-tn" aria-hidden>#{x.i} {NAME[x.from]}</span>
            <span className="rt-ts" aria-hidden>{r.opened ? <><LockOpen weight="bold" /> open</> : <><LockSimple weight="bold" /> closed</>}</span>
            <span className="rt-tt" aria-hidden>{r.opened ? `"${r.text}"` : "locked bytes"}</span>
            <span className="rt-tw" aria-hidden>{x.i <= t ? "before theft" : "after theft"}</span>
          </li>
        )
      })}
    </ol>
  )
}
