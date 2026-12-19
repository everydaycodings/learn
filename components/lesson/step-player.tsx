"use client"
// Generic step player: code on the left, a diagram and its explanation on the right, with play, scrubber and speed.
// A subject wrapper (see aes/stepper.tsx) computes the steps; changing `steps` keeps the current index, clamped.
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type KeyboardEvent, type ReactNode } from "react"
import { CaretLeft, CaretRight, Pause, Play } from "@phosphor-icons/react"
import type { CodeListing } from "@/lib/lesson-types"
import { CodeBlock } from "./code-block"
import "./step-player.css"

export type PlayerStep = { title: string; region: string; figure: ReactNode; text: ReactNode; extra?: ReactNode }

const SPEEDS = [0.5, 1, 2]

const reducedMotion = {
  subscribe: (cb: () => void) => {
    const m = matchMedia("(prefers-reduced-motion: reduce)")
    m.addEventListener("change", cb)
    return () => m.removeEventListener("change", cb)
  },
  get: () => matchMedia("(prefers-reduced-motion: reduce)").matches,
}

export function StepPlayer({ label, listings, steps, ticks, header, checkedLabel }: { label: string; checkedLabel?: string; listings: CodeListing[]; steps: PlayerStep[]; ticks?: { at: number; label: string }[]; header?: ReactNode }) {
  const [at, setAt] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(1)
  const reduce = useSyncExternalStore(reducedMotion.subscribe, reducedMotion.get, () => false)
  const playBtn = useRef<HTMLButtonElement>(null)
  const [pulse, setPulse] = useState(false)

  const last = steps.length - 1
  const i = Math.min(at, last)
  const step = steps[i]
  const go = (n: number) => setAt(Math.min(last, Math.max(0, n)))

  useEffect(() => {
    if (!playing || reduce) return
    const t = setInterval(() => setAt((n) => Math.min(n + 1, last)), 1500 / speed)
    return () => clearInterval(t)
  }, [playing, reduce, speed, last])
  // One soft ring pulse on Play the first time the player scrolls into view this session.
  useEffect(() => {
    if (reduce) return
    try { if (sessionStorage.getItem("sp-pulse")) return } catch { return }
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      io.disconnect()
      try { sessionStorage.setItem("sp-pulse", "1") } catch {}
      setPulse(true)
    }, { threshold: 0.4 })
    io.observe(playBtn.current!)
    return () => io.disconnect()
  }, [reduce])
  const playOn = playing && !reduce && i < last // reaching the end stops autoplay

  function onKeyDown(e: KeyboardEvent) {
    if ((e.target as HTMLElement).closest("input, [role=tablist]") || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return
    e.preventDefault()
    go(i + (e.key === "ArrowRight" ? 1 : -1))
  }

  return (
    <section className="sp" aria-label={label} onKeyDown={onKeyDown}>
      {header && <div className="sp-head">{header}</div>}
      <div className="sp-body">
        <div className="sp-code">
          <CodeBlock listings={listings} activeRegion={step.region} checkedLabel={checkedLabel} />
        </div>
        <div className="sp-side">
          <div className="sp-view u-panel">
            <div className="sp-fig">{step.figure}</div>
            <div className="sp-text">
              <h3 className="sp-title">{step.title}</h3>
              <div className="sp-expl">{step.text}</div>
              {step.extra}
              <p className="sr-only" aria-live="polite">{`Step ${i + 1} of ${steps.length}: ${step.title}`}</p>
            </div>
          </div>

          <div className="sp-controls">
            <div className="sp-row">
              <button type="button" className="u-icon" onClick={() => go(i - 1)} disabled={i === 0} aria-label="Previous step"><CaretLeft size={18} /></button>
              <button
                type="button"
                ref={playBtn}
                className={`u-icon sp-play${pulse ? " is-pulse" : ""}`}
                onAnimationEnd={() => setPulse(false)}
                onClick={() => (i >= last ? (setAt(0), setPlaying(true)) : setPlaying(!playOn))}
                disabled={reduce}
                aria-label={playOn ? "Pause" : "Play"}
                title={reduce ? "Autoplay is off because your system prefers reduced motion" : undefined}
              >
                {playOn ? <Pause size={18} weight="fill" /> : <Play size={18} weight="fill" />}
              </button>
              <button type="button" className="u-icon" onClick={() => go(i + 1)} disabled={i === last} aria-label="Next step"><CaretRight size={18} /></button>
              <span className="sp-count num" aria-hidden>{i + 1} / {steps.length}</span>
              <div className="sp-speed" role="group" aria-label="Speed">
                {SPEEDS.map((s) => (
                  <button key={s} type="button" className="u-btn-quiet" aria-pressed={speed === s} onClick={() => setSpeed(s)} disabled={reduce}>{s}×</button>
                ))}
              </div>
            </div>
            <div className="sp-scrub">
              <input className="u-range" type="range" min={0} max={last} value={i} onChange={(e) => go(+e.target.value)} aria-label="Step" aria-valuetext={`Step ${i + 1} of ${steps.length}, ${step.title}`} />
              {ticks && (
                <div className="sp-ticks" aria-hidden>
                  {ticks.map((t) => (
                    <button key={t.label} type="button" tabIndex={-1} style={{ "--f": t.at / last } as CSSProperties} onClick={() => go(t.at)}>{t.label}</button>
                  ))}
                </div>
              )}
            </div>
            <p className="sp-hint u-cap">Use <kbd>←</kbd> <kbd>→</kbd> to step</p>
          </div>
        </div>
      </div>
    </section>
  )
}
