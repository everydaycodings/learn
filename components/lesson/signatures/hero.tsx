"use client"
// Hero: Alice signs "pay Bob 5". Then one thing changes on the way, and Bob's check fails each time.
// The default render is the finished list of four cases; the one-case loop starts after mount, only when motion is allowed.
import { useEffect, useRef, useState } from "react"
import { CheckCircle, XCircle } from "@phosphor-icons/react"
import { EX, EX_Q, MESSAGE, TAMPERED, keyOf, otherKey, show, verify } from "./data"
import { D } from "@/lib/signatures"
import "./sig.css"

const sShift = (EX.s + 1n) % 19n
const QM = keyOf(otherKey(D))
const CASES = [
  { title: "As signed", msg: MESSAGE, s: EX.s, Q: EX_Q, what: "" },
  { title: "Message edited on the way", msg: TAMPERED, s: EX.s, Q: EX_Q, what: "msg" },
  { title: "Signature edited on the way", msg: MESSAGE, s: sShift, Q: EX_Q, what: "s" },
  { title: "Checked against someone else's key", msg: MESSAGE, s: EX.s, Q: QM, what: "key" },
].map((c) => ({ ...c, ok: verify(c.Q, c.msg, { R: EX.R, s: c.s }).ok }))

function Case({ c, h = "h3" }: { c: (typeof CASES)[number]; h?: "h3" | "p" }) {
  const T = h
  return (
    <div className="sg-hero-case">
      <T className={h === "p" ? "u-cap" : undefined}>{c.title}</T>
      <p className="sg-hero-line mono">
        <span>{c.what === "msg" ? <mark>{c.msg}</mark> : c.msg}</span>
        <span>R = {show(EX.R)}</span>
        <span>{c.what === "s" ? <mark>s = {String(c.s)}</mark> : `s = ${c.s}`}</span>
        <span>{c.what === "key" ? <mark>key {show(c.Q)}</mark> : `key ${show(c.Q)}`}</span>
      </p>
      <p className="sg-verdict">{c.ok ? <><CheckCircle size={20} weight="fill" aria-hidden /> Check passes: signed by the key&apos;s owner.</> : <><XCircle size={20} weight="fill" aria-hidden /> Check fails: reject it.</>}</p>
    </div>
  )
}

export function SignaturesHero() {
  const root = useRef<HTMLElement>(null)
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
    const t = setTimeout(() => setAt((a) => (a + 1) % CASES.length), 2400)
    return () => clearTimeout(t)
  }, [running, at])

  return (
    <figure className={`sg-hero${motion ? " is-motion" : ""}`} ref={root} aria-label="A signed message and three ways to break the check">
      <div className="u-panel sg-fig">
        <ul className="sg-hero-list">
          {CASES.map((c) => <li key={c.title}><Case c={c} /></li>)}
        </ul>
        <div className="sg-hero-one">
          <Case c={CASES[at]} h="p" />
          <div className="sg-hero-dots" aria-hidden>{CASES.map((_, i) => <i key={i} className={i === at ? "is-on" : undefined} />)}</div>
        </div>
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">Alice signs &quot;{MESSAGE}&quot; with her private key. Anyone can check the signature with her public key. Change the message, the signature or the key, and the check fails.</span>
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
