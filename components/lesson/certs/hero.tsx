"use client"
// Hero: the chain a browser follows. The root is already on the device. Each certificate is checked against the one above it, and then the leaf's key is trusted.
// The default render is the finished state (all three checked). The one-step-at-a-time loop starts after mount, only when motion is allowed.
import { useEffect, useRef, useState } from "react"
import { CheckCircle } from "@phosphor-icons/react"
import { bank, issuing, root } from "@/lib/certs"
import { pairOf } from "./data"
import "./certs.css"

const CARDS = [
  { c: bank, lead: "bank.example", more: `key ${pairOf(bank)}`, done: "Signature checks under the CA's key above. This key is now trusted for bank.example." },
  { c: issuing, lead: "Example Issuing CA", more: `key ${pairOf(issuing)}`, done: "Signature checks under the root's key above." },
  { c: root, lead: "Example Root CA", more: `key ${pairOf(root)}`, done: "Already on your device. Nothing to check: you trust it by default." },
]
// stage 0: the root, 1: the intermediate, 2: the bank's certificate, 3: all done
const ORDER = [2, 1, 0]

export function CertsHero() {
  const root_ = useRef<HTMLElement>(null)
  const [step, setStage] = useState(3)
  const [motion, setMotion] = useState(false)
  const [paused, setPaused] = useState(false)
  const [onscreen, setOnscreen] = useState(true)

  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: no-preference)")
    const sync = () => setMotion(mq.matches)
    sync()
    mq.addEventListener("change", sync)
    const io = new IntersectionObserver(([e]) => setOnscreen(e.isIntersecting))
    io.observe(root_.current!)
    return () => { mq.removeEventListener("change", sync); io.disconnect() }
  }, [])
  const stage = motion ? step : 3 // without motion the finished state stays
  const running = motion && !paused && onscreen
  useEffect(() => {
    if (!running) return
    const t = setTimeout(() => setStage((s) => (s + 1) % 4), stage === 3 ? 2600 : 1700)
    return () => clearTimeout(t)
  }, [running, stage])

  return (
    <figure className={`ct-hero${motion ? " is-motion" : ""}`} ref={root_} aria-label="A chain of three certificates, checked from the one already on your device">
      <div className="u-panel ct-fig">
        <ol className="ct-chain">
          {CARDS.map((k, i) => {
            const isNow = motion && stage < 3 && ORDER[stage] === i
            const later = motion && stage < 3 && ORDER.indexOf(i) > stage
            return (
              <li key={k.lead} className={`${isNow ? "is-now" : ""}${later ? " is-later" : ""}`.trim() || undefined}>
                <h3>{k.lead}</h3>
                <p className="ct-mono">issued by {k.c.issuer}, {k.more}</p>
                <p className="ct-state"><CheckCircle size={18} weight="fill" aria-hidden /> {k.done}</p>
                {i < 2 && <p className="ct-link" aria-hidden>vouched for by</p>}
              </li>
            )
          })}
        </ol>
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">A certificate says &quot;this public key belongs to this name&quot; and carries a signature. Your browser follows the signatures up to a root it already holds. All keys here are toys.</span>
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
