"use client"
// Encrypt-then-MAC on the generic step player: a message and a header you can change, and the values each step produces.
import { useMemo, useState } from "react"
import { ArrowCounterClockwise } from "@phosphor-icons/react"
import { ENC_KEY, HEADER_TEXT, MAC_KEY, MESSAGE_TEXT, NONCE, be64, fromText, hmacSha256, macInput, open, seal, text, toHex } from "@/lib/aead"
import type { CodeListing } from "@/lib/lesson-types"
import { StepPlayer, type PlayerStep } from "../step-player"
import { Run } from "./bytes"
import "./ae.css"

const Field = ({ id, label, value, max, onChange }: { id: string; label: string; value: string; max: number; onChange: (v: string) => void }) => (
  <div className="u-field">
    <label htmlFor={id}>{label}</label>
    <input id={id} className="mono" value={value} maxLength={max} onChange={(e) => onChange(e.target.value)} spellCheck={false} autoComplete="off" />
  </div>
)

export function EtmStepper({ listings }: { listings: CodeListing[] }) {
  const [msg, setMsg] = useState(MESSAGE_TEXT)
  const [head, setHead] = useState(HEADER_TEXT)
  const pt = useMemo(() => fromText(msg), [msg])
  const header = useMemo(() => fromText(head), [head])
  const s = useMemo(() => seal("etm", pt, header), [pt, header])
  const bad = useMemo(() => ({ ...s, ct: s.ct.map((v, i) => (i === 0 ? v ^ 1 : v)) }), [s])
  const input = macInput(header, NONCE, s.ct)
  const reject = open("etm", bad)

  const steps: PlayerStep[] = useMemo(() => {
    const fig = (rows: [string, React.ReactNode][]) => (
      <div className="ae-fig">
        {rows.map(([label, node]) => <div key={label} className="ae-row"><span>{label}</span>{node}</div>)}
      </div>
    )
    return [
      { title: "Two keys and a nonce", region: "key", figure: fig([["Encryption key", <Run key="e" bytes={ENC_KEY} tone="key" label="Encryption key" />], ["MAC key", <Run key="m" bytes={MAC_KEY} tone="key" label="MAC key" />], ["Nonce", <Run key="n" bytes={NONCE} tone="data" label="Nonce" />]]), text: <p>Encryption and sealing each get their own key. The nonce is 12 bytes that must be new for every message. Here it is fixed, so the numbers can be checked.</p> },
      { title: "Encrypt", region: "seal", figure: fig([["Plaintext", <Run key="p" bytes={pt} tone="data" label="Plaintext" />], ["Ciphertext", <Run key="c" bytes={s.ct} tone="lock" label="Ciphertext" />]]), text: <p>AES in counter mode makes a keystream from the key and nonce and XORs it with the {pt.length} message bytes. The ciphertext is the same length.</p> },
      { title: "Choose what the tag covers", region: "cover", figure: fig([["Header (" + header.length + " bytes)", <Run key="h" bytes={header} tone="data" label="Header" />], ["Nonce (12 bytes)", <Run key="n" bytes={NONCE} tone="data" label="Nonce" />], ["Ciphertext (" + s.ct.length + " bytes)", <Run key="c" bytes={s.ct} tone="lock" label="Ciphertext" />], ["Two lengths (8 bytes each)", <Run key="l" bytes={[...be64(header.length), ...be64(s.ct.length)]} tone="faint" label="Lengths" />]]), text: <p>The tag is computed over all of this, in this order: {input.length} bytes. The header and the nonce travel in the open, but the tag makes them impossible to change. The lengths pin down where one part ends and the next begins.</p> },
      { title: "Make the tag", region: "seal", figure: fig([["Tag, HMAC-SHA-256 of those bytes", <Run key="t" bytes={s.tag} tone="key" label="Tag" />]]), text: <p>HMAC with the MAC key gives 32 bytes. Without the key nobody can make a tag that fits.</p> },
      { title: "Send everything", region: "seal", figure: fig([["Header", <Run key="h" bytes={header} tone="data" label="Header" />], ["Nonce", <Run key="n" bytes={NONCE} tone="data" label="Nonce" />], ["Ciphertext", <Run key="c" bytes={s.ct} tone="lock" label="Ciphertext" />], ["Tag", <Run key="t" bytes={s.tag} tone="key" label="Tag" limit={16} />]]), text: <p>Four pieces go out. Only the ciphertext is hidden. The receiver holds both keys.</p> },
      { title: "The receiver checks the tag first", region: "open", figure: fig([["Tag that arrived", <Run key="a" bytes={s.tag} tone="key" label="Tag that arrived" limit={16} />], ["Tag the receiver makes", <Run key="b" bytes={s.tag} tone="key" label="Tag the receiver makes" limit={16} />]]), text: <p>The receiver builds the same {input.length} bytes from what arrived and computes the tag. The two are compared in a way that takes the same time wherever they differ. Equal means nobody changed any part.</p> },
      { title: "Then decrypt", region: "open", figure: fig([["Ciphertext", <Run key="c" bytes={s.ct} tone="lock" label="Ciphertext" />], ["Plaintext", <Run key="p" bytes={open("etm", s).plaintext ?? []} tone="data" label="Plaintext" />]]), text: <p>Only now does the cipher run. The same XOR with the same keystream gives back <code>{text(pt)}</code>.</p> },
      { title: "A changed byte", region: "tamper", figure: fig([["Ciphertext, first byte changed", <Run key="c" bytes={bad.ct} tone="lock" label="Changed ciphertext" mark={(i) => i === 0} />], ["Tag the receiver makes", <Run key="t" bytes={hmacSha256(MAC_KEY, macInput(bad.header, bad.iv, bad.ct))} tone="key" label="Tag the receiver makes" limit={16} />]]), text: <p>One bit of the first ciphertext byte is flipped. The receiver&apos;s tag comes out different from the one that arrived, so the answer is {reject.reason} and the cipher never runs. The same happens for a changed header or nonce.</p> },
    ]
  }, [pt, header, s, bad, input.length, reject.reason])

  const reset = () => { setMsg(MESSAGE_TEXT); setHead(HEADER_TEXT) }
  const head2 = (
    <>
      <Field id="ae-st-msg" label="Message (text)" value={msg} max={32} onChange={setMsg} />
      <Field id="ae-st-head" label="Header (text)" value={head} max={24} onChange={setHead} />
      <p className="u-cap sp-wide">
        Tag: <output className="mono" aria-label="Tag in hex">{toHex(s.tag)}</output>{" "}
        <button type="button" className="u-link" onClick={reset} disabled={msg === MESSAGE_TEXT && head === HEADER_TEXT}><ArrowCounterClockwise size={14} aria-hidden /> Reset to our example</button>
      </p>
    </>
  )
  return <StepPlayer label="Encrypt-then-MAC step by step" checkedLabel="Run here: the same bytes in all five languages" listings={listings} steps={steps} header={head2} />
}
