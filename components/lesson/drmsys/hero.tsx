"use client"
// Hero: one set of encrypted segments, three labels. A highlight walks over Widevine, PlayReady and FairPlay and says what each one reads.
// Reduced motion shows the finished state: all three highlighted.
import { useEffect, useRef, useState } from "react"
import { FAIRPLAY_ID, PLAYREADY_ID, WIDEVINE_ID, lighthouseInit } from "@/lib/drmsys"
import "./drmsys.css"

const INIT = lighthouseInit()
const SYSTEMS = [
  { name: "Widevine", id: WIDEVINE_ID, label: `a pssh box of ${INIT.widevine.length} bytes`, reads: "Widevine reads its pssh box: the key ID and the scheme, in a protobuf." },
  { name: "PlayReady", id: PLAYREADY_ID, label: `a pssh box of ${INIT.playready.length} bytes`, reads: "PlayReady reads its pssh box: a PlayReady Object holding an XML header, with the key ID in its own byte order." },
  { name: "FairPlay", id: FAIRPLAY_ID, label: "a skd:// address in the playlist", reads: "FairPlay reads no pssh box: the playlist's key line carries a skd:// address." },
]

export function DrmsysHero() {
  const root = useRef<HTMLElement>(null)
  const [motion, setMotion] = useState(false)
  const [paused, setPaused] = useState(false)
  const [onscreen, setOnscreen] = useState(true)
  const [i, setI] = useState(0)

  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: no-preference)")
    const sync = () => setMotion(mq.matches)
    sync()
    mq.addEventListener("change", sync)
    const io = new IntersectionObserver(([e]) => setOnscreen(e.isIntersecting))
    io.observe(root.current!)
    return () => { mq.removeEventListener("change", sync); io.disconnect() }
  }, [])

  const running = motion && !paused && onscreen
  useEffect(() => {
    if (!running) return
    const t = setTimeout(() => setI((x) => (x + 1) % 3), 2600)
    return () => clearTimeout(t)
  }, [running, i])

  const on = (k: number) => !motion || k === i
  return (
    <figure className="ds-hero" ref={root} aria-label="One set of encrypted segments for Lighthouse, with a separate label for Widevine, PlayReady and FairPlay">
      <div className="ds-hero-panel u-panel">
        <ul className="ds-sys">
          {SYSTEMS.map((s, k) => (
            <li key={s.name} className={on(k) ? "is-on" : undefined}>
              <b>{s.name}</b>
              <span>reads {s.label}</span>
              <code>{s.id.slice(0, 8)}…</code>
            </li>
          ))}
        </ul>
        <ul className="ds-seg" aria-label="The same 8 encrypted segments for all three systems">
          {Array.from({ length: 8 }, (_, k) => <li key={k}>{k + 1}</li>)}
        </ul>
        <p className="ds-hero-line" role="status">{motion ? SYSTEMS[i].reads : "Three labels, one set of 8 encrypted segments. Each system reads only its own label, then asks its own license server."}</p>
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">Lighthouse, encrypted once. The segments are the same for every device. Only the small label next to them differs.</span>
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
