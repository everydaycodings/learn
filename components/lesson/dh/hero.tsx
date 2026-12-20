"use client"
// Hero: the running example. Each side mixes a private number into public ones and swaps the result, then both land on the same value.
// The default render is the finished picture; the loop starts after mount, only when motion is allowed.
import { useEffect, useRef, useState } from "react"
import { Pause, Play } from "@phosphor-icons/react"
import { EXAMPLE, publicValue, sharedSecret } from "@/lib/dh"
import { COMMON, Chip, Num, SECRETS, mixOf, shared } from "./parts"
import "./dh.css"

const { p, g, a, b } = EXAMPLE
const A = publicValue(g, a, p), B = publicValue(g, b, p), S = sharedSecret(B, a, p)
const [VIOLET, LIME] = [SECRETS[0], SECRETS[1]]
const LAST = 3

export function DhHero() {
  const root = useRef<HTMLElement>(null)
  const [motion, setMotion] = useState(false)
  const [paused, setPaused] = useState(false)
  const [on, setOn] = useState(true)
  const [pos, setPos] = useState(LAST) // rows shown, 1 to 3; the loop adds a rest at the end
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
    const t = setTimeout(() => setPos((v) => (v >= LAST + 1 ? 0 : v + 1)), pos >= LAST ? 2200 : 1200)
    return () => clearTimeout(t)
  }, [running, pos])

  const row = (i: number, caption: string, alice: React.ReactNode, bob: React.ReactNode) => (
    <div className="dh-cols">
      <div className="dh-row" data-off={pos < i ? "" : undefined}><span className="u-cap">Alice {caption}</span>{alice}</div>
      <div className="dh-row" data-off={pos < i ? "" : undefined}><span className="u-cap">Bob {caption}</span>{bob}</div>
    </div>
  )
  return (
    <figure className="dh-hero" ref={root} aria-label={`Alice and Bob agree on the secret ${S} in public`}>
      <div className="dh-fig u-panel">
        {row(1, "keeps a secret", <div className="dh-chips"><Chip hex={VIOLET.hex} label="Violet paint" note="kept secret" kind="secret" /><Num label="secret number" value={a} tone="key" /></div>, <div className="dh-chips"><Chip hex={LIME.hex} label="Lime paint" note="kept secret" kind="secret" /><Num label="secret number" value={b} tone="key" /></div>)}
        {row(2, "sends in the open", <div className="dh-chips"><Chip hex={mixOf(VIOLET.hex)} label="Teal + violet mix" note="sent" /><Num label="sends" value={A} /></div>, <div className="dh-chips"><Chip hex={mixOf(LIME.hex)} label="Teal + lime mix" note="sent" /><Num label="sends" value={B} /></div>)}
        {row(3, "ends with", <div className="dh-chips"><Chip hex={shared(VIOLET.hex, LIME.hex)} label="Teal + violet + lime" note="same on both sides" kind="shared" /><Num label="secret" value={S} tone="key" /></div>, <div className="dh-chips"><Chip hex={shared(VIOLET.hex, LIME.hex)} label="Teal + violet + lime" note="same on both sides" kind="shared" /><Num label="secret" value={S} tone="key" /></div>)}
        <div className="dh-eve">
          <span className="u-cap">An eavesdropper sees only</span>
          <div className="dh-chips"><Chip hex={COMMON.hex} label="Teal paint" note="common" /><Num label="clock" value={p} /><Num label="base" value={g} /><Num label="Alice sent" value={A} /><Num label="Bob sent" value={B} /></div>
        </div>
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">Alice and Bob each mix a private paint (a private number) into one they share, swap the mixes in the open, and add their own again. Both end with the same colour, and the same number, {S}. An eavesdropper has the common paint and two mixes, and cannot get there.</span>
        {motion && (
          <button type="button" className="u-icon" onClick={() => setPaused((v) => !v)} aria-label={paused ? "Play animation" : "Pause animation"}>
            {paused ? <Play size={14} weight="fill" aria-hidden /> : <Pause size={14} weight="fill" aria-hidden />}
          </button>
        )}
      </figcaption>
    </figure>
  )
}
