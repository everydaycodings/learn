"use client"
// Hero: the same film asked for by three devices; the license holds different keys for each. Reduced motion shows all three, finished.
import { useEffect, useState } from "react"
import { HDCP_NAME, TRACKS, tracksFor } from "./policy"
import { useCycle } from "../scrolly"
import "./seclevel.css"

const SHOW: { name: string; level: "L1" | "L3"; cable: number }[] = [
  { name: "Alice's phone", level: "L1", cable: 2 },
  { name: "Bob's TV", level: "L1", cable: 1 },
  { name: "Old laptop", level: "L3", cable: 3 },
]

export function SeclevelHero() {
  const [motion, setMotion] = useState(false)
  const [paused, setPaused] = useState(false)
  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: no-preference)")
    const sync = () => setMotion(mq.matches)
    sync()
    mq.addEventListener("change", sync)
    return () => mq.removeEventListener("change", sync)
  }, [])
  const at = useCycle(SHOW.length, 2400, motion && !paused)
  return (
    <figure className="sl-hero" aria-label="Three devices ask for Lighthouse; the license holds more keys for the ones with trusted hardware and a protected cable">
      <div className="sl-hero-grid">
        {SHOW.map((d, i) => {
          const got = tracksFor(d.level, d.cable)
          const lit = !motion || paused || at === i
          return (
            <section key={d.name} className={`sl-world sl-fade${d.level === "L1" ? " sl-world--secure" : ""}`} style={{ opacity: lit ? 1 : 0.55 }} aria-label={d.name}>
              <h4>{d.name}: {d.level}, HDCP {HDCP_NAME[d.cable]}</h4>
              <ul className="sl-stack">
                {TRACKS.map((t) => (
                  <li key={t} className={`sl-chip ${got.includes(t) ? "sl-chip--key" : "sl-chip--off"}`}>
                    <b>{t}: {got.includes(t) ? "key in license" : "no key"}</b>
                  </li>
                ))}
              </ul>
            </section>
          )
        })}
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">The level comes from the device&apos;s signed certificate, and the cable from what its secure code reports. The page can claim neither.</span>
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
