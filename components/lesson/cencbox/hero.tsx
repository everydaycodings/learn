"use client"
// Hero: one protected file and three players. The loop moves from player to player; each reads only its own pssh box, and all three
// end with the same decrypted bytes. Reduced motion shows the first player, finished.
import { useEffect, useRef, useState } from "react"
import { ENCRYPTED, ENTRIES, KID, SYSTEMS, text, protectedRanges, cencSample, KEY } from "@/lib/cencbox"
import { SampleCells } from "./parts"
import "./cencbox.css"

const CLEAR_TEXT = (() => {
  const s = cencSample(ENCRYPTED[0], KEY, ENTRIES[0])
  return protectedRanges(s.length, ENTRIES[0].subsamples).map(([a, b]) => text(s.slice(a, b))).join(" / ")
})()

export function CencboxHero() {
  const root = useRef<HTMLElement>(null)
  const [motion, setMotion] = useState(false)
  const [paused, setPaused] = useState(false)
  const [onscreen, setOnscreen] = useState(true)
  const [step, setStep] = useState(0)

  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: no-preference)")
    const sync = () => { setMotion(mq.matches); setStep(0) }
    sync()
    mq.addEventListener("change", sync)
    const io = new IntersectionObserver(([e]) => setOnscreen(e.isIntersecting))
    io.observe(root.current!)
    return () => { mq.removeEventListener("change", sync); io.disconnect() }
  }, [])

  const running = motion && !paused && onscreen
  useEffect(() => {
    if (!running) return
    const t = setTimeout(() => setStep((s) => (s + 1) % SYSTEMS.length), 2600)
    return () => clearTimeout(t)
  }, [running, step])

  const mine = SYSTEMS[step]
  return (
    <figure className="cx-hero" ref={root} aria-label="One encrypted file with three pssh boxes, read by three different players">
      <div className="cx-hero-panel u-panel">
        <div className="cx-part">
          <p className="cx-h">In the file: the same for everyone</p>
          <SampleCells bytes={ENCRYPTED[0]} subsamples={ENTRIES[0].subsamples} state="locked" label="One encrypted sample: clear headers, encrypted payload" />
          <p className="u-cap">The thick-based bytes are encrypted. The rest stay readable. Key ID {KID.slice(0, 8)}… is in the tenc box.</p>
        </div>
        <div className="cx-part">
          <p className="cx-h">In the file: one pssh box per system</p>
          <ul className="cx-sys" aria-label="pssh boxes">
            {SYSTEMS.map((s) => (
              <li key={s.id} className={s.id === mine.id ? "is-mine" : undefined}>
                <b>{s.name}{s.id === mine.id ? ": reading this one" : ""}</b>
                <code>{s.systemId}</code>
              </li>
            ))}
          </ul>
          <p className="u-cap">Whichever player is running reads its own box and fetches the key from its own license server. Then it reads “{CLEAR_TEXT}”: the same bytes every time.</p>
        </div>
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">One file, three players. The encryption is shared. Only the license differs.</span>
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
