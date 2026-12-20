"use client"
// Hero: the running example, HELLO locked letter by letter with the public key and unlocked with the private key.
// The default render is the finished table; the loop starts after mount, only when motion is allowed.
import { useEffect, useRef, useState } from "react"
import { Pause, Play } from "@phosphor-icons/react"
import { EXAMPLE, encryptWord, makeKeys } from "@/lib/rsa"
import { Cells, Pill, lettersOf, numbersOf } from "./parts"
import "./rs.css"

const K = makeKeys(EXAMPLE.p, EXAMPLE.q)!
const W = EXAMPLE.word
const CIPHER = encryptWord(W, K.n, K.e)

export function RsaHero() {
  const root = useRef<HTMLElement>(null)
  const [motion, setMotion] = useState(false)
  const [paused, setPaused] = useState(false)
  const [on, setOn] = useState(true)
  const [pos, setPos] = useState(W.length) // letters finished, 0 to 5; the loop adds a pause at the end
  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: no-preference)")
    const sync = () => { setMotion(mq.matches); setPos(mq.matches ? 0 : W.length) }
    sync()
    mq.addEventListener("change", sync)
    const io = new IntersectionObserver(([e]) => setOn(e.isIntersecting))
    io.observe(root.current!)
    return () => { mq.removeEventListener("change", sync); io.disconnect() }
  }, [])
  const running = motion && !paused && on
  useEffect(() => {
    if (!running) return
    const t = setTimeout(() => setPos((p) => (p >= W.length + 2 ? 0 : p + 1)), pos >= W.length ? 1400 : 800)
    return () => clearTimeout(t)
  }, [running, pos])

  const shown = Math.min(pos, W.length)
  const mask = (v: (string | number)[]) => v.map((x, i) => (i < shown ? x : "·"))
  return (
    <figure className="rs-hero" ref={root} aria-label={`RSA locking ${W} with the public key and unlocking it with the private key`}>
      <div className="rs-fig u-panel">
        <div className="rs-pills">
          <Pill kind="public">Public key: n = {K.n}, e = {K.e}</Pill>
          <Pill kind="private">Private key: d = {K.d}</Pill>
        </div>
        <Cells label="Letters" values={lettersOf(W)} />
        <Cells label="Numbers" values={numbersOf(W)} />
        <Cells label="Lock with e" values={mask(CIPHER)} tone="lock" hot={motion && shown < W.length ? shown : undefined} />
        <Cells label="Unlock with d" values={mask(lettersOf(W))} />
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">Anyone can lock a word with the public key. Only the owner of the private key can unlock it.</span>
        {motion && (
          <button type="button" className="u-icon" onClick={() => setPaused((p) => !p)} aria-label={paused ? "Play animation" : "Pause animation"}>
            {paused ? <Play size={14} weight="fill" aria-hidden /> : <Pause size={14} weight="fill" aria-hidden />}
          </button>
        )}
      </figcaption>
    </figure>
  )
}
