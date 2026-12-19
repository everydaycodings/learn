"use client"

import { useState } from "react"

const bitsOf = (n: number) => Array.from({ length: 8 }, (_, i) => (n >> (7 - i)) & 1)
const hex2 = (n: number) => n.toString(16).toUpperCase().padStart(2, "0")
const bin8 = (n: number) => bitsOf(n).join("")

/** Eight bits, most significant first: buttons when `set` is given, plain cells otherwise. `worth` shows each place value. */
function Bits({ value, set, label, worth, bits = bitsOf(value), offset = 0 }: { value: number; set?: (n: number) => void; label?: string; worth?: boolean; bits?: number[]; offset?: number }) {
  return (
    <div className="pf-bits" role={set ? "group" : undefined} aria-label={set ? label : undefined}>
      {bits.map((b, i) => {
        const w = 128 >> (i + offset)
        const inner = <>{worth && <small>{w}</small>}{b}</>
        return set ? (
          <button key={i} type="button" className="pf-bit" aria-pressed={b === 1} aria-label={`${label}, bit worth ${w}`} onClick={() => set(value ^ w)}>{inner}</button>
        ) : (
          <span key={i} className="pf-bit is-static" data-on={b || undefined}>{inner}</span>
        )
      })}
    </div>
  )
}

/** Primer 1: click the switches, read the number and the letter. */
export function BitsFigure() {
  const [n, setN] = useState(65)
  const on = bitsOf(n).map((b, i) => (b ? 128 >> i : 0)).filter(Boolean)
  const ch = n >= 33 && n <= 126 ? String.fromCharCode(n) : null
  return (
    <figure className="pf" role="group" aria-label="Eight switches make one number">
      <Bits value={n} set={setN} label="Switch" worth />
      <p className="pf-val" aria-live="polite">
        {on.length ? on.join(" + ") : "0"} = <strong>{n}</strong>
        {ch ? <>, which is the letter <strong>{ch}</strong></> : null}
      </p>
      <figcaption className="pf-cap">Each switch is worth double the one to its right. Switches that are on add their worth. Start: 65, the letter A.</figcaption>
    </figure>
  )
}

/** Primer 2: one byte, two nibbles, two hex digits. Edit the switches or type the hex. */
export function HexFigure() {
  const [n, setN] = useState(0x4f)
  const [text, setText] = useState<string | null>(null)
  const draft = text ?? hex2(n)
  const bad = !/^[0-9a-f]{1,2}$/i.test(draft)
  const set = (v: number) => { setText(null); setN(v) }
  const bits = bitsOf(n)
  return (
    <figure className="pf" role="group" aria-label="One byte as two hex digits">
      <div className="pf-nibbles">
        {[0, 1].map((h) => (
          <div key={h}>
            <span>{h ? "Right nibble" : "Left nibble"}</span>
            <Bits value={n} set={set} label={h ? "Right nibble" : "Left nibble"} bits={bits.slice(h * 4, h * 4 + 4)} offset={h * 4} />
            <span className="pf-hexdigit" aria-hidden>{(h ? n & 15 : n >> 4).toString(16).toUpperCase()}</span>
          </div>
        ))}
      </div>
      <p className="pf-val"><code>0x{hex2(n)}</code> = <code>{bin8(n).slice(0, 4)} {bin8(n).slice(4)}</code> = <strong>{n}</strong></p>
      <div className="pf-field">
        <label htmlFor="pf-hex">Or type two hex digits</label>
        <input id="pf-hex" value={draft} maxLength={2} autoComplete="off" spellCheck={false} aria-invalid={bad} aria-describedby={bad ? "pf-hex-err" : undefined}
          onChange={(e) => { setText(e.target.value); if (/^[0-9a-f]{1,2}$/i.test(e.target.value)) setN(parseInt(e.target.value, 16)) }} onBlur={() => setText(null)} />
        {bad && <p className="pf-err" id="pf-hex-err">Use the digits 0 to 9 and A to F.</p>}
      </div>
      <figcaption className="pf-cap">Four switches have 16 possible settings, and one hex digit has 16 possible values. So a byte is always exactly two digits.</figcaption>
    </figure>
  )
}

/** Primer 3: two bytes XORed bit by bit, then the key applied again. */
export function XorFigure() {
  const [a, setA] = useState(65)
  const [k, setK] = useState(42)
  const [again, setAgain] = useState(false)
  const x = a ^ k
  return (
    <figure className="pf" role="group" aria-label="Two bytes combined with XOR">
      <div className="pf-row"><b>Value, {a}</b><Bits value={a} set={setA} label="Value" /></div>
      <div className="pf-row pf-key"><b>Key, {k}</b><Bits value={k} set={setK} label="Key" /></div>
      <div className="pf-row"><b>Value XOR key, {x}</b><Bits value={x} /></div>
      <button type="button" className="pf-act" aria-pressed={again} onClick={() => setAgain(!again)}>Apply the key again</button>
      {again && (
        <div className="pf-row">
          <b>Result XOR key, {x ^ k}</b>
          <Bits value={x ^ k} />
          {(x ^ k) === a && <p className="pf-val">The original value is back.</p>}
        </div>
      )}
      <figcaption className="pf-cap">A result bit is 1 only where the two bits above it differ.</figcaption>
    </figure>
  )
}
