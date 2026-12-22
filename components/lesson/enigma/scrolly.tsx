"use client"
// Level 2 scroll figure: a turned rotor, the path of one key press, the stepping of the windows, and the plugboard.
import type { ReactNode } from "react"
import { ALPHA, BASE, MESSAGE, PLUGGED, ROTORS, forward, idx, step, win, winText } from "@/lib/enigma"
import { Scrolly } from "../scrolly"
import { PathFigure, Windows } from "./parts"
import "./enigma.css"

const W = ROTORS.I

function RotorFigure() {
  // rotor I: letter A in at rest, and the same letter in when the rotor has turned one place
  const rows = [0, 1, 2].map((turn) => ({ turn, out: forward(0, W, turn), wire: W[turn % 26] }))
  return (
    <figure className="en-fig">
      <table className="en-tbl">
        <caption>Rotor I, wiring {W}. The same key A, with the rotor turned 0, 1 and 2 places.</caption>
        <thead><tr><th scope="col">Turn</th><th scope="col">A meets wire</th><th scope="col">Leaves as</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.turn}><td className="num">{r.turn}</td><td className="mono">{ALPHA[r.turn]} → {r.wire}</td><td className="mono en-lampc">{ALPHA[r.out]}</td></tr>)}</tbody>
      </table>
      <p className="u-cap">Turning the rotor shifts which wire a letter meets, and shifts the answer back. One rotor gives 26 different substitutions, one for each turn.</p>
    </figure>
  )
}

function StepFigure() {
  let p = win("ADU")
  const seq = [p]
  for (let i = 0; i < 4; i++) { p = step(p, BASE.order); seq.push(p) }
  return (
    <figure className="en-fig">
      <div className="en-seq">
        {seq.map((q, i) => (
          <div key={i} className="en-seq-i">
            <span className="u-cap">Press {i}</span>
            <Windows pos={q} order={BASE.order} label={`After press ${i}`} />
          </div>
        ))}
      </div>
      <p className="u-cap">{seq.map(winText).join(", ")}. At ADV the right rotor is on its notch V, so the middle rotor steps (AEW). Now the middle rotor is on its own notch E, so the next press steps it again and moves the left rotor too (BFX).</p>
    </figure>
  )
}

function PlugFigure() {
  return (
    <figure className="en-fig">
      <PathFigure c={idx("T")} pos={win("AAB")} s={PLUGGED} caption="Key T with the plugboard AM FI NV PS TU WZ. The cable T-U swaps T to U on the way in. The rotors send the signal out as Z, and the cable W-Z swaps it to W, so lamp W lights. Pressing W in the same window lights T." />
    </figure>
  )
}

function Figure({ show }: { show: string; cycle: boolean }) {
  if (show === "rotor") return <RotorFigure />
  if (show === "path") return <PathFigure c={idx("H")} pos={win("AAB")} s={BASE} caption={`The first key of ${MESSAGE}, H, with the rotors at AAB. The letter goes in along the top and comes back along the bottom: H lights I.`} />
  if (show === "step") return <StepFigure />
  return <PlugFigure />
}

export function EnigmaScrolly({ children }: { children: ReactNode }) { return <Scrolly Figure={Figure}>{children}</Scrolly> }
