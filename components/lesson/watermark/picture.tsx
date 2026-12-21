"use client"
// A grey picture drawn from its numbers, and the bar that shows a detection score against the limit.
import { useEffect, useRef } from "react"
import "./wm.css"

/** `px` are grey values. With `base`, it draws the difference px - base, times `gain`, around mid grey. With `signs`, +1 is white and -1 is black. */
export function GrayCanvas({ px, w, h, label, base, gain = 1, signs }: { px: number[]; w: number; h: number; label: string; base?: number[]; gain?: number; signs?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = ref.current!.getContext("2d")!
    const img = ctx.createImageData(w, h)
    for (let i = 0; i < w * h; i++) {
      const v = signs ? (px[i] > 0 ? 235 : 20) : base ? 128 + gain * (px[i] - base[i]) : gain === 1 ? px[i] : 128 + gain * px[i]
      const c = Math.max(0, Math.min(255, v))
      img.data.set([c, c, c, 255], i * 4)
    }
    ctx.putImageData(img, 0, 0)
  }, [px, w, h, base, gain, signs])
  return (
    <div className="wm-pic" role="img" aria-label={label} style={{ aspectRatio: `${w} / ${h}` }}>
      <canvas ref={ref} width={w} height={h} aria-hidden />
    </div>
  )
}

const SCALE = 16 // the bar runs from 0 to this score

/** A score as a bar, with the limit as a tick. The words say the same as the bar: found or not found. */
export function ScoreBar({ label, z, limit, verdict }: { label: string; z: number; limit: number; verdict?: string }) {
  const pct = (v: number) => `${Math.max(0, Math.min(100, (v / SCALE) * 100))}%`
  const found = z > limit
  return (
    <div className="wm-score" role="group" aria-label={`${label}: score ${z.toFixed(2)}, ${found ? "above" : "below"} the limit ${limit.toFixed(2)}`}>
      <span className="wm-score-name">{label}</span>
      <span className="wm-bar" aria-hidden>
        <i className={found ? "is-found" : ""} style={{ width: pct(z) }} />
        <u style={{ left: pct(limit) }} />
      </span>
      <b className="wm-score-z">{z.toFixed(2)}</b>
      <span className="wm-score-v">{verdict ?? (found ? "found" : "not found")}</span>
    </div>
  )
}
