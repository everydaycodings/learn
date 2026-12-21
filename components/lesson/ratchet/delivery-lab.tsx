"use client"
// Level 2: messages arrive late, out of order, or never. A real receiver (lib/ratchet.ts) opens them, and the table shows its stored keys.
import { useId, useMemo, useState } from "react"
import { AD0, chat, decrypt, type Message } from "@/lib/ratchet"
import { Verdict } from "./bytes"
import "./rt.css"

const WORDS = ["one", "two", "three", "four", "five"]
const PRESETS = [
  { id: "order", label: "In order", seq: [1, 2, 3, 4, 5] },
  { id: "late", label: "Message 2 arrives last", seq: [1, 3, 4, 5, 2] },
  { id: "lost", label: "Message 3 never arrives", seq: [1, 2, 4, 5] },
  { id: "back", label: "Backwards", seq: [5, 4, 3, 2, 1] },
]
const LIMITS = [2, 10]
let cache: ReturnType<typeof chat> | null = null
const get = () => (cache ??= chat("AAAAA", WORDS))

export function DeliveryLab() {
  const uid = useId()
  const [preset, setPreset] = useState("late")
  const [limit, setLimit] = useState(10)
  const rows = useMemo(() => {
    const tr = get()
    const out: { k: number; plain: string | null; error: string | null; stored: number[] }[] = []
    let bob = tr.snaps[0].B
    for (const k of PRESETS.find((p) => p.id === preset)!.seq) {
      const m: Message = tr.turns[k - 1].msg
      const r = decrypt(bob, m, AD0, { maxSkip: limit })
      bob = r.state
      out.push({ k, plain: r.plain ? String.fromCharCode(...r.plain) : null, error: r.error, stored: bob.skipped.map((s) => s.n + 1) })
    }
    return out
  }, [preset, limit])
  const last = rows[rows.length - 1]
  const opened = rows.filter((r) => r.plain).length
  return (
    <section className="rt-fig u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Deliver five messages in a chosen order to a real receiver</p>
      <div className="rt-controls">
        <fieldset className="rt-seg">
          <legend>What the network does</legend>
          {PRESETS.map((p) => <label key={p.id}><input type="radio" name={`${uid}-p`} checked={preset === p.id} onChange={() => setPreset(p.id)} />{p.label}</label>)}
        </fieldset>
        <fieldset className="rt-seg">
          <legend>Most messages one jump may skip</legend>
          {LIMITS.map((l) => <label key={l}><input type="radio" name={`${uid}-l`} checked={limit === l} onChange={() => setLimit(l)} />{l}</label>)}
        </fieldset>
      </div>
      <div className="rt-scroll">
        <table className="rt-table">
          <caption className="sr-only">Each delivery and what the receiver kept</caption>
          <thead><tr><th scope="col">Arrives</th><th scope="col">Result</th><th scope="col">Keys kept for messages not yet read</th></tr></thead>
          <tbody>{rows.map((r, i) => <tr key={i}><td>message {r.k}</td><td>{r.plain ? `opened: "${r.plain}"` : `refused: ${r.error}`}</td><td>{r.stored.length ? r.stored.map((n) => `#${n}`).join(", ") : "none"}</td></tr>)}</tbody>
        </table>
      </div>
      <div aria-live="polite">
        <Verdict ok={opened === rows.length}>
          {opened} of the {rows.length} delivered messages opened.{" "}
          {last.stored.length ? `The receiver ends holding keys for ${last.stored.map((n) => `#${n}`).join(", ")}. Each is a key that has not been used or deleted, so a thief who copies the phone now can open those messages if their ciphertext was recorded.` : "The receiver ends holding no spare keys, so nothing is left for a thief to use."}
        </Verdict>
      </div>
    </section>
  )
}
