"use client"
// HMAC-DRBG on the generic step player: a seed you can change, and the key K and value V after each step.
import { useMemo, useState } from "react"
import { ArrowCounterClockwise } from "@phosphor-icons/react"
import { CAVP, drbgGenerate, drbgInstantiate, drbgReseed, fromHex, fromText, toHex } from "@/lib/random"
import type { CodeListing } from "@/lib/lesson-types"
import { StepPlayer, type PlayerStep } from "../step-player"
import { Hex } from "./hex"
import "./rnd.css"

export function RandomStepper({ listings }: { listings: CodeListing[] }) {
  const [custom, setCustom] = useState(false)
  const [text, setText] = useState("reset-token-demo")
  const [extra, setExtra] = useState("fresh-event")

  const t = useMemo(() => {
    const entropy = custom ? fromText(text) : fromHex(CAVP.entropy)
    const nonce = custom ? [] : fromHex(CAVP.nonce)
    const k0 = new Array<number>(32).fill(0), v0 = new Array<number>(32).fill(1)
    const seeded = drbgInstantiate(entropy, nonce)
    const gen = drbgGenerate(seeded, 32)
    const reseeded = drbgReseed(gen.state, fromText(extra))
    const again = drbgGenerate(reseeded, 32)
    const check = (() => {
      let s = drbgInstantiate(fromHex(CAVP.entropy), fromHex(CAVP.nonce))
      s = drbgGenerate(s, 128).state
      return toHex(drbgGenerate(s, 128).out) === CAVP.returned
    })()
    return { entropy, nonce, k0, v0, seeded, gen, reseeded, again, check }
  }, [custom, text, extra])

  const steps: PlayerStep[] = useMemo(() => {
    const fig = (rows: [string, React.ReactNode][]) => (
      <div className="rnd-st">{rows.map(([label, node]) => <div key={label} className="rnd-r"><span>{label}</span>{node}</div>)}</div>
    )
    return [
      { title: "Start with a blank state", region: "instantiate", figure: fig([["Key K", <Hex key="k" bytes={t.k0} tone="key" label="K" limit={16} />], ["Value V", <Hex key="v" bytes={t.v0} tone="data" label="V" limit={16} />]]), text: <p>The key K is 32 zero bytes and V is 32 bytes of <code>01</code>. These are fixed, public starting values. All the secrecy will come from the seed.</p> },
      { title: "Mix in the seed", region: "update", figure: fig([["Seed: entropy + nonce", <Hex key="s" bytes={[...t.entropy, ...t.nonce]} tone="key" label="Seed" limit={16} />], ["Key K now", <Hex key="k" bytes={t.seeded.k} tone="key" label="K after the seed" limit={16} />], ["Value V now", <Hex key="v" bytes={t.seeded.v} tone="data" label="V after the seed" limit={16} />]]), text: <p>The update hashes the seed into K and V with four HMACs. Change one bit of the seed and both come out completely different. <b>The seed is the secret.</b></p> },
      { title: "Make output", region: "generate", figure: fig([["V before", <Hex key="a" bytes={t.seeded.v} tone="data" label="V before" limit={12} />], ["Output = HMAC(K, V)", <Hex key="o" bytes={t.gen.out} tone="data" label="Output" limit={32} />]]), text: <p>One block of output is HMAC(K, V), 32 bytes. For more bytes, the new V is hashed again and again, and the blocks are joined.</p> },
      { title: "Replace the state", region: "update", figure: fig([["Old key", <Hex key="o" bytes={t.seeded.k} tone="key" label="Old key" limit={12} />], ["New key", <Hex key="n" bytes={t.gen.state.k} tone="key" label="New key" limit={12} />], ["New V", <Hex key="v" bytes={t.gen.state.v} tone="data" label="New V" limit={12} />]]), text: <p>Before returning, the generator updates K and V with no extra data. The old key is gone from the state, so someone who steals the state later cannot recompute what was already handed out.</p> },
      { title: "Add fresh entropy", region: "reseed", figure: fig([["Fresh input", <Hex key="f" bytes={fromText(extra)} tone="key" label="Fresh input" limit={16} />], ["Key after the reseed", <Hex key="k" bytes={t.reseeded.k} tone="key" label="Key after the reseed" limit={12} />], ["Next output", <Hex key="n" bytes={t.again.out} tone="data" label="Next output" limit={16} />]]), text: <p>Reseeding is the same update, with fresh data. A state that leaked is repaired, as long as the new input is something the attacker cannot guess.</p> },
      { title: "Check it against NIST", region: "demo", figure: fig([["NIST test vector 0, second output, 128 bytes", <span key="r" className="mono">{t.check ? "matches the published bytes" : "does not match"}</span>]]), text: <p>NIST publishes seeds and the outputs a correct generator must produce. This listing generates twice and compares the second output, as the test file asks. It matches.</p> },
    ]
  }, [t, extra])

  const header = (
    <>
      <label className="u-toggle sp-wide"><input type="checkbox" checked={!custom} onChange={(e) => setCustom(!e.target.checked)} /> Use the seed from NIST test vector 0</label>
      {custom && (
        <div className="u-field"><label htmlFor="rnd-st-seed">Your seed (text)</label><input id="rnd-st-seed" className="mono" value={text} maxLength={60} onChange={(e) => setText(e.target.value)} spellCheck={false} autoComplete="off" /></div>
      )}
      <div className="u-field"><label htmlFor="rnd-st-fresh">Fresh input for the reseed (text)</label><input id="rnd-st-fresh" className="mono" value={extra} maxLength={60} onChange={(e) => setExtra(e.target.value)} spellCheck={false} autoComplete="off" /></div>
      <div className="sp-wide">
        <button type="button" className="u-link" onClick={() => { setCustom(false); setText("reset-token-demo"); setExtra("fresh-event") }}><ArrowCounterClockwise size={14} aria-hidden /> Reset to the NIST seed</button>
      </div>
    </>
  )
  return <StepPlayer label="HMAC-DRBG step by step" listings={listings} steps={steps} header={header} checkedLabel="Checked against NIST CAVP HMAC_DRBG test vector 0" />
}
