"use client"
// Level 4: break it. Three forged messages hit a receiver that is built right, and one that changes its state before the check
// or has no skip limit. Everything runs on lib/ratchet.ts: the same receiver as the listing, with the two shortcuts switched on.
import { useId, useMemo, useState } from "react"
import { AD0, MAX_SKIP, chat, decrypt, fingerprint, worstBytes, worstSkipped, type Message } from "@/lib/ratchet"
import { Num, Verdict } from "./bytes"
import "./rt.css"

const ATTACKS = [
  { id: "forged", label: "A forged message" },
  { id: "zero", label: "An all-zero public key" },
  { id: "huge", label: "A huge message number" },
  { id: "replay", label: "A replay" },
] as const
type Attack = (typeof ATTACKS)[number]["id"]
const WORDS = ["one", "two", "three"]
let cache: ReturnType<typeof chat> | null = null
const get = () => (cache ??= chat("AAA", WORDS))
const fmt = (n: number) => n.toLocaleString("en-US")
const GB = (b: number) => `${(b / 1e9).toFixed(0)} GB`

export function BreakLab() {
  const uid = useId()
  const [attack, setAttack] = useState<Attack>("forged")
  const [late, setLate] = useState(false) // the broken receiver: changes state before the check
  const [free, setFree] = useState(false) // the broken receiver: no skip limit
  const r = useMemo(() => {
    const tr = get()
    const [m1, m2] = [tr.turns[0].msg, tr.turns[1].msg]
    const bob0 = decrypt(tr.snaps[0].B, m1).state // Bob has opened message 1 already
    const bad: Record<Attack, Message> = {
      forged: { header: m2.header, ct: m2.ct.map((x, i) => (i === 0 ? x ^ 1 : x)) },
      zero: { header: { ...m2.header, pub: new Array(32).fill(0) }, ct: m2.ct },
      huge: { header: { ...m2.header, n: 1_000_000 }, ct: m2.ct },
      replay: m1,
    }
    const opts = { commitEarly: late, maxSkip: free ? Infinity : MAX_SKIP }
    const hit = decrypt(bob0, bad[attack], AD0, opts)
    const next = decrypt(hit.state, m2, AD0, opts)
    return { hit, next, before: fingerprint(bob0), after: fingerprint(hit.state) }
  }, [attack, late, free])
  const blowup = !!r.hit.error?.startsWith("would need")
  const fine = !blowup && r.next.plain !== null && r.before === r.after
  return (
    <section className="rt-fig u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Attack a receiver, then deliver the genuine next message</p>
      <fieldset className="rt-seg">
        <legend>Pick an attack. Anyone who can reach the receiver can send it: it needs no key.</legend>
        {ATTACKS.map((a) => <label key={a.id}><input type="radio" name={`${uid}-a`} checked={attack === a.id} onChange={() => setAttack(a.id)} />{a.label}</label>)}
      </fieldset>
      <div className="rt-btns">
        <label className="u-toggle"><input type="checkbox" checked={late} onChange={(e) => setLate(e.target.checked)} /> Change the state before the check (wrong)</label>
        <label className="u-toggle"><input type="checkbox" checked={free} onChange={(e) => setFree(e.target.checked)} /> No limit on skipped keys (wrong)</label>
      </div>
      <div className="rt-nums" aria-live="polite">
        <Num label="state before" value={r.before} tone="faint" />
        <Num label="state after the attack" value={r.after} tone={r.before === r.after ? "faint" : "key"} />
        <Num label="keys the receiver computed" value={fmt(r.hit.work)} tone="faint" />
      </div>
      <p className="rt-line"><b>The attack</b><span>{r.hit.plain ? "accepted" : `refused: ${r.hit.error}`}</span></p>
      <p className="rt-line"><b>Then the real message 2</b><span>{r.next.plain ? `opens: "${String.fromCharCode(...r.next.plain)}"` : `refused: ${r.next.error}`}</span></p>
      <div aria-live="polite">
        <Verdict ok={fine}>
          {fine
            ? "The receiver is unharmed: the attack changed nothing, and the genuine message still opens."
            : blowup
              ? `The receiver would have to compute ${fmt(r.hit.work)} keys and store them before it could even look at the check. With the largest number the header can hold it would be ${fmt(worstSkipped)} keys and about ${GB(worstBytes)} of memory, from one message that costs the sender nothing.`
              : "The attack changed the receiver's state, and the genuine message no longer opens. A stranger who knows no key has broken the conversation."}
        </Verdict>
      </div>
    </section>
  )
}
