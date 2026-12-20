"use client"
// Hero: "abc" and a one-letter change hash to digests that differ in about half their bits. Loops through three changes;
// the first render is the finished picture, and the loop starts only after mount when motion is allowed.
import { useEffect, useRef, useState } from "react"
import { bitDiff, fromText, sha256, toHex } from "@/lib/sha256"
import "./sha256.css"
import "./hero.css"

const BASE = "abc"
const CHANGES = ["abd", "Abc", "abc!"]
const bits = (d: number[]) => d.flatMap((b) => Array.from({ length: 8 }, (_, i) => (b >> (7 - i)) & 1))
const A = sha256(fromText(BASE))
const PAIRS = CHANGES.map((c) => { const d = sha256(fromText(c)); return { text: c, d, n: bitDiff(A, d) } })

export function Sha256Hero() {
  const root = useRef<HTMLElement>(null)
  const [at, setAt] = useState(0)
  const [motion, setMotion] = useState(false)
  const [paused, setPaused] = useState(false)
  const [onscreen, setOnscreen] = useState(true)
  const [visible, setVisible] = useState(true)

  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: no-preference)")
    const sync = () => { setMotion(mq.matches); setAt(0) }
    sync()
    mq.addEventListener("change", sync)
    const vis = () => setVisible(!document.hidden)
    document.addEventListener("visibilitychange", vis)
    const io = new IntersectionObserver(([e]) => setOnscreen(e.isIntersecting))
    io.observe(root.current!)
    return () => { mq.removeEventListener("change", sync); document.removeEventListener("visibilitychange", vis); io.disconnect() }
  }, [])
  const running = motion && !paused && onscreen && visible
  useEffect(() => {
    if (!running) return
    const t = setTimeout(() => setAt((p) => (p + 1) % PAIRS.length), 2600)
    return () => clearTimeout(t)
  }, [running, at])

  const p = PAIRS[at], ba = bits(A), bb = bits(p.d)
  return (
    <figure className="sh-hero" ref={root} aria-label="A one-letter change makes SHA-256 give a completely different digest">
      <div className="sh-hero-panel u-panel">
        <div className="sh-hero-row">
          <span className="sh-hero-msg mono">&quot;{BASE}&quot;</span>
          <div className="sh-dg" aria-hidden>{ba.map((v, i) => <i key={i} className={v ? "one" : ""} />)}</div>
        </div>
        <div className="sh-hero-row">
          <span className="sh-hero-msg mono">&quot;{p.text}&quot;</span>
          <div className="sh-dg" aria-hidden>{bb.map((v, i) => <i key={i} className={v !== ba[i] ? "diff" : v ? "one" : ""} />)}</div>
        </div>
        <div className="u-stats" role="status"><p><b className="num">{p.n}</b><span>of 256 bits changed</span></p></div>
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">SHA-256 turns any message into 256 bits. Squares in blue are the bits that differ from the top row. The digest of &quot;abc&quot; starts <span className="mono">{toHex(A).slice(0, 8)}</span>.</span>
        {motion && (
          <button type="button" className="u-icon" onClick={() => setPaused((v) => !v)} aria-label={paused ? "Play animation" : "Pause animation"}>
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden>
              {paused ? <path d="M4 2.5 L13 8 L4 13.5 Z" fill="currentColor" /> : <path d="M4 2.5 H7 V13.5 H4 Z M9 2.5 H12 V13.5 H9 Z" fill="currentColor" />}
            </svg>
          </button>
        )}
      </figcaption>
    </figure>
  )
}
