"use client"
// Join a label and some data into one info value. Written one after the other, two different pairs can give the same bytes, and so the same key.
import { useId, useMemo, useState } from "react"
import { SALT, SECRET, hkdf, joinLen, joinPlain, toHex } from "@/lib/kdf"
import { KdRun } from "./run"
import "./kd.css"

type Mode = "plain" | "length"
type Pair = { label: string; data: string }
const PAIRS: [Pair, Pair] = [{ label: "mail", data: "box7" }, { label: "mailbox", data: "7" }]

export function JoinLab() {
  const uid = useId()
  const [mode, setMode] = useState<Mode>("plain")
  const [pairs, setPairs] = useState<[Pair, Pair]>(PAIRS)
  const set = (i: 0 | 1, k: keyof Pair, v: string) => setPairs((p) => (i === 0 ? [{ ...p[0], [k]: v }, p[1]] : [p[0], { ...p[1], [k]: v }]))

  const r = useMemo(() => {
    const join = mode === "plain" ? joinPlain : joinLen
    const out = pairs.map((p) => {
      const info = join(p.label.slice(0, 100), p.data.slice(0, 100))
      return { info, key: hkdf(SECRET, SALT, info, 32) }
    })
    return { out, sameInfo: toHex(out[0].info) === toHex(out[1].info), sameKey: toHex(out[0].key) === toHex(out[1].key) }
  }, [mode, pairs])
  const samePair = pairs[0].label === pairs[1].label && pairs[0].data === pairs[1].data
  const verdict = samePair
    ? "The two pairs are the same, so of course the keys are the same. Change one of them."
    : r.sameKey
      ? "Two different pairs, one key. Both purposes would use the same key, and nothing separates them."
      : "Two different pairs, two different keys."

  return (
    <section className="kd-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Join a label and data two ways</p>
      <fieldset className="kd-ctl">
        <legend>How the label and the data are joined</legend>
        <div className="kd-modes">
          <button type="button" className="u-btn-quiet" aria-pressed={mode === "plain"} onClick={() => setMode("plain")}>One after the other</button>
          <button type="button" className="u-btn-quiet" aria-pressed={mode === "length"} onClick={() => setMode("length")}>Each part with its length in front</button>
        </div>
      </fieldset>
      <div className="kd-cols">
        {([0, 1] as const).map((i) => (
          <div className="kd-col" key={i}>
            <h3>Pair {i === 0 ? "one" : "two"}</h3>
            <div className="u-field">
              <label htmlFor={`${uid}-l${i}`}>Label (what the key is for)</label>
              <input id={`${uid}-l${i}`} className="mono" value={pairs[i].label} maxLength={30} spellCheck={false} autoComplete="off" onChange={(e) => set(i, "label", e.target.value)} />
            </div>
            <div className="u-field">
              <label htmlFor={`${uid}-d${i}`}>Data (whose key it is)</label>
              <input id={`${uid}-d${i}`} className="mono" value={pairs[i].data} maxLength={30} spellCheck={false} autoComplete="off" onChange={(e) => set(i, "data", e.target.value)} />
            </div>
            <div className="kd-row"><span>Info bytes that go into HKDF</span><KdRun bytes={r.out[i].info} tone="data" label={`Info of pair ${i + 1}`} /></div>
            <div className="kd-row"><span>First 8 bytes of the 32-byte key</span><KdRun bytes={r.out[i].key} tone="key" label={`Key of pair ${i + 1}`} limit={8} /></div>
          </div>
        ))}
      </div>
      <p className="u-verdict" role="status" aria-live="polite">{verdict}</p>
    </section>
  )
}
