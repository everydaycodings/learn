"use client"
// The signature figure: steal Alice's or Bob's phone at any point in the chat and see which recorded messages open,
// with one long key, with chains only, and with the double ratchet. Every tile is a real decryption attempt (lib/ratchet.ts).
import { useId, useMemo, useState } from "react"
import type { Mode } from "@/lib/ratchet"
import { NAME, getChat, thiefReads } from "./data"
import { Tiles } from "./tiles"
import { Verdict } from "./bytes"
import "./rt.css"

const MODES: { id: Mode; title: string; note: string }[] = [
  { id: "none", title: "One long-term key", note: "Every message is locked with the same key." },
  { id: "symmetric", title: "Chains only", note: "Each message key comes from a chain key by one HMAC, and the old chain key is deleted. Nothing new is ever mixed in." },
  { id: "double", title: "Chains and a new secret with every reply", note: "The double ratchet: the chains of the middle row, plus a fresh Diffie-Hellman secret each time the speaker changes." },
]
const list = (a: number[]) => (a.length ? a.map((n) => `#${n}`).join(", ") : "none")

export function ThiefLab() {
  const uid = useId()
  const tr = getChat()
  const n = tr.turns.length
  const [t, setT] = useState(2)
  const [who, setWho] = useState<"A" | "B">("A")
  const rows = useMemo(() => MODES.map((m) => {
    const r = thiefReads(t, who, m.id)
    const open = r.filter((x) => x.opened).map((x) => x.i)
    return { ...m, r, before: open.filter((i) => i <= t), after: open.filter((i) => i > t) }
  }), [t, who])
  const dbl = rows[2], sym = rows[1]
  const firstClosed = dbl.r.find((x) => x.i > t && !x.opened)?.i
  const left = n - t
  const text = t === n
    ? "The chat is over, so there is nothing left to read. Slide the thief back to see what a phone taken earlier would have given away."
    : `With chains only, the thief reads ${sym.after.length} of the ${left} later messages (${list(sym.after)}) and every one after that, for as long as the chat goes on. With the double ratchet the thief reads ${dbl.after.length} of them (${list(dbl.after)})${firstClosed ? `, and the first message that stays locked is #${firstClosed}` : ""}. Before the theft, the double ratchet gives up ${dbl.before.length} of ${t}.`
  return (
    <section className="rt-fig u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Steal a phone at any point in the chat and see which recorded messages open</p>
      <div className="rt-controls">
        <fieldset className="rt-seg">
          <legend>Whose phone is stolen</legend>
          {(["A", "B"] as const).map((w) => <label key={w}><input type="radio" name={`${uid}-who`} checked={who === w} onChange={() => setWho(w)} />{NAME[w]}</label>)}
        </fieldset>
        <div className="rt-slider">
          <label htmlFor={`${uid}-t`}>Stolen after message {t} of {n}{t === 0 ? " (before any message)" : ""}</label>
          <input id={`${uid}-t`} className="u-range" type="range" min={0} max={n} step={1} value={t} onChange={(e) => setT(+e.target.value)} aria-valuetext={t === 0 ? "before the first message" : `after message ${t}`} />
        </div>
      </div>
      <p className="u-cap">The thief copies everything the phone holds at that moment, and has recorded every message that crossed the network. Open means the thief can read it.</p>
      {rows.map((m) => (
        <div className="rt-mode" key={m.id}>
          <p className="rt-tiles-head">{m.title}: reads {m.before.length + m.after.length} of {n}</p>
          <p className="u-cap">{m.note}</p>
          <Tiles turns={tr.turns} readings={m.r} t={t} label={`${m.title}: which messages the thief can read`} />
        </div>
      ))}
      <div aria-live="polite">
        <Verdict ok={dbl.after.length < sym.after.length || left === 0}>{text}</Verdict>
      </div>
      <p className="u-cap">The chat history already shown on the phone is readable whatever the protocol does. This figure is about the recordings of the network, which is what forward secrecy and healing are about.</p>
    </section>
  )
}
