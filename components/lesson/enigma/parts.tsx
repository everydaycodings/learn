"use client"
// Shared pieces: the three window letters of the rotors, and the path of one key press through the machine.
import { useId } from "react"
import { ALPHA, NOTCH, idx, path, type Settings } from "@/lib/enigma"
import "./enigma.css"

export function Windows({ pos, order, label = "Rotor windows" }: { pos: number[]; order: string[]; label?: string }) {
  return (
    <ul className="en-win" aria-label={`${label}: ${pos.map((p) => ALPHA[p]).join("")}`}>
      {order.map((name, i) => (
        <li key={i}>
          <span className="en-rn">Rotor {name}</span>
          <b className="en-w mono">{ALPHA[pos[i]]}</b>
          <span className="en-nt">{i > 0 && pos[i] === idx(NOTCH[name]) ? "on its notch" : "\u00a0"}</span>
        </li>
      ))}
    </ul>
  )
}

const COLS = [40, 124, 208, 292, 376]
const TOP = 74
const BOT = 156
/** One key press: the letter after each stage, going in along the top row and back along the bottom row. */
export function PathFigure({ c, pos, s, caption }: { c: number; pos: number[]; s: Settings; caption?: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "")
  const st = path(c, pos, s)
  const L = (n: number) => ALPHA[st[n].letter]
  // stage index -> [column, row]
  const at: [number, number][] = [[4, 0], [4, 0], [3, 0], [2, 0], [1, 0], [0, 2], [1, 1], [2, 1], [3, 1], [4, 1]]
  const xy = (n: number) => [COLS[at[n][0]], at[n][1] === 0 ? TOP : at[n][1] === 1 ? BOT : (TOP + BOT) / 2] as const
  const words = `You press ${L(0)}. After the plugboard ${L(1)}. Through rotor ${s.order[2]} ${L(2)}, rotor ${s.order[1]} ${L(3)}, rotor ${s.order[0]} ${L(4)}. The reflector gives ${L(5)}. Back through ${s.order[0]} ${L(6)}, ${s.order[1]} ${L(7)}, ${s.order[2]} ${L(8)}. The plugboard gives ${L(9)}, and lamp ${L(9)} lights.`
  const box = (n: number, x: number, y: number, key: string, strong = false) => (
    <g key={key} className={strong ? "en-bx is-end" : "en-bx"}>
      <rect x={x - 22} y={y - 17} width={44} height={34} rx={6} />
      <text x={x} y={y + 5} textAnchor="middle" className="mono">{L(n)}</text>
    </g>
  )
  const arrow = (x1: number, y1: number, x2: number, y2: number, k: string) => <path key={k} d={`M${x1} ${y1} L${x2} ${y2}`} markerEnd={`url(#${uid})`} className="en-ar" />
  return (
    <figure className="en-fig">
      <svg viewBox="0 0 416 236" className="en-svg" role="img" aria-label={words}>
        <defs><marker id={uid} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 L8 4 L0 8 Z" className="en-head" /></marker></defs>
        {[1, 2, 3].map((col) => (
          <g key={col}>
            <rect x={COLS[col] - 34} y={30} width={68} height={158} rx={10} className="en-frame" />
            <text x={COLS[col]} y={22} textAnchor="middle" className="en-lab">{`Rotor ${s.order[col - 1]}`}</text>
            <text x={COLS[col]} y={206} textAnchor="middle" className="en-lab">{`window ${ALPHA[pos[col - 1]]}`}</text>
          </g>
        ))}
        <rect x={COLS[0] - 28} y={30} width={56} height={158} rx={10} className="en-frame en-refl" />
        <text x={COLS[0]} y={22} textAnchor="middle" className="en-lab">Reflector</text>
        <text x={COLS[4]} y={22} textAnchor="middle" className="en-lab">Plugboard</text>
        <text x={COLS[4]} y={206} textAnchor="middle" className="en-lab">Lamp</text>
        {arrow(COLS[4] - 24, TOP, COLS[3] + 25, TOP, "a1")}
        {arrow(COLS[3] - 24, TOP, COLS[2] + 25, TOP, "a2")}
        {arrow(COLS[2] - 24, TOP, COLS[1] + 25, TOP, "a3")}
        {arrow(COLS[1] - 24, TOP + 4, COLS[0] + 16, (TOP + BOT) / 2 - 14, "a4")}
        {arrow(COLS[0] + 16, (TOP + BOT) / 2 + 14, COLS[1] - 24, BOT - 4, "a5")}
        {arrow(COLS[1] + 24, BOT, COLS[2] - 25, BOT, "a6")}
        {arrow(COLS[2] + 24, BOT, COLS[3] - 25, BOT, "a7")}
        {arrow(COLS[3] + 24, BOT, COLS[4] - 25, BOT, "a8")}
        {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => { const [x, y] = xy(n); return box(n, x, y, `s${n}`) })}
        {(() => { const [x, y] = xy(9); return box(9, x, y, "s9", true) })()}
      </svg>
      <figcaption className="u-cap">{caption ?? words}</figcaption>
    </figure>
  )
}
