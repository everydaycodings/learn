"use client"
// HMAC on the generic step player: a key and a message you can change, and the values each step produces.
import { useMemo, useState } from "react"
import { ArrowCounterClockwise } from "@phosphor-icons/react"
import { KEY_TEXT, MESSAGE_TEXT, bitDiff, fromText, hmacTrace, naiveTag, toHex } from "@/lib/hmac"
import type { CodeListing } from "@/lib/lesson-types"
import { StepPlayer, type PlayerStep } from "../step-player"
import { HexRun } from "./hex-run"
import "./hm.css"

const Field = ({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (v: string) => void }) => (
  <div className="u-field">
    <label htmlFor={id}>{label}</label>
    <input id={id} className="mono" value={value} maxLength={150} onChange={(e) => onChange(e.target.value)} spellCheck={false} autoComplete="off" />
  </div>
)

export function HmacStepper({ listings }: { listings: CodeListing[] }) {
  const [keyText, setKey] = useState(KEY_TEXT)
  const [msgText, setMsg] = useState(MESSAGE_TEXT)
  const key = useMemo(() => fromText(keyText), [keyText])
  const msg = useMemo(() => fromText(msgText), [msgText])
  const t = useMemo(() => hmacTrace(key, msg), [key, msg])
  const tagHex = toHex(t.tag)

  const steps: PlayerStep[] = useMemo(() => {
    const long = key.length > 64
    const zeros = 64 - (long ? 32 : key.length)
    const fig = (rows: [string, React.ReactNode][]) => (
      <div className="hm-fig">
        {rows.map(([label, node]) => <div key={label} className="hm-row"><span>{label}</span>{node}</div>)}
      </div>
    )
    return [
      { title: "Start from a key and a message", region: "demo", figure: fig([["Key", <HexRun key="k" bytes={key} tone="key" label="Key" limit={32} />], ["Message", <HexRun key="m" bytes={msg} tone="data" label="Message" limit={32} />]]), text: <p>The key is {key.length} bytes and the message is {msg.length} bytes, both as UTF-8 text turned into bytes. The shared secret is the key. The message is public.</p> },
      { title: "Make the key exactly 64 bytes", region: "key", figure: fig([["Key block", <HexRun key="b" bytes={t.block} tone="key" label="Key block" />]]), text: <p>{long ? `The key is longer than 64 bytes, so it is hashed first. SHA-256 gives 32 bytes, and ${zeros} zero bytes follow.` : `The key is shorter than 64 bytes, so ${zeros} zero bytes follow it.`} The block is always 64 bytes, because that is what SHA-256 reads at a time.</p> },
      { title: "Make the inner key", region: "pads", figure: fig([["Key block", <HexRun key="b" bytes={t.block} tone="key" label="Key block" limit={16} />], ["Key block ⊕ 36", <HexRun key="i" bytes={t.ipadKey} tone="key" label="Inner key" />]]), text: <p>Every byte of the block is XORed with the fixed byte <code>0x36</code>. The zero bytes become <code>36</code>.</p> },
      { title: "First hash: the inner hash", region: "inner", figure: fig([["Inner key (64 bytes)", <HexRun key="x" bytes={t.ipadKey} tone="key" label="Inner key" limit={8} />], ["then the message", <HexRun key="y" bytes={msg} tone="data" label="Message" limit={8} />], ["Inner hash", <HexRun key="h" bytes={t.inner} tone="data" label="Inner hash" />]]), text: <p>SHA-256 runs over the {64 + msg.length} bytes of the inner key followed by the message. The result is 32 bytes.</p> },
      { title: "Make the outer key", region: "pads", figure: fig([["Key block ⊕ 5c", <HexRun key="o" bytes={t.opadKey} tone="key" label="Outer key" />]]), text: <p>Same idea with a second fixed byte, <code>0x5c</code>. The inner and outer keys differ in every byte.</p> },
      { title: "Second hash: the tag", region: "outer", figure: fig([["Inner hash", <HexRun key="h" bytes={t.inner} tone="data" label="Inner hash" />], ["Tag", <HexRun key="t" bytes={t.tag} tone="data" label="Tag" />]]), text: <p>SHA-256 runs over the outer key followed by the inner hash, which is 96 bytes. The 32 bytes that come out are the tag.</p> },
      { title: "The receiver checks", region: "verify", figure: fig([["Tag", <HexRun key="t" bytes={t.tag} tone="data" label="Tag" limit={16} />], ["The same key and message give", <HexRun key="t2" bytes={t.tag} tone="data" label="Recomputed tag" limit={16} />]]), text: <p>The receiver makes the tag again and compares all 32 bytes without stopping at the first difference. Equal means the message and key are the ones that were sealed.</p> },
    ]
  }, [key, msg, t])

  const naive = toHex(naiveTag(key, msg))
  const reset = () => { setKey(KEY_TEXT); setMsg(MESSAGE_TEXT) }
  const header = (
    <>
      <Field id="hm-st-key" label="Key (text)" value={keyText} onChange={setKey} />
      <Field id="hm-st-msg" label="Message (text)" value={msgText} onChange={setMsg} />
      <div className="hm-result sp-wide">
        <span className="u-cap">Tag</span>
        <output className="mono num" aria-label="Tag in hex">{tagHex}</output>
        <button type="button" className="u-link" onClick={reset} disabled={keyText === KEY_TEXT && msgText === MESSAGE_TEXT}>
          <ArrowCounterClockwise size={14} aria-hidden /> Reset to our example
        </button>
        <span className="u-cap hm-cmp">For comparison, SHA-256 of key then message is {naive.slice(0, 16)}… and differs from the tag in {bitDiff(t.tag, naiveTag(key, msg))} of 256 bits.</span>
      </div>
    </>
  )
  return <StepPlayer label="Build HMAC step by step" listings={listings} steps={steps} header={header} />
}
