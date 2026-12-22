"use client"
// Level 1 lab: type letters, see the window and lamp for every key press, and type the lamps back to get the message again.
import { useId, useState } from "react"
import { ALPHA, BASE, PLUGGED, MESSAGE, run, win, winText } from "@/lib/enigma"
import { Windows } from "./parts"
import "./enigma.css"

const clean = (s: string, max: number) => s.toUpperCase().replace(/[^A-Z]/g, "").slice(0, max)

export function TypeLab() {
  const uid = useId()
  const [text, setText] = useState(MESSAGE)
  const [start, setStart] = useState("AAA")
  const [plugged, setPlugged] = useState(false)
  const base = plugged ? PLUGGED : BASE
  const startOk = start.length === 3
  const s = { ...base, pos: win(startOk ? start : "AAA") }
  const r = run(text, s)
  const back = run(r.out, s).out
  const repeats = [...new Set([...text].filter((ch) => [...text].filter((x) => x === ch).length > 1))]
  const lampsOf = (ch: string) => [...text].flatMap((c, i) => (c === ch ? [r.out[i]] : []))
  return (
    <section className="en-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Type letters into the machine</p>
      <div className="en-ctl">
        <div className="u-field">
          <label htmlFor={`${uid}-t`}>Letters to type (A to Z, up to 16)</label>
          <input id={`${uid}-t`} className="mono" value={text} onChange={(e) => setText(clean(e.target.value, 16))} spellCheck={false} autoComplete="off" />
        </div>
        <div className="u-field">
          <label htmlFor={`${uid}-s`}>Starting window (3 letters)</label>
          <input id={`${uid}-s`} className="mono" value={start} onChange={(e) => setStart(clean(e.target.value, 3))} spellCheck={false} autoComplete="off" aria-describedby={`${uid}-e`} />
        </div>
        <label className="u-toggle"><input type="checkbox" checked={plugged} onChange={(e) => setPlugged(e.target.checked)} /> Use the plugboard (AM FI NV PS TU WZ)</label>
      </div>
      {!startOk && <p className="u-err" id={`${uid}-e`}>Type three letters for the starting window. Showing AAA meanwhile.</p>}
      <div className="en-scroll">
        <table className="en-tbl">
          <caption>One row per key press. The window is what the rotors show after they turned, just before the lamp lit.</caption>
          <thead><tr><th scope="col">Press</th><th scope="col">Key</th><th scope="col">Window</th><th scope="col">Lamp</th></tr></thead>
          <tbody>
            {[...text].map((ch, i) => (
              <tr key={i}><td className="num">{i + 1}</td><td className="mono">{ch}</td><td className="mono">{winText(r.windows[i])}</td><td className="mono en-lampc">{r.out[i]}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      {text && <Windows pos={r.windows.at(-1)!} order={s.order} label="Windows after the last key" />}
      <div role="status" className="en-res">
        <p className="u-verdict">{text ? `${text} comes out as ${r.out}.` : "Type some letters."}</p>
        {text && <p>Typing {r.out} from the same start gives <span className="mono">{back}</span>{back === text ? ": the message is back." : "."} {[...text].some((ch, i) => ch === r.out[i]) ? "A letter lit for itself." : "No letter lit for itself."}</p>}
        {repeats.length > 0 && <p>Repeated keys: {repeats.map((ch) => `${ch} lit ${lampsOf(ch).join(", ")}`).join("; ")}.</p>}
      </div>
      <p className="u-cap">The alphabet has {ALPHA.length} letters, so a window letter runs from A to Z and then starts again.</p>
    </section>
  )
}
