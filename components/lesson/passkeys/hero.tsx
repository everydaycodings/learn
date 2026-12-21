"use client"
// Hero: Alice logs in to shop.example and to its lookalike, once with a password and once with a passkey.
// The default render is the finished list of four cases; the one-case loop starts after mount, only when motion is allowed.
import { useEffect, useMemo, useRef, useState } from "react"
import { CheckCircle, XCircle } from "@phosphor-icons/react"
import { FAKE_RP, RP_ID, play } from "@/lib/passkeys"
import "./passkeys.css"

function useCases() {
  return useMemo(() => {
    const sigLen = play("none").a.signature.length
    return [
      { title: `Password, typed at ${RP_ID}`, line: "sent: the password", ok: true, text: "Login works." },
      { title: `Password, typed at ${FAKE_RP}`, line: "sent: the password, to the lookalike", ok: false, text: "The lookalike now has the password and can use it at the real site." },
      { title: `Passkey, asked by ${RP_ID}`, line: `sent: a signature, a ${sigLen}-byte number`, ok: true, text: "Login works. The key never left the device." },
      { title: `Passkey, asked by ${FAKE_RP}`, line: "sent: nothing", ok: true, text: `The device has no key for ${FAKE_RP}, so there is nothing to sign and nothing to steal.` },
    ]
  }, [])
}
type Case = ReturnType<typeof useCases>[number]

function CaseView({ c, h = "h3" }: { c: Case; h?: "h3" | "p" }) {
  const T = h
  return (
    <div className="pk-hero-case">
      <T className={h === "p" ? "u-cap" : undefined}>{c.title}</T>
      <p className="pk-hero-line mono">{c.line}</p>
      <p className="pk-verdict">{c.ok ? <CheckCircle size={20} weight="fill" aria-hidden /> : <XCircle size={20} weight="fill" aria-hidden />} {c.ok ? "" : "Stolen. "}{c.text}</p>
    </div>
  )
}

export function PasskeysHero() {
  const root = useRef<HTMLElement>(null)
  const cases = useCases()
  const [at, setAt] = useState(0)
  const [motion, setMotion] = useState(false)
  const [paused, setPaused] = useState(false)
  const [onscreen, setOnscreen] = useState(true)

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
    const t = setTimeout(() => setAt((a) => (a + 1) % cases.length), 2600)
    return () => clearTimeout(t)
  }, [running, at, cases.length])

  return (
    <figure className={`pk-hero${motion ? " is-motion" : ""}`} ref={root} aria-label="Alice logs in with a password and with a passkey, at the real site and at a lookalike">
      <div className="u-panel pk-fig">
        <ul className="pk-hero-list">
          {cases.map((c) => <li key={c.title}><CaseView c={c} /></li>)}
        </ul>
        <div className="pk-hero-one">
          <CaseView c={cases[at]} h="p" />
          <div className="pk-hero-dots" aria-hidden>{cases.map((_, i) => <i key={i} className={i === at ? "is-on" : undefined} />)}</div>
        </div>
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">A password is a secret you hand over, so a lookalike site can collect it. A passkey signs a fresh challenge with a key made for one site, so the lookalike gets nothing it can use.</span>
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
