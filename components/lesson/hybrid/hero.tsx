"use client"
// Hero: the running example. Alice has never met Bob. She locks one file for the public number he published, and he opens it.
// The default render is the finished picture; the loop starts after mount, only when motion is allowed.
import { useEffect, useRef, useState } from "react"
import { Pause, Play } from "@phosphor-icons/react"
import { ALICE_E, BOB, FILE, FILE_TEXT, chunksOf, deriveKey, encap, openFile, sealFile } from "@/lib/hybrid"
import { Num, Run } from "./bytes"
import "./hy.css"

const { enc, shared } = encap(BOB.pk, ALICE_E)
const key = deriveKey(shared, enc, BOB.pk)
const pkg = sealFile(BOB.pk, ALICE_E, chunksOf(FILE))
const opened = openFile(BOB.sk, BOB.pk, pkg)
const LAST = 4

export function HybridHero() {
  const root = useRef<HTMLElement>(null)
  const [motion, setMotion] = useState(false)
  const [paused, setPaused] = useState(false)
  const [on, setOn] = useState(true)
  const [pos, setPos] = useState(LAST)
  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: no-preference)")
    const sync = () => { setMotion(mq.matches); setPos(mq.matches ? 0 : LAST) }
    sync()
    mq.addEventListener("change", sync)
    const io = new IntersectionObserver(([e]) => setOn(e.isIntersecting))
    io.observe(root.current!)
    return () => { mq.removeEventListener("change", sync); io.disconnect() }
  }, [])
  const running = motion && !paused && on
  useEffect(() => {
    if (!running) return
    const t = setTimeout(() => setPos((v) => (v >= LAST + 1 ? 0 : v + 1)), pos >= LAST ? 2400 : 1300)
    return () => clearTimeout(t)
  }, [running, pos])
  const off = (i: number) => (pos < i ? "" : undefined)

  return (
    <figure className="hy-hero" ref={root} aria-label="Alice locks a file for Bob, who has published a public number, and Bob opens it">
      <div className="hy-fig u-panel">
        <div className="hy-row" data-off={off(1)}>
          <span className="u-cap">1. Bob published one public number. Alice has never met him.</span>
          <div className="hy-nums"><Num label="Bob's public number" value={BOB.pk} /><Num label="Bob keeps" value={BOB.sk} tone="key" /></div>
        </div>
        <div className="hy-row" data-off={off(2)}>
          <span className="u-cap">2. Alice makes a throwaway number, and from it a fresh key.</span>
          <div className="hy-nums"><Num label="her throwaway number" value={ALICE_E} tone="key" /><Num label="enc, the capsule" value={enc} /></div>
          <Run bytes={key} tone="key" label="The fresh 16-byte key" max={8} />
        </div>
        <div className="hy-row" data-off={off(3)}>
          <span className="u-cap">3. The fast lock closes the file in {pkg.chunks.length} chunks.</span>
          <p className="hy-text">{FILE_TEXT}</p>
          <Run bytes={pkg.chunks[0]} tone="lock" label="The first locked chunk" max={10} />
        </div>
        <div className="hy-row" data-off={off(4)}>
          <span className="u-cap">4. The package is the capsule {enc} and the locked chunks. Bob turns the capsule back into the same key.</span>
          <p className="hy-text">{opened.plain ? String.fromCharCode(...opened.plain.flat()) : ""}</p>
        </div>
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">The slow public-key step runs once and agrees on a fresh secret. A fast cipher locks the whole file with it. Anyone watching sees the number {BOB.pk}, the capsule {enc} and locked bytes, and cannot read the file.</span>
        {motion && (
          <button type="button" className="u-icon" onClick={() => setPaused((v) => !v)} aria-label={paused ? "Play animation" : "Pause animation"}>
            {paused ? <Play size={14} weight="fill" aria-hidden /> : <Pause size={14} weight="fill" aria-hidden />}
          </button>
        )}
      </figcaption>
    </figure>
  )
}
