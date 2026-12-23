"use client"
// The license loop as a diagram: the encrypted file, the player, the license server, the CDM and the screen.
// Two layouts (wide and tall) are drawn from the same data; CSS shows one. Red = locked data, amber = key, blue = clear data,
// and every state also has a text label or an outline style, so colour is never the only signal.
import type { Stage } from "@/lib/drmintro"
import "./drmintro.css"

type Box = { id: string; x: number; y: number; w: number; h: number; title: string; sub: string; tone: "locked" | "plain" | "key" | "data"; stage?: Stage }
type Arrow = { stage: Stage; d: string; head: string; label: string; lx: number; ly: number; anchor?: "start" | "middle" }
type Layout = { w: number; h: number; phone: { x: number; y: number; w: number; h: number; lx: number; ly: number }; boxes: Box[]; arrows: Arrow[] }

const WIDE: Layout = {
  w: 720, h: 300,
  phone: { x: 4, y: 4, w: 468, h: 292, lx: 16, ly: 24 },
  boxes: [
    { id: "file", x: 16, y: 40, w: 180, h: 64, title: "Encrypted film", sub: "from cdn.example.com", tone: "locked" },
    { id: "player", x: 262, y: 40, w: 176, h: 64, title: "Player", sub: "in the app or browser", tone: "plain" },
    { id: "server", x: 520, y: 40, w: 184, h: 64, title: "License server", sub: "3 check who asks", tone: "plain", stage: "check" },
    { id: "cdm", x: 262, y: 196, w: 176, h: 64, title: "CDM", sub: "5 unwrap, keep the key", tone: "key", stage: "unwrap" },
    { id: "screen", x: 16, y: 196, w: 180, h: 64, title: "Screen", sub: "clear frames", tone: "data", stage: "show" },
  ],
  arrows: [
    { stage: "find", d: "M196 72 H254", head: "M262 72 l-8 -4 v8 z", label: "1 key ID", lx: 229, ly: 62, anchor: "middle" },
    { stage: "ask", d: "M438 72 H512", head: "M520 72 l-8 -4 v8 z", label: "2 ask", lx: 479, ly: 62, anchor: "middle" },
    { stage: "wrap", d: "M612 104 V228 H446", head: "M438 228 l8 -4 v8 z", label: "4 license", lx: 622, ly: 170, anchor: "start" },
    { stage: "decrypt", d: "M350 104 V188", head: "M350 196 l-4 -8 h8 z", label: "6 decrypt", lx: 360, ly: 150, anchor: "start" },
    { stage: "show", d: "M262 228 H204", head: "M196 228 l8 -4 v8 z", label: "7 show", lx: 229, ly: 218, anchor: "middle" },
  ],
}
const TALL: Layout = {
  w: 360, h: 500,
  phone: { x: 4, y: 4, w: 236, h: 492, lx: 14, ly: 24 },
  boxes: [
    { id: "file", x: 16, y: 40, w: 208, h: 60, title: "Encrypted film", sub: "from cdn.example.com", tone: "locked" },
    { id: "player", x: 16, y: 136, w: 208, h: 60, title: "Player", sub: "in the app or browser", tone: "plain" },
    { id: "server", x: 252, y: 232, w: 100, h: 84, title: "License server", sub: "3 check", tone: "plain", stage: "check" },
    { id: "cdm", x: 16, y: 292, w: 208, h: 60, title: "CDM", sub: "5 unwrap, keep the key", tone: "key", stage: "unwrap" },
    { id: "screen", x: 16, y: 412, w: 208, h: 60, title: "Screen", sub: "clear frames", tone: "data", stage: "show" },
  ],
  arrows: [
    { stage: "find", d: "M120 100 V128", head: "M120 136 l-4 -8 h8 z", label: "1 key ID", lx: 130, ly: 122, anchor: "start" },
    { stage: "ask", d: "M224 166 H302 V224", head: "M302 232 l-4 -8 h8 z", label: "2 ask", lx: 236, ly: 156, anchor: "start" },
    { stage: "wrap", d: "M302 316 V338 H232", head: "M224 338 l8 -4 v8 z", label: "4 license", lx: 254, ly: 358, anchor: "start" },
    { stage: "decrypt", d: "M64 196 V284", head: "M64 292 l-4 -8 h8 z", label: "6 decrypt", lx: 74, ly: 250, anchor: "start" },
    { stage: "show", d: "M120 352 V404", head: "M120 412 l-4 -8 h8 z", label: "7 show", lx: 130, ly: 386, anchor: "start" },
  ],
}

export type LoopState = { done: Stage[]; current: Stage | null; failed: Stage | null }

function state(stage: Stage | undefined, s: LoopState) {
  if (!stage) return ""
  if (s.failed === stage) return "is-fail"
  if (s.current === stage) return "is-on"
  if (s.done.includes(stage)) return "is-done"
  return ""
}
// the player and the file take part in the stage before them, so they follow the arrows
const boxState = (b: Box, s: LoopState) => {
  if (b.stage) return state(b.stage, s)
  if (b.id === "file") return s.done.includes("find") || s.current === "find" ? "is-done" : ""
  if (b.id === "player") return s.done.includes("find") || s.current === "find" ? "is-done" : ""
  return ""
}

function Drawing({ lay, s, cls }: { lay: Layout; s: LoopState; cls: string }) {
  const ph = lay.phone
  return (
    <svg className={`di-svg ${cls}`} viewBox={`0 0 ${lay.w} ${lay.h}`} aria-hidden focusable="false">
      <rect className="di-phone" x={ph.x} y={ph.y} width={ph.w} height={ph.h} rx={12} />
      <text className="di-phonelabel" x={ph.lx} y={ph.ly}>Alice&apos;s phone</text>
      {lay.arrows.map((a) => {
        const st = state(a.stage, s)
        return (
          <g key={a.stage} className={`di-arrow ${st}`}>
            <path className="di-line" d={a.d} />
            <path className="di-head" d={a.head} />
            <text className="di-alabel" x={a.lx} y={a.ly} textAnchor={a.anchor ?? "start"}>{st === "is-fail" ? "x refused" : a.label}</text>
          </g>
        )
      })}
      {lay.boxes.map((b) => {
        const st = boxState(b, s)
        const sub = st === "is-fail" ? "x refused" : b.sub
        return (
          <g key={b.id} className={`di-box di-box--${b.tone} ${st}`}>
            <rect x={b.x} y={b.y} width={b.w} height={b.h} rx={8} />
            <text className="di-title" x={b.x + 12} y={b.y + 26}>{b.title}</text>
            <text className="di-sub" x={b.x + 12} y={b.y + 47}>{sub}</text>
          </g>
        )
      })}
    </svg>
  )
}

export function LoopFigure({ state: s, label }: { state: LoopState; label: string }) {
  return (
    <div className="di-loop" role="img" aria-label={label}>
      <Drawing lay={WIDE} s={s} cls="di-wide" />
      <Drawing lay={TALL} s={s} cls="di-tall" />
    </div>
  )
}

export const ORDER: Stage[] = ["find", "ask", "check", "wrap", "unwrap", "decrypt", "show"]
/** The state after `n` stages of a run have happened; `failedAt` marks a refused stage. */
export function loopState(upTo: Stage | null, failed: Stage | null = null): LoopState {
  const i = upTo ? ORDER.indexOf(upTo) : -1
  const f = failed ? ORDER.indexOf(failed) : -1
  const last = f >= 0 ? f : i
  return { done: ORDER.slice(0, Math.max(0, last)), current: last >= 0 && f < 0 ? ORDER[last] : null, failed }
}
