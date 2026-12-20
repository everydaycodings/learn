"use client"
// The Caesar wheel: plain alphabet on the outside, the alphabet slid by `shift` on the inside. Also the two small figures built on it.
import { useId, useState } from "react"
import { Minus, Plus } from "@phosphor-icons/react"
import { caesar, shiftLetter, SHORT, SHIFT } from "@/lib/classical"
import { letter } from "./data"
import "./classical.css"

const r1 = (n: number) => Math.round(n * 10) / 10
const at = (i: number, r: number) => { const a = (-90 + (i * 360) / 26) * (Math.PI / 180); return { x: r1(100 + r * Math.cos(a)), y: r1(100 + r * Math.sin(a)) } }

/** `focus` is a plain letter number (0 to 25) to outline on both rings. */
export function Wheel({ shift, focus, label }: { shift: number; focus?: number; label: string }) {
  return (
    <svg className="cls-wheel" viewBox="0 0 200 200" role="img" aria-label={label}>
      <circle cx="100" cy="100" r="95" className="cls-ring" />
      <circle cx="100" cy="100" r="75" className="cls-ring" />
      <circle cx="100" cy="100" r="51" className="cls-ring" />
      {Array.from({ length: 26 }, (_, i) => {
        const o = at(i, 85), n = at(i, 63)
        return (
          <g key={i} className={focus === i ? "is-hot" : undefined}>
            {focus === i && <><circle cx={o.x} cy={o.y} r="8" className="cls-dot" /><circle cx={n.x} cy={n.y} r="8" className="cls-dot is-lock" /></>}
            <text x={o.x} y={o.y} className="cls-wl" textAnchor="middle" dominantBaseline="central">{letter(i)}</text>
            <text x={n.x} y={n.y} className="cls-wl is-inner" textAnchor="middle" dominantBaseline="central">{shiftLetter(letter(i), shift)}</text>
          </g>
        )
      })}
      <text x="100" y="94" className="cls-wc" textAnchor="middle">shift</text>
      <text x="100" y="112" className="cls-wc is-big" textAnchor="middle">{shift}</text>
    </svg>
  )
}

/** Stepper buttons and a slider for a shift from 0 to 25. */
function ShiftControl({ shift, set, id }: { shift: number; set: (n: number) => void; id: string }) {
  return (
    <div className="cls-shift">
      <button type="button" className="u-icon" onClick={() => set((shift + 25) % 26)} aria-label="Shift one less"><Minus size={18} /></button>
      <div className="u-field">
        <label htmlFor={id}>Shift: {shift}</label>
        <input id={id} className="u-range" type="range" min={0} max={25} value={shift} onChange={(e) => set(+e.target.value)} aria-valuetext={`shift ${shift}`} />
      </div>
      <button type="button" className="u-icon" onClick={() => set((shift + 1) % 26)} aria-label="Shift one more"><Plus size={18} /></button>
    </div>
  )
}

/** Level 1: turn the wheel and lock a message of your own. */
export function WheelLab() {
  const uid = useId()
  const [shift, setShift] = useState(SHIFT)
  const [text, setText] = useState(SHORT)
  const clean = text.toUpperCase()
  const first = clean.search(/[A-Z]/)
  const out = caesar(clean, shift)
  return (
    <section className="cls-lab u-panel" aria-label="Caesar wheel">
      <div className="cls-wheelbox">
        <Wheel shift={shift} focus={first >= 0 ? clean.charCodeAt(first) - 65 : undefined} label={`Caesar wheel at shift ${shift}: the letter on the outside is replaced by the letter beneath it, so A becomes ${shiftLetter("A", shift)}.`} />
        <p className="u-cap">Outside: the letter you write. Inside: the letter that is sent. The outlined pair is the first letter of your message.</p>
      </div>
      <div className="cls-side">
        <ShiftControl shift={shift} set={setShift} id={`${uid}-s`} />
        <div className="u-field">
          <label htmlFor={`${uid}-t`}>Your message</label>
          <input id={`${uid}-t`} className="mono" value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} autoComplete="off" />
        </div>
        <div className="cls-out">
          <span className="u-cap">Locked message</span>
          <output className="mono cls-big" aria-live="polite">{out || "\u00a0"}</output>
        </div>
        <p className="u-why">{shift === 0 ? "Shift 0 moves nothing, so the message is sent as it is." : `Every letter moves ${shift} place${shift === 1 ? "" : "s"} along. Letters past Z wrap round to A.`}</p>
      </div>
    </section>
  )
}

/** Level 1: all 26 shifts of one locked message, one of which reads as English. */
export function TryAll() {
  const uid = useId()
  const [text, setText] = useState(caesar(SHORT, SHIFT))
  const clean = text.toUpperCase()
  return (
    <section className="cls-lab cls-try u-panel" aria-label="All 26 shifts">
      <div className="u-field">
        <label htmlFor={uid}>Locked message</label>
        <input id={uid} className="mono" value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} autoComplete="off" />
      </div>
      <ol className="cls-rows mono" aria-label="The message moved back by each shift from 0 to 25">
        {Array.from({ length: 26 }, (_, k) => <li key={k}><span className="num">{k}</span>{caesar(clean, -k)}</li>)}
      </ol>
      <p className="u-cap">Each row moves every letter back by the number at its start. Row 0 is the message exactly as sent.</p>
    </section>
  )
}
