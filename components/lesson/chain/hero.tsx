"use client"
// Hero: four blocks. The loop edits block 2, shows which link then fails, then restores. Reduced motion shows the edited state.
import { useEffect, useRef, useState } from "react"
import { CHAIN, EDITED_TXS, tamper } from "@/lib/chain"
import { ChainStrip } from "./blocks"
import "./chain.css"

const INTACT = tamper(1, CHAIN.blocks[1].txs, "none").rows
const EDITED = tamper(1, EDITED_TXS, "none").rows

export function ChainHero() {
  const root = useRef<HTMLElement>(null)
  const [motion, setMotion] = useState(false)
  const [paused, setPaused] = useState(false)
  const [onscreen, setOnscreen] = useState(true)
  const [edited, setEdited] = useState(true) // finished state first: reduced motion keeps it

  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: no-preference)")
    const sync = () => { setMotion(mq.matches); setEdited(true) }
    sync()
    mq.addEventListener("change", sync)
    const io = new IntersectionObserver(([e]) => setOnscreen(e.isIntersecting))
    io.observe(root.current!)
    return () => { mq.removeEventListener("change", sync); io.disconnect() }
  }, [])

  const running = motion && !paused && onscreen
  useEffect(() => {
    if (!running) return
    const t = setTimeout(() => setEdited((e) => !e), 2800)
    return () => clearTimeout(t)
  }, [running, edited])

  return (
    <figure className="chain-hero" ref={root} aria-label="Four blocks, each pointing at the hash of the one before">
      <div className="chain-hero-panel u-panel">
        <ChainStrip rows={edited ? EDITED : INTACT} edited={edited ? 1 : -1} label={edited ? "Four blocks after block 2 was edited" : "Four blocks, untouched"} />
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">
          {edited
            ? "Block 2 was edited. Its hash changed, so block 3, which still holds the old hash, no longer matches. Hashes are shown as their first 6 of 64 characters."
            : "Each block holds the hash of the block before it. Every link matches. Hashes are shown as their first 6 of 64 characters."}
        </span>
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
