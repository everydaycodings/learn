"use client"
// A picture drawn from its numbers: in colour, or as a plane of 0 and 1 (0 black, 1 white). `marks` are pixels drawn with a ring.
import { useEffect, useRef } from "react"
import "./dt.css"

export function Canvas({ w, h, label, px, bits, marks, tone }: { w: number; h: number; label: string; px?: number[]; bits?: number[]; marks?: number[]; tone?: "key" }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = ref.current!.getContext("2d")!
    const img = ctx.createImageData(w, h)
    for (let i = 0; i < w * h; i++) {
      for (let c = 0; c < 3; c++) img.data[i * 4 + c] = bits ? bits[i] * 255 : px![i * 3 + c]
      img.data[i * 4 + 3] = 255
    }
    ctx.putImageData(img, 0, 0)
  }, [px, bits, w, h])
  const box = (p: number) => ({ left: `${(((p % w) / w) * 100).toFixed(3)}%`, top: `${((Math.floor(p / w) / h) * 100).toFixed(3)}%`, width: `${(100 / w).toFixed(3)}%`, height: `${(100 / h).toFixed(3)}%` })
  return (
    <div className={`dt-pic${tone === "key" ? " is-key" : ""}`} role="img" aria-label={label}>
      <canvas ref={ref} width={w} height={h} aria-hidden />
      {marks?.map((p) => <i key={p} style={box(p)} aria-hidden />)}
    </div>
  )
}

/** The lowest bit of one colour of every pixel. */
export const lowBits = (px: number[], channel: number) => Array.from({ length: px.length / 3 }, (_, i) => px[i * 3 + channel] & 1)
