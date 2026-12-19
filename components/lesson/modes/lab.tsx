"use client"
// Tamper lab: flip one bit of the ciphertext and see what comes out of decryption in each mode.
import { useId, useMemo, useState } from "react"
import { ShieldWarning } from "@phosphor-icons/react"
import { DEMO, blocks, cbc, cbcDecrypt, ctr, ecb, ecbDecrypt, gcm, gcmOpen, pad, type Bytes } from "@/lib/modes"

type Mode = "ecb" | "cbc" | "ctr" | "gcm"
const MODES: Mode[] = ["ecb", "cbc", "ctr", "gcm"]
const NAME: Record<Mode, string> = { ecb: "ECB", cbc: "CBC", ctr: "CTR", gcm: "GCM" }
const LEAD: Record<Mode, string> = {
  ecb: "Each block is decrypted alone, so the damaged block comes out as noise and nothing else changes.",
  cbc: "The damaged block comes out as noise, and the same bit is flipped in the block after it, because decryption XORs in the previous ciphertext.",
  ctr: "The keystream is XORed in bit for bit, so the bit you flipped is the only bit that changes.",
  gcm: "The tag no longer matches, so decryption refuses and hands back nothing, not even the untouched parts.",
}
const MSG = [..."PAY 100 TO ALICEFOR LUNCH SPLIT"].map((c) => c.charCodeAt(0)) // 31 bytes: CTR and GCM keep that length, ECB and CBC pad to 32
const bits = (n: number) => n.toString(2).replace(/0/g, "").length
const hx = (n: number) => n.toString(16).padStart(2, "0")
const ch = (b: number) => (b >= 32 && b < 127 ? String.fromCharCode(b) : "·")

export function TamperLab() {
  const uid = useId()
  const [mode, setMode] = useState<Mode>("ctr")
  const [byte, setByte] = useState(4)
  const [bit, setBit] = useState(3)

  const sealed = useMemo(() => {
    const p = pad(MSG), g = gcm(MSG, DEMO.key, DEMO.nonce)
    return {
      ecb: { ct: ecb(p, DEMO.key), pt: p, open: (c: Bytes) => ecbDecrypt(c, DEMO.key) },
      cbc: { ct: cbc(p, DEMO.key, DEMO.iv), pt: p, open: (c: Bytes) => cbcDecrypt(c, DEMO.key, DEMO.iv) },
      ctr: { ct: ctr(MSG, DEMO.key, DEMO.nonce), pt: MSG, open: (c: Bytes) => ctr(c, DEMO.key, DEMO.nonce) },
      gcm: { ct: g.ct, pt: MSG, open: (c: Bytes) => gcmOpen(c, g.tag, DEMO.key, DEMO.nonce), tag: g.tag },
    }
  }, [])

  const s = sealed[mode], n = s.ct.length, i = Math.min(byte, n - 1), mask = 1 << bit
  const out = useMemo(() => s.open(s.ct.map((v, k) => (k === i ? v ^ mask : v))), [s, i, mask])
  const diff = out ? out.map((v, k) => v ^ s.pt[k]) : []
  const changed = diff.filter(Boolean).length
  const flipped = diff.reduce((a, v) => a + bits(v), 0)
  const perBlock = blocks(diff).map((d, k) => ({ k, bytes: d.filter(Boolean).length, bits: d.reduce((a, v) => a + bits(v), 0) })).filter((b) => b.bits)

  return (
    <section className="u-panel md-lab" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Tamper lab</p>

      <div role="group" aria-label="Mode" className="md-modes">
        {MODES.map((m) => (
          <button key={m} type="button" className="u-btn-quiet" aria-pressed={mode === m} onClick={() => setMode(m)}>{NAME[m]}</button>
        ))}
      </div>

      <div className="md-sliders">
        <div className="u-field">
          <label htmlFor={`${uid}-b`}>Ciphertext byte: {i} (<span className="mono">{hx(s.ct[i])}</span>)</label>
          <input id={`${uid}-b`} className="u-range" type="range" min={0} max={n - 1} value={i} onChange={(e) => setByte(+e.target.value)} />
        </div>
        <div className="u-field">
          <label htmlFor={`${uid}-t`}>Bit to flip: {bit} (XOR <span className="mono">{hx(mask)}</span>)</label>
          <input id={`${uid}-t`} className="u-range" type="range" min={0} max={7} value={bit} onChange={(e) => setBit(+e.target.value)} />
        </div>
      </div>
      <button type="button" className="u-link" onClick={() => { setMode("ctr"); setByte(4); setBit(3) }}>Set it to the CTR attack: byte 4, bit 3</button>

      <div className="md-grid" role="group" aria-label={`Ciphertext, ${n} bytes, byte ${i} selected`}>
        {s.ct.map((v, k) => <span key={k} className={`mono${k === i ? " is-sel" : ""}`}>{hx(v)}</span>)}
      </div>
      {mode === "gcm" && <p className="u-cap mono md-all">tag {sealed.gcm.tag.map(hx).join("")}</p>}

      <div className="md-result" role="status" aria-live="polite">
        {out ? (
          <>
            <p className="u-cap">After decryption{mode === "ecb" || mode === "cbc" ? ", with the padding byte last" : ""}:</p>
            <div className="md-grid md-text" role="img" aria-label={`Decrypted text: ${String.fromCharCode(...out.map((b) => (b >= 32 && b < 127 ? b : 63)))}`}>
              {out.map((v, k) => <span key={k} className={`mono${diff[k] ? " is-diff" : ""}`} aria-hidden>{ch(v)}</span>)}
            </div>
            <div className="u-stats">
              <p><b>{changed}</b><span>{changed === 1 ? "byte" : "bytes"} changed</span></p>
              <p><b>{flipped}</b><span>{flipped === 1 ? "bit" : "bits"} changed</span></p>
              <p><b>{perBlock.length}</b><span>{perBlock.length === 1 ? "block" : "blocks"} touched</span></p>
            </div>
          </>
        ) : (
          <p className="md-reject"><ShieldWarning size={22} weight="fill" aria-hidden /> Rejected: the tag does not match. No plaintext is released.</p>
        )}
        <p className="u-verdict">{LEAD[mode]}{out && perBlock.length > 1 ? ` Here: ${perBlock.map((b) => `block ${b.k + 1} has ${b.bits} bit${b.bits === 1 ? "" : "s"} wrong`).join(", ")}.` : ""}</p>
      </div>
    </section>
  )
}
