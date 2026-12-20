"use client"
// Hero: three customers' files, each with its own data key. The data keys are wrapped by main key v1, then v2 is added and made primary, and
// the wrapped keys are made again. The locked files never change. The default render is the finished picture (phase 3);
// the loop starts after mount, only when motion is allowed.
import { useEffect, useRef, useState } from "react"
import { CUSTOMERS, DEK, KEK_V2, RING_V1, addKey, contextOf, demoStore, nonceFor, parseRecord, rewrap, setPrimary, type Customer } from "@/lib/keymgmt"
import { KmRun } from "./run"
import "./km.css"

const BEFORE = demoStore()
const BOTH = setPrimary(addKey(RING_V1, 2, KEK_V2), 2)
const AFTER = Object.fromEntries(CUSTOMERS.map((c, i) => [c, rewrap(BOTH, BEFORE[c], contextOf(c), nonceFor("wrap", 11 + i)) as number[]])) as Record<Customer, number[]>
const NAME: Record<Customer, string> = { ana: "Ana", ben: "Ben", cy: "Cy" }
const DWELL = [1500, 1700, 1700, 3200]
const lens = CUSTOMERS.map((c) => parseRecord(BEFORE[c])!.ct.length)

export function KeymgmtHero() {
  const root = useRef<HTMLElement>(null)
  const [phase, setPhase] = useState(3)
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
  const done = !motion || phase === 3
  const recs = phase >= 3 ? AFTER : BEFORE

  return (
    <figure className="km-hero" ref={root} aria-label="Three files, each locked with its own data key, and the data keys locked by one main key that is replaced by a newer version">
      <div className="km-hero-panel u-panel">
        <div className="km-stage" data-on="true">
          <h3>One main key, with versions</h3>
          <ul className="km-ring" aria-label="Main key versions">
            <li className={`km-chip${motion && phase < 2 ? " is-primary" : ""}`} data-on="true">Version 1: {phase < 2 && motion ? "primary" : "decrypt only"}</li>
            <li className="km-chip is-primary" data-on={on(2)}>Version 2: primary</li>
          </ul>
        </div>
        <div className="km-stage" data-on="true">
          <h3>Three customers, three files, three data keys</h3>
          {CUSTOMERS.map((c) => {
            const p = parseRecord(recs[c])!
            return (
              <div className="km-file" key={c}>
                <b>{NAME[c]}</b>
                <div>
                  <span>Locked file, {p.ct.length} bytes</span>
                  <KmRun bytes={p.ct} tone="lock" label={`${NAME[c]}'s locked file`} limit={6} />
                </div>
                <div data-on="true">
                  {motion && phase === 0 ? (
                    <>
                      <span>Data key, 16 bytes (a demo value)</span>
                      <KmRun bytes={DEK[c]} tone="key" label={`${NAME[c]}'s data key`} limit={6} />
                    </>
                  ) : (
                    <>
                      <span>Wrapped data key, 44 bytes (nonce not shown), main key version {p.keyId}</span>
                      <KmRun bytes={p.wrapped.slice(12)} tone="lock" label={`${NAME[c]}'s wrapped data key without its nonce`} limit={6} />
                    </>
                  )}
                </div>
              </div>
            )
          })}
        </div>
        <p className="km-verdict" data-on={done ? "true" : "false"} role="status">
          {done ? `Rewrapping made 3 wrapped keys of 44 bytes again. The 3 locked files (${lens.join(", ")} bytes) did not change.` : "\u00a0"}
        </p>
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">Each file is locked with its own data key (DEK). One main key (KEK, the key-encryption key) locks the data keys. Replace the main key by wrapping the small data keys again, not by touching the files.</span>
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
