"use client"
// Avalanche effect on canvas: flip one plaintext bit, count how many of the 128 ciphertext bits change.
// Bit n is byte n>>3, column-of-byte layout: x = byte (0..15), y = bit within the byte (MSB on top).
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react"
import { EXAMPLE, encrypt, parseBlock } from "@/lib/aes"
import "./avalanche.css"

const PT = parseBlock(EXAMPLE.plaintext)!
const KEY = parseBlock(EXAMPLE.key)!
const CT_A = encrypt(PT, KEY)
const bitOf = (b: number[], n: number) => (b[n >> 3] >> (7 - (n & 7))) & 1
const GAP = 2, LABEL = 22, SEP = 14, MAX_CELL = 16

type Colors = { blue: string; ink: string; ink2: string; line: string; font: string }

export function Avalanche() {
  const uid = useId()
  const canvas = useRef<HTMLCanvasElement>(null)
  const [bit, setBit] = useState(0)
  const [size, setSize] = useState(0) // css width of the canvas
  const [theme, setTheme] = useState(0) // bumped on theme change to force a redraw
  const [reduced, setReduced] = useState(true)

  const { diff, changed } = useMemo(() => {
    const flipped = PT.slice()
    flipped[bit >> 3] ^= 0x80 >> (bit & 7)
    const b = encrypt(flipped, KEY)
    const diff = Array.from({ length: 128 }, (_, n) => bitOf(CT_A, n) !== bitOf(b, n))
    return { diff, changed: diff.filter(Boolean).length }
  }, [bit])

  const cell = size ? Math.min(MAX_CELL, (size - 15 * GAP) / 16) : 0
  const fh = 8 * cell + 7 * GAP
  const height = 3 * (LABEL + fh) + 2 * SEP
  const origin = useCallback((f: number) => f * (LABEL + fh + SEP) + LABEL, [fh]) // y of field f

  const draw = useCallback(
    (t: number) => {
      const cv = canvas.current
      if (!cv || !cell) return
      const dpr = window.devicePixelRatio || 1
      cv.width = Math.round(size * dpr); cv.height = Math.round(height * dpr)
      const ctx = cv.getContext("2d")!
      ctx.scale(dpr, dpr)
      const cs = getComputedStyle(cv)
      const c: Colors = {
        blue: cs.getPropertyValue("--blue").trim(), ink: cs.getPropertyValue("--ink").trim(),
        ink2: cs.getPropertyValue("--ink-2").trim(), line: cs.getPropertyValue("--line-strong").trim(), font: cs.fontFamily,
      }
      ctx.font = `500 12px ${c.font}`; ctx.textBaseline = "alphabetic"
      const labels = ["Plaintext (click a bit to flip it)", "Ciphertext A", `Ciphertext B (bit ${bit} flipped)`]
      labels.forEach((l, f) => { ctx.fillStyle = c.ink2; ctx.fillText(l, 0, origin(f) - 8) })
      const at = (n: number, f: number) => [(n >> 3) * (cell + GAP), origin(f) + (n & 7) * (cell + GAP)]
      for (let n = 0; n < 128; n++) {
        // field 0: plaintext, the chosen bit outlined in blue
        let [x, y] = at(n, 0)
        ctx.globalAlpha = bitOf(PT, n) ? 0.5 : 0.18; ctx.fillStyle = c.ink2
        ctx.fillRect(x, y, cell, cell)
        if (n === bit) {
          ctx.globalAlpha = 1; ctx.strokeStyle = c.blue; ctx.lineWidth = 2
          ctx.strokeRect(x - 1, y - 1, cell + 2, cell + 2)
        }
        // field 1: ciphertext A, muted
        ;[x, y] = at(n, 1)
        ctx.globalAlpha = bitOf(CT_A, n) ? 0.5 : 0.18; ctx.fillStyle = c.ink2
        ctx.fillRect(x, y, cell, cell)
        // field 2: ciphertext B, differing bits reveal left to right
        ;[x, y] = at(n, 2)
        const show = diff[n] && t >= (n >> 3) / 16
        ctx.globalAlpha = show ? 0.25 + 0.75 * Math.min(1, (t - (n >> 3) / 16) * 4) : bitOf(CT_A, n) ? 0.5 : 0.18
        ctx.fillStyle = show ? c.blue : c.ink2
        ctx.fillRect(x, y, cell, cell)
      }
      ctx.globalAlpha = 1
    },
    [bit, cell, diff, height, origin, size],
  )

  useEffect(() => {
    const el = canvas.current!.parentElement!
    const ro = new ResizeObserver(([e]) => setSize(Math.floor(e.contentRect.width)))
    ro.observe(el)
    const mo = new MutationObserver(() => setTheme((v) => v + 1))
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] })
    const mq = matchMedia("(prefers-reduced-motion: reduce)")
    const sync = () => setReduced(mq.matches)
    sync(); mq.addEventListener("change", sync)
    return () => { ro.disconnect(); mo.disconnect(); mq.removeEventListener("change", sync) }
  }, [])

  useEffect(() => {
    if (reduced) return draw(1)
    const start = performance.now()
    let raf = 0
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 700)
      draw(1 - (1 - t) ** 3) // ease-out cubic
      if (t < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [draw, reduced, theme])

  const pick = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const col = Math.floor((e.clientX - r.left) / (cell + GAP)), row = Math.floor((e.clientY - r.top - origin(0)) / (cell + GAP))
    if (col >= 0 && col < 16 && row >= 0 && row < 8) setBit(col * 8 + row)
  }
  const onKey = (e: React.KeyboardEvent) => {
    const step = { ArrowRight: 8, ArrowLeft: -8, ArrowDown: 1, ArrowUp: -1 }[e.key]
    const next = e.key === "Home" ? 0 : e.key === "End" ? 127 : step === undefined ? null : bit + step
    if (next === null) return
    e.preventDefault(); setBit(Math.max(0, Math.min(127, next)))
  }
  const summary = `Flipping plaintext bit ${bit} changes ${changed} of 128 ciphertext bits`

  return (
    <figure className="av u-panel">
      <div className="av-cv">
        <canvas
          ref={canvas}
          style={{ width: size, height }}
          tabIndex={0}
          role="slider"
          aria-label="Plaintext bit to flip"
          aria-valuemin={0} aria-valuemax={127} aria-valuenow={bit} aria-valuetext={summary}
          onPointerDown={pick}
          onKeyDown={onKey}
        />
      </div>
      <div className="av-read">
        <div className="u-stats" role="status">
          <p><b className="num">{changed}</b><span>of 128 bits changed</span></p>
        </div>
        <div className="u-field av-bit">
          <label htmlFor={`${uid}-bit`}>Flip bit</label>
          <input id={`${uid}-bit`} type="number" min={0} max={127} value={bit} onChange={(e) => setBit(Math.max(0, Math.min(127, Math.trunc(+e.target.value) || 0)))} />
        </div>
        <p className="u-cap av-hint">Click a plaintext bit, or focus the grid and use the arrow keys. About half of the bits change whichever one you flip.</p>
      </div>
    </figure>
  )
}
