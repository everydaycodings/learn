"use client"
// Level 4 break-it lab: what a person gets from the things they hold. Each result comes from running the toy.
import { useId, useState } from "react"
import { attempt, type Holds } from "@/lib/drmintro"
import "./drmintro.css"

const ITEMS: { key: keyof Holds; label: string }[] = [
  { key: "file", label: "The encrypted film from the CDN" },
  { key: "license", label: "Alice's license (32 wrapped bytes)" },
  { key: "deviceKey", label: "The secret key of alice-phone" },
  { key: "camera", label: "A camera pointed at the screen" },
]

export function LimitsLab() {
  const uid = useId()
  const [h, setH] = useState<Holds>({ file: true, license: false, deviceKey: false, camera: false })
  const r = attempt(h)
  return (
    <section className="u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>What an attacker gets from what they hold</p>
      <fieldset className="di-opts">
        <legend>What the attacker holds</legend>
        {ITEMS.map((x) => (
          <label key={x.key} className="u-toggle"><input type="checkbox" checked={h[x.key]} onChange={(e) => setH({ ...h, [x.key]: e.target.checked })} /> {x.label}</label>
        ))}
      </fieldset>
      <p className="di-out" role="status">
        <b>{r.full ? "A clean copy of the film: " : r.got === "nothing" ? "Result: " : "What they get: "}</b>
        <span className="mono">{r.got}</span>
        <br />
        <span className="u-cap">{r.how}</span>
      </p>
    </section>
  )
}
