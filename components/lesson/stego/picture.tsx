"use client"
// A picture drawn from its numbers. Colour view, or the lowest bit of every value only (0 shows black, 1 shows white).
import { useEffect, useRef, type KeyboardEvent } from "react"
import "./st.css"

export type View = "colour" | "plane"

export function PixelCanvas({ px, w, h, view = "colour", label, marks, markTone, ring, onPick }: {
  px: number[]; w: number; h: number; view?: View; label: string
  marks?: number[] // pixel numbers drawn with a tinted box
  markTone?: "data" | "key"
  ring?: number // one pixel drawn with a heavy outline
  onPick?: (pixel: number) => void
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = ref.current!.getContext("2d")!
    const img = ctx.createImageData(w, h)
    for (let i = 0; i < w * h; i++) {
      for (let c = 0; c < 3; c++) img.data[i * 4 + c] = view === "plane" ? (px[i * 3 + c] & 1) * 255 : px[i * 3 + c]
      img.data[i * 4 + 3] = 255
    }
    ctx.putImageData(img, 0, 0)
  }, [px, w, h, view])
  const box = (p: number) => ({ left: `${((p % w) / w) * 100}%`, top: `${(Math.floor(p / w) / h) * 100}%`, width: `${100 / w}%`, height: `${100 / h}%` })
  const pick = (e: { clientX: number; clientY: number; currentTarget: HTMLElement }) => {
    const r = e.currentTarget.getBoundingClientRect()
    const x = Math.min(w - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * w)))
    const y = Math.min(h - 1, Math.max(0, Math.floor(((e.clientY - r.top) / r.height) * h)))
    onPick?.(y * w + x)
  }
  const key = (e: KeyboardEvent) => {
    if (!onPick || ring === undefined) return
    const d = ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -w, ArrowDown: w } as Record<string, number>)[e.key]
    if (!d) return
    e.preventDefault()
    onPick(Math.min(w * h - 1, Math.max(0, ring + d)))
  }
  return (
    <div className={`st-pic${markTone === "key" ? " is-key" : ""}${onPick ? " is-pick" : ""}`} role="img" aria-label={label} tabIndex={onPick ? 0 : undefined} onClick={onPick ? pick : undefined} onKeyDown={key}>
      <canvas ref={ref} width={w} height={h} aria-hidden />
      {marks?.map((p) => <i key={p} style={box(p)} aria-hidden />)}
      {ring !== undefined && <b style={box(ring)} aria-hidden />}
    </div>
  )
}

const bin = (v: number) => v.toString(2).padStart(8, "0")
/** Colour values as chips: the number, and its eight bits with the lowest stressed. `hit` marks the ones that carry a message bit. */
export function Chips({ values, start = 0, count, hit, tone = "data", label }: { values: number[]; start?: number; count: number; hit?: (i: number) => boolean; tone?: "data" | "lock"; label: string }) {
  const shown = values.slice(start, start + count)
  return (
    <ul className="st-chips" aria-label={label}>
      {shown.map((v, k) => (
        <li key={k} className={`st-chip${tone === "lock" ? " is-lock" : ""}${hit?.(start + k) ? " is-hit" : ""}`}>
          <span>{v}</span>
          <code aria-label={`binary ${bin(v)}`}>{bin(v).slice(0, 7)}<em>{bin(v)[7]}</em></code>
        </li>
      ))}
    </ul>
  )
}
