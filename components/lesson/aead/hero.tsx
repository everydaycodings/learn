"use client"
// Hero: one payment message, locked with AES. A listener changes one byte on the way. A receiver that only decrypts
// reads the changed amount. A receiver that also checks a seal rejects it. The default render is the finished picture;
// the loop starts after mount, only when motion is allowed.
import { useEffect, useRef, useState } from "react"
import { WarningCircle, XCircle } from "@phosphor-icons/react"
import { MESSAGE_TEXT, flipTo, open, seal, text } from "@/lib/aead"
import { Msg, Run } from "./bytes"
import "./ae.css"

const SENT = seal("none")
const EDITED_CT = flipTo(SENT.ct, 4, "100", "900")
const ALTERED = text(open("none", { ...SENT, ct: EDITED_CT }).plaintext!)
const DWELL = [1400, 1500, 1500, 3200] // phase 0..3, then the loop restarts

export function AeadHero() {
  const root = useRef<HTMLElement>(null)
  const [phase, setPhase] = useState(3) // 3 = everything visible
  const [motion, setMotion] = useState(false)
  const [paused, setPaused] = useState(false)
  const [onscreen, setOnscreen] = useState(true)

  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: no-preference)")
    const sync = () => { setMotion(mq.matches); setPhase(mq.matches ? 0 : 3) }
    sync()
    mq.addEventListener("change", sync)
    const io = new IntersectionObserver(([e]) => setOnscreen(e.isIntersecting))
    io.observe(root.current!)
    return () => { mq.removeEventListener("change", sync); io.disconnect() }
  }, [])

  const running = motion && !paused && onscreen
  useEffect(() => {
    if (!running) return
    const t = setTimeout(() => setPhase((p) => (p + 1) % 4), DWELL[phase])
    return () => clearTimeout(t)
  }, [running, phase])

  // Phase 0: locked message. 1: a byte is changed on the way. 2: both receivers act on the changed one. 3: hold.
  const on = (n: number) => (!motion || phase >= n ? "true" : "false")
  const edited = !motion || phase >= 1

  return (
    <figure className="ae-hero" ref={root} aria-label="A locked payment message with one byte changed on the way, read by two receivers">
      <div className="ae-hero-panel u-panel">
        <div className="ae-card">
          <h3>On the wire</h3>
          <p className="ae-line"><b>Sent</b> <Run bytes={SENT.ct} tone="lock" label="Ciphertext sent" limit={16} /></p>
          <p className="ae-line" data-on={on(1)}><b>Received</b> <Run bytes={edited ? EDITED_CT : SENT.ct} tone="lock" label="Ciphertext received" limit={16} mark={(i) => edited && i === 4} /></p>
          <p className="ae-note" data-on={on(1)}>One byte, the fifth, was changed by someone with no key.</p>
        </div>
        <div className="ae-cols">
          <div className="ae-card" data-on={on(2)}>
            <h3>Receiver 1: decrypts only</h3>
            <Msg text={ALTERED} base={MESSAGE_TEXT} />
            <p className="ae-verdict"><WarningCircle size={20} weight="fill" aria-hidden /> Accepts it. The payment now reads 900.</p>
          </div>
          <div className="ae-card" data-on={on(2)}>
            <h3>Receiver 2: checks a seal first</h3>
            <p className="ae-msg">(nothing released)</p>
            <p className="ae-verdict is-ok"><XCircle size={20} weight="fill" aria-hidden /> Rejects it. The seal does not fit.</p>
          </div>
        </div>
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">Locking a message hides it. It does not stop someone changing it. Receiver 2 also checks a short seal that only the key holders can make.</span>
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

