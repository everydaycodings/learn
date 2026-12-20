"use client"
// Hero: the tree of eight files, with the proof for one of them. The loop moves on to another file; reduced motion shows c.txt.
import { useEffect, useRef, useState } from "react"
import { FILES, LEAVES, ROOT, proofLength, short, treeOf } from "@/lib/merkle"
import { TreeFigure, proofRoles } from "./tree"
import "./merkle.css"

const TREE = treeOf(LEAVES)
const NAMES = FILES.map((f) => f.name)
const ORDER = [2, 5, 0, 7] // the files the loop visits; the first is the one shown without motion

export function MerkleHero() {
  const root = useRef<HTMLElement>(null)
  const [motion, setMotion] = useState(false)
  const [paused, setPaused] = useState(false)
  const [onscreen, setOnscreen] = useState(true)
  const [step, setStep] = useState(0)

  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: no-preference)")
    const sync = () => { setMotion(mq.matches); setStep(0) }
    sync()
    mq.addEventListener("change", sync)
    const io = new IntersectionObserver(([e]) => setOnscreen(e.isIntersecting))
    io.observe(root.current!)
    return () => { mq.removeEventListener("change", sync); io.disconnect() }
  }, [])

  const running = motion && !paused && onscreen
  useEffect(() => {
    if (!running) return
    const t = setTimeout(() => setStep((s) => (s + 1) % ORDER.length), 2800)
    return () => clearTimeout(t)
  }, [running, step])

  const index = ORDER[step]
  const n = proofLength(index, FILES.length)
  const file = FILES[index]
  return (
    <figure className="mk-hero" ref={root} aria-label="A tree of eight files and the proof for one of them">
      <div className="mk-hero-panel u-panel">
        <TreeFigure
          root={TREE}
          roles={proofRoles(TREE, index)}
          files={NAMES}
          label={`Tree of eight files. You hold ${file.name}. Its proof is ${n} hashes, and the root is ${short(ROOT)}.`}
          legend={[["hold", `The file you hold`], ["sib", "Sent as the proof"], ["calc", "You work these out"]]}
        />
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">
          You hold {file.name} and one trusted root, {short(ROOT)}…. Only the {n} hashes with a thick outline cross the network. You hash upward with them, and the last hash must equal the root. Hashes are shown as their first 6 of 64 characters.
        </span>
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
