"use client"
// Level 2 lab: press keys and watch the windows step like an odometer, including the double step.
import { useId, useState } from "react"
import { BASE, NOTCH, idx, step, win, winText } from "@/lib/enigma"
import { Windows } from "./parts"
import "./enigma.css"

const PRESETS = [
  { name: "Start AAA", start: "AAA" },
  { name: "Right rotor on its notch: AAU", start: "AAU" },
  { name: "The double step: ADU", start: "ADU" },
]
const names = ["left", "middle", "right"]

export function Odometer() {
  const uid = useId()
  const [start, setStart] = useState("ADU")
  const [log, setLog] = useState<number[][]>([win("ADU")])
  const pos = log[log.length - 1]
  const prev = log.length > 1 ? log[log.length - 2] : null
  const moved = prev ? names.filter((_, i) => pos[i] !== prev[i]) : []
  const press = () => setLog((l) => [...l, step(l[l.length - 1], BASE.order)])
  const set = (s: string) => { setStart(s); setLog([win(s)]) }
  const middle = pos[1] === idx(NOTCH[BASE.order[1]])
  return (
    <section className="en-lab u-panel" aria-labelledby={`${uid}-h`}>
      <fieldset className="en-ctl en-pick">
        <legend id={`${uid}-h`}>Where the rotors start (rotors I, II, III)</legend>
        {PRESETS.map((p) => <button key={p.start} type="button" className="u-btn-quiet" aria-pressed={start === p.start} onClick={() => set(p.start)}>{p.name}</button>)}
      </fieldset>
      <Windows pos={pos} order={BASE.order} label="Windows now" />
      <div className="en-btns">
        <button type="button" className="u-btn" onClick={press}>Press a key</button>
        <button type="button" className="u-link" onClick={() => set(start)} disabled={log.length === 1}>Back to the start</button>
      </div>
      <p className="en-res u-verdict" role="status">
        {prev ? `Window ${winText(prev)} became ${winText(pos)}. Moved: ${moved.join(", ")}.` : `Window ${winText(pos)}. Press a key to turn the rotors.`}
        {prev && moved.length === 3 ? " All three moved: the middle rotor was on its notch." : ""}
      </p>
      <p className="u-cap">{middle ? "The middle rotor is on its notch, so the next press moves it again and takes the left rotor with it." : `The notches (rotors I, II, III): ${BASE.order.map((n) => NOTCH[n]).join(", ")}. Windows so far: ${log.map(winText).join(" ")}.`}</p>
      <p className="en-hist" aria-hidden>{log.slice(-8).map((p, i) => <span key={i} className="mono">{winText(p)}</span>)}</p>
    </section>
  )
}
