"use client"
// "Try to break it" for the cipher itself: fewer rounds, and no final addition. Real ChaCha20 on the RFC 8439 example.
import { useId, useMemo, useState } from "react"
import { RFC, avalanche, block, recoverKey, toHex } from "@/lib/chacha"
import "./cc.css"

const KEY = toHex(RFC.key)

export function ChaBreakIt() {
  const uid = useId()
  const [rounds, setRounds] = useState(20)
  const [add, setAdd] = useState(true)

  const r = useMemo(() => {
    const v = { rounds, finalAdd: add }
    const av = avalanche(RFC.key, 1, RFC.encNonce, v)
    const guess = toHex(recoverKey(block(RFC.key, 1, RFC.encNonce, v), rounds))
    return { ...av, guess, leak: guess === KEY }
  }, [rounds, add])

  const verdict = r.leak
    ? "Anyone who knows these 64 keystream bytes can run the rounds backwards and read the key. The final addition is what stops this."
    : r.avg < 240
      ? `After ${rounds} round${rounds === 1 ? "" : "s"} a flipped bit reaches only ${r.avg.toFixed(1)} of 512 output bits on average. The output is not yet random-looking.`
      : "A flipped bit changes about half the output, and running the rounds backwards from the output does not give the key. This behaves like ChaCha20."

  return (
    <section className="cc-lab u-panel" aria-label="Try to break ChaCha20">
      <fieldset>
        <legend className="sr-only">What to change</legend>
        <div className="u-field cc-slider">
          <label htmlFor={`${uid}-r`}>Rounds: {rounds}</label>
          <input id={`${uid}-r`} className="u-range" type="range" min={1} max={20} value={rounds} onChange={(e) => setRounds(+e.target.value)} aria-valuetext={`${rounds} round${rounds === 1 ? "" : "s"}`} />
        </div>
        <label className="u-toggle">
          <input type="checkbox" checked={add} onChange={(e) => setAdd(e.target.checked)} />
          Final addition of the starting state
        </label>
      </fieldset>
      <div className="u-stats" role="group" aria-label="Output bits changed when one input bit is flipped, over all 128 counter and nonce bits">
        <p><b className="cc-num">{r.avg.toFixed(1)}</b><span>average bits changed (ideal 256 of 512)</span></p>
        <p><b className="cc-num">{r.min}</b><span>fewest</span></p>
        <p><b className="cc-num">{r.max}</b><span>most</span></p>
      </div>
      <div className="cc-box">
        <p className="u-cap">Run the {rounds} round{rounds === 1 ? "" : "s"} backwards from the keystream block, and read words 4 to 11 as the key:</p>
        <p className={`cc-key-line cc-mono${r.leak ? " is-leak" : ""}`}>{r.guess}</p>
        <p className="u-cap">The real key is <span className="cc-mono">{KEY}</span>. {r.leak ? "They are the same: the key is recovered." : "They are different."}</p>
      </div>
      <p className="u-verdict" role="status" aria-live="polite">{verdict}</p>
    </section>
  )
}
