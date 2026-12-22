"use client"
// Hero: the one round trip. The default render is the finished state (lock closed, all four messages). The loop runs only after mount, only when motion is allowed.
import { useEffect, useRef, useState } from "react"
import { LockKeyOpen, LockKey } from "@phosphor-icons/react"
import { CERTIFICATE, CLIENT_HELLO, SERVER_HELLO } from "@/lib/tls13"
import "./tls.css"

const FLOW = [
  { from: "Browser", to: "Server", name: "ClientHello", note: `Hello, and here is my half of a shared secret (${CLIENT_HELLO.length} bytes).` },
  { from: "Server", to: "Browser", name: "ServerHello", note: `Here is my half (${SERVER_HELLO.length} bytes). Both sides can now work out the same keys.` },
  { from: "Server", to: "Browser", name: "Locked: certificate, proof, Finished", note: `Everything from here is locked, even the ${CERTIFICATE.length}-byte certificate.` },
  { from: "Browser", to: "Server", name: "Finished, then the request", note: "My check passes. Here is my first locked request." },
]

export function TlsHero() {
  const ref = useRef<HTMLElement>(null)
  const [step, setStep] = useState(4)
  const [motion, setMotion] = useState(false)
  const [paused, setPaused] = useState(false)
  const [onscreen, setOnscreen] = useState(true)
  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: no-preference)")
    const sync = () => setMotion(mq.matches)
    sync()
    mq.addEventListener("change", sync)
    const io = new IntersectionObserver(([e]) => setOnscreen(e.isIntersecting))
    io.observe(ref.current!)
    return () => { mq.removeEventListener("change", sync); io.disconnect() }
  }, [])
  const stage = motion ? step : 4 // without motion the finished state stays
  const running = motion && !paused && onscreen
  useEffect(() => {
    if (!running) return
    const t = setTimeout(() => setStep((s) => (s + 1) % 5), stage === 4 ? 2600 : 1500)
    return () => clearTimeout(t)
  }, [running, stage])
  const locked = stage >= 2
  return (
    <figure className={`tls-hero${motion ? " is-motion" : ""}`} ref={ref} aria-label="One round trip: hello, hello, locked certificate and proof, finished">
      <div className="u-panel tls-fig">
        <p className="tls-lockrow">
          {locked ? <LockKey width={28} height={28} weight="fill" aria-hidden /> : <LockKeyOpen width={28} height={28} weight="regular" aria-hidden />}
          <span>{locked ? "Locked: nobody on the way can read or change what follows" : "Open: these messages are not secret yet"}</span>
        </p>
        <ol className="tls-flow">
          {FLOW.map((m, i) => {
            const isNow = motion && stage < 4 && stage === i
            const later = motion && stage < 4 && i > stage
            return (
              <li key={m.name} className={`${isNow ? "is-now" : ""}${later ? " is-later" : ""}${i >= 2 ? " is-locked" : ""}`.trim() || undefined}>
                <span className="tls-dir">{m.from} to {m.to}</span>
                <b>{m.name}</b>
                <span className="tls-note">{m.note}</span>
              </li>
            )
          })}
        </ol>
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">One trip there and back, and the lock is closed. The sizes are from the example in RFC 8448, a published trace of a real handshake.</span>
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
