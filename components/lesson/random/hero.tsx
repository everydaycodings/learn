"use client"
// Hero: the toy generator can be predicted from one output, bytes from a secure generator cannot.
// The default render is the finished picture (all of it visible); the loop starts after mount, only when motion is allowed.
import { useEffect, useRef, useState } from "react"
import { CheckCircle, XCircle } from "@phosphor-icons/react"
import { CAVP, drbgGenerate, drbgInstantiate, fromHex, lcgRun } from "@/lib/random"
import { Hex } from "./hex"
import "./rnd.css"

const SEEN = lcgRun(42, 4) // what the attacker saw
const NEXT = lcgRun(SEEN[3], 3) // what the attacker writes down
const REAL = lcgRun(42, 7).slice(4) // what the generator really gives next
let st = drbgInstantiate(fromHex(CAVP.entropy), fromHex(CAVP.nonce))
st = drbgGenerate(st, 128).state
const SECURE = drbgGenerate(st, 8).out
const DWELL = [1400, 1600, 1600, 3600]

export function RandomHero() {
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

  const on = (n: number) => (!motion || phase >= n ? "true" : "false")
  return (
    <figure className="rnd-hero" ref={root} aria-label="A guessable toy generator next to a secure one">
      <div className="rnd-hero-panel u-panel">
        <div className="rnd-card">
          <h3>Toy generator</h3>
          <p className="rnd-line" data-on="true"><b>Numbers you saw</b><span className="rnd-seq">{SEEN.map((n, i) => <span key={i} className="rnd-num">{n}</span>)}</span></p>
          <p className="rnd-line" data-on={on(1)}><b>Attacker, knowing only the last one ({SEEN[3]}), writes down</b><span className="rnd-seq">{NEXT.map((n, i) => <span key={i} className="rnd-num is-guess">{n}</span>)}</span></p>
          <p className="rnd-line" data-on={on(2)}><b>What it really gave next</b><span className="rnd-seq">{REAL.map((n, i) => <span key={i} className="rnd-num">{n}</span>)}</span></p>
          <p className="rnd-verdict" data-on={on(2)}><XCircle size={20} weight="fill" aria-hidden /> All three guesses were right. It looked random and was not.</p>
        </div>
        <div className="rnd-card">
          <h3>Operating system generator</h3>
          <p className="rnd-line" data-on={on(3)}><b>Bytes you saw (a NIST test run)</b><Hex bytes={SECURE.slice(0, 4)} label="Bytes seen" /></p>
          <p className="rnd-line" data-on={on(3)}><b>The next four bytes</b><span className="rnd-run rnd-t-guess" role="img" aria-label="unknown, no rule predicts them"><i>??</i><i>??</i><i>??</i><i>??</i></span></p>
          <p className="rnd-verdict" data-on={on(3)}><CheckCircle size={20} weight="fill" aria-hidden /> No rule gets from the bytes you saw to the next ones, unless you hold the secret state.</p>
        </div>
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">The toy takes the last number, multiplies it by 21, adds 7 and keeps the last two digits. Anyone who sees one number can run that forward. A secure generator hides its state, so past output says nothing useful about the future. (Each pair of characters on the right is one byte, a number from 0 to 255 written in hex, which uses 0 to 9 and a to f.)</span>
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
