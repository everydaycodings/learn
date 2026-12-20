"use client"
// Level 2: flip one bit of the starting state and watch it spread, round by round, through the 16 words.
import { useEffect, useId, useMemo, useState } from "react"
import { Pause, Play } from "@phosphor-icons/react"
import { RFC, setup, spread } from "@/lib/chacha"
import { CcGrid } from "./grid"
import "./cc.css"

const START = setup(RFC.key, 1, RFC.encNonce)

export function Spread() {
  const uid = useId()
  const [bit, setBit] = useState(0) // 0 to 127: bits of state words 12 to 15 (counter and nonce)
  const [round, setRound] = useState(1)
  const [playing, setPlaying] = useState(false)
  const [reduce, setReduce] = useState(false)

  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: reduce)")
    const sync = () => setReduce(mq.matches)
    sync(); mq.addEventListener("change", sync)
    return () => mq.removeEventListener("change", sync)
  }, [])
  useEffect(() => {
    if (!playing || reduce) return
    const t = setInterval(() => setRound((r) => (r >= 20 ? (setPlaying(false), r) : r + 1)), 450)
    return () => clearInterval(t)
  }, [playing, reduce])

  const word = 12 + (bit >> 5), pos = bit & 31
  const grid = useMemo(() => spread(START, word, pos), [word, pos])
  const diff = grid[round]
  const words = diff.filter(Boolean).length, total = diff.reduce((a, b) => a + b, 0)

  return (
    <section className="cc-fig u-panel" aria-label="One flipped bit spreading through the state">
      <div className="cc-ctl">
        <div className="u-field">
          <label htmlFor={`${uid}-b`}>Bit to flip (0 to 127, in the counter and nonce)</label>
          <input id={`${uid}-b`} type="number" min={0} max={127} value={bit} onChange={(e) => setBit(Math.min(127, Math.max(0, Math.floor(+e.target.value || 0))))} />
        </div>
        <div className="u-field cc-slider">
          <label htmlFor={`${uid}-r`}>After round {round}</label>
          <input id={`${uid}-r`} className="u-range" type="range" min={0} max={20} value={round} onChange={(e) => setRound(+e.target.value)} aria-valuetext={round === 0 ? "before round 1" : `after round ${round}`} />
        </div>
        <button type="button" className="u-btn-quiet" onClick={() => { if (round >= 20) setRound(0); setPlaying(!playing) }} disabled={reduce} aria-label={playing ? "Pause" : "Play the rounds"} title={reduce ? "Autoplay is off because your system prefers reduced motion" : undefined}>
          {playing ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />} {playing ? "Pause" : "Play"}
        </button>
      </div>
      <CcGrid texts={diff.map(String)} heat={diff.map((n) => n / 32)} label={`Bits that differ in each of the 16 words after round ${round}`} />
      <p className="cc-readout" role="status" aria-live="polite">
        {round === 0 ? "Before round 1: " : `After round ${round}: `}<b>{words}</b> of 16 words differ, and <b>{total}</b> of 512 bits. A fair coin flip for every bit would be about 256.
      </p>
      <p className="u-cap">Each square shows how many of the 32 bits of that word differ from the run without the flip. A stronger fill means more. Real ChaCha20 on the example state.</p>
    </section>
  )
}
