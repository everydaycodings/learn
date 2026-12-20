"use client"
// How long an output can be: blocks, the cut, the limit of 255 blocks, and that a short output is the start of a long one.
import { useId, useMemo, useState } from "react"
import { LABELS, MAX_LEN, SALT, SECRET, blocksNeeded, expand, extract, fromText } from "@/lib/kdf"
import { KdRun } from "./run"
import "./kd.css"

const PRK = extract(SALT, SECRET)
const INFO = fromText(LABELS.c2s)
const SHOW_MAX = 300 // bytes are computed and shown up to here
const FULL = expand(PRK, INFO, SHOW_MAX)

export function StretchLab() {
  const uid = useId()
  const [len, setLen] = useState(32)
  const blocks = blocksNeeded(len)
  const refused = blocks < 0
  const okm = useMemo(() => (len <= SHOW_MAX ? FULL.slice(0, len) : null), [len])
  const set = (n: number) => setLen(Math.min(MAX_LEN + 1, Math.max(1, Math.floor(n) || 1)))
  const verdict = refused
    ? `Refused: ${len} bytes would need ${Math.ceil(len / 32)} blocks, and the counter in Expand is one byte, so there are at most 255 blocks (${MAX_LEN} bytes).`
    : `${len} bytes need ${blocks} HMAC call${blocks === 1 ? "" : "s"}. The last block is cut to fit${len % 32 === 0 ? " (here it fits exactly)" : `: only ${len % 32} of its 32 bytes are kept`}.`
  return (
    <section className="kd-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Ask Expand for more or fewer bytes</p>
      <div className="u-field">
        <label htmlFor={`${uid}-r`}>Bytes to ask for: {len}</label>
        <input id={`${uid}-r`} className="u-range" type="range" min={1} max={SHOW_MAX} value={Math.min(len, SHOW_MAX)} onChange={(e) => set(+e.target.value)} aria-valuetext={`${len} bytes`} />
      </div>
      <div className="kd-btns">
        <button type="button" className="u-btn-quiet" onClick={() => set(32)}>32 bytes</button>
        <button type="button" className="u-btn-quiet" onClick={() => set(MAX_LEN)}>{MAX_LEN} bytes, the most</button>
        <button type="button" className="u-btn-quiet" onClick={() => set(MAX_LEN + 1)}>{MAX_LEN + 1} bytes, one too many</button>
      </div>
      <div className="kd-row">
        <span>{okm ? `The first ${Math.min(len, 24)} bytes of the ${len}-byte output` : refused ? "Nothing is produced" : "Too long to show here"}</span>
        {okm && <KdRun bytes={okm} tone="key" label={`${len}-byte output`} limit={24} />}
      </div>
      {okm && len !== 32 && (
        <div className="kd-row">
          <span>The first {Math.min(len, 24, 32)} bytes of the 32-byte output</span>
          <KdRun bytes={FULL.slice(0, 32)} tone="key" label="32-byte output" limit={Math.min(len, 24, 32)} />
        </div>
      )}
      <p className="u-verdict" role="status" aria-live="polite">{verdict}</p>
      {okm && len !== 32 && <p className="u-cap">The bytes at the start are the same whatever length you ask for: a shorter output is the beginning of a longer one. That has a consequence, and level 4 shows it.</p>}
    </section>
  )
}
