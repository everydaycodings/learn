"use client"
// Hero: the same 407-byte payload under 'cenc' (every block gets AES work) and 'cbcs' 1:9 (one block in ten). A marker walks the blocks and each bar
// counts its AES block operations. Reduced motion shows the finished state with the totals.
import { useEffect, useRef, useState } from "react"
import { LONG, VIDEO_PATTERN, blockMap } from "@/lib/cbcs"
import { BlockBar } from "./parts"
import "./cbcs.css"

const SIZE = LONG.body.length
const WHOLE = Math.floor(SIZE / 16)
const CBCS = blockMap(SIZE, VIDEO_PATTERN)
const CTR_TOTAL = Math.ceil(SIZE / 16) // counter mode makes keystream for every started block, the partial one too
const CBCS_TOTAL = CBCS.filter(Boolean).length

export function CbcsHero() {
  const root = useRef<HTMLElement>(null)
  const [motion, setMotion] = useState(false)
  const [paused, setPaused] = useState(false)
  const [onscreen, setOnscreen] = useState(true)
  const [pos, setPos] = useState(WHOLE) // index of the block the marker is on; WHOLE (the partial block) is the last

  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: no-preference)")
    const sync = () => { setMotion(mq.matches); setPos(WHOLE) }
    sync()
    mq.addEventListener("change", sync)
    const io = new IntersectionObserver(([e]) => setOnscreen(e.isIntersecting))
    io.observe(root.current!)
    return () => { mq.removeEventListener("change", sync); io.disconnect() }
  }, [])

  const running = motion && !paused && onscreen
  useEffect(() => {
    if (!running) return
    const t = setTimeout(() => setPos((p) => (p >= WHOLE + 4 ? 0 : p + 1)), p0(pos))
    return () => clearTimeout(t)
  }, [running, pos])

  const seen = Math.min(pos, WHOLE) + 1 // blocks the marker has reached, counting the one it is on
  const ctr = motion ? Math.min(seen, CTR_TOTAL) : CTR_TOTAL
  const cb = motion ? CBCS.slice(0, seen).filter(Boolean).length : CBCS_TOTAL
  const now = motion && pos <= WHOLE ? pos : -1
  return (
    <figure className="cs-hero" ref={root} aria-label={`The same ${SIZE} bytes under cenc and under cbcs 1:9: ${CTR_TOTAL} AES block operations against ${CBCS_TOTAL}`}>
      <div className="cs-hero-panel u-panel">
        <div className="cs-part">
          <p className="cs-h">cenc: counter mode on every protected byte <span className="cs-count">{ctr} of {CTR_TOTAL} blocks of AES</span></p>
          <BlockBar size={SIZE} pattern={{ crypt: 0, skip: 0 }} state="locked" label={`cenc: all ${WHOLE} whole blocks and the partial one are encrypted`} now={now} numbers={false} partialLocked />
        </div>
        <div className="cs-part">
          <p className="cs-h">cbcs 1:9: one block in ten <span className="cs-count">{cb} of {CBCS_TOTAL} blocks of AES</span></p>
          <BlockBar size={SIZE} pattern={VIDEO_PATTERN} state="locked" label={`cbcs 1:9: blocks 0, 10 and 20 are encrypted, the rest is clear`} now={now} numbers={false} />
        </div>
        <ul className="cs-legend">
          <li><span className="cs-sw is-locked" aria-hidden /> encrypted</li>
          <li><span className="cs-sw is-clear" aria-hidden /> clear</li>
          <li><span className="cs-sw is-part" aria-hidden /> partial block at the end (7 bytes)</li>
        </ul>
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">One NAL unit of Lighthouse, {SIZE} bytes. In cenc the 7 bytes of the last partial block are encrypted too, because counter mode needs no whole blocks.</span>
        {motion && (
          <button type="button" className="u-icon" onClick={() => setPaused((p) => !p)} aria-label={paused ? "Play animation" : "Pause animation"}>
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden>
              {paused ? <path d="M4 2.5 L13 8 L4 13.5 Z" fill="currentColor" /> : <path d="M4 2.5 H7 V13.5 H4 Z M9 2.5 H12 V13.5 H9 Z" fill="currentColor" />}
            </svg>
          </button>
        )}
      </figcaption>
    </figure>
  )
}
// a little pause at the end of each sweep
function p0(pos: number): number { return pos >= WHOLE ? 700 : 160 }
