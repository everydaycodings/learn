"use client"
// Hero: Alice's phone is stolen at one point in the chat, and the recorded messages are tried against it, with chains only and with the double ratchet.
// The default render is the finished picture (theft after message 2); the loop starts after mount, only when motion is allowed.
import { useEffect, useRef, useState } from "react"
import { Pause, Play } from "@phosphor-icons/react"
import { getChat, thiefReads } from "./data"
import { Tiles } from "./tiles"
import "./rt.css"

const LAST = 8

export function RatchetHero() {
  const root = useRef<HTMLElement>(null)
  const [motion, setMotion] = useState(false)
  const [paused, setPaused] = useState(false)
  const [on, setOn] = useState(true)
  const [t, setT] = useState(2)
  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: no-preference)")
    const sync = () => { setMotion(mq.matches); if (!mq.matches) setT(2) }
    sync()
    mq.addEventListener("change", sync)
    const io = new IntersectionObserver(([e]) => setOn(e.isIntersecting))
    io.observe(root.current!)
    return () => { mq.removeEventListener("change", sync); io.disconnect() }
  }, [])
  const running = motion && !paused && on
  useEffect(() => {
    if (!running) return
    const id = setTimeout(() => setT((v) => (v >= LAST - 1 ? 0 : v + 1)), 1500)
    return () => clearTimeout(id)
  }, [running, t])
  const tr = getChat()
  const sym = thiefReads(t, "A", "symmetric"), dbl = thiefReads(t, "A", "double")
  const count = (r: { opened: boolean; i: number }[]) => r.filter((x) => x.opened && x.i > t).length
  return (
    <figure className="rt-hero" ref={root} aria-label="A thief copies Alice's phone partway through a chat and tries the recorded messages">
      <div className="rt-fig u-panel">
        <p className="rt-tiles-head">A thief copies Alice&apos;s phone after message {t}</p>
        <div className="rt-mode">
          <p className="u-cap">Chains only: later messages read, {count(sym)} of {LAST - t}</p>
          <Tiles turns={tr.turns} readings={sym} t={t} label="Chains only: which messages the thief can read" />
        </div>
        <div className="rt-mode">
          <p className="u-cap">Double ratchet: later messages read, {count(dbl)} of {LAST - t}</p>
          <Tiles turns={tr.turns} readings={dbl} t={t} label="Double ratchet: which messages the thief can read" />
        </div>
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">Each message gets its own key from a one-way step, so the thief cannot go back. Each reply mixes in a new secret, so after a short while the thief cannot go forward either.</span>
        {motion && (
          <button type="button" className="u-icon" onClick={() => setPaused((v) => !v)} aria-label={paused ? "Play animation" : "Pause animation"}>
            {paused ? <Play size={14} weight="fill" aria-hidden /> : <Pause size={14} weight="fill" aria-hidden />}
          </button>
        )}
      </figcaption>
    </figure>
  )
}
