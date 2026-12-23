"use client"
// Hands-on pattern lab (level 1), the chain-mistake lab and the equal-blocks lab (level 4).
import { useId, useMemo, useState } from "react"
import { CheckCircle, XCircle } from "@phosphor-icons/react"
import { CONST_IV, KEY, LAB, LAB_ENCRYPTED, LONG, VIDEO_PATTERN, blockMap, cbcsRuns, cbcsSample, text, toHex, ascii, type Chain } from "@/lib/cbcs"
import { BlockBar, BlockLegend } from "./parts"
import "./cbcs.css"

const SIZE = LONG.body.length
const WHOLE = Math.floor(SIZE / 16)

export function PatternLab() {
  const uid = useId()
  const [crypt, setCrypt] = useState(1)
  const [skip, setSkip] = useState(9)
  const pattern = { crypt, skip }
  const map = blockMap(SIZE, pattern)
  const n = map.filter(Boolean).length
  const pct = ((100 * n * 16) / SIZE).toFixed(1)
  const shown = useMemo(() => {
    const chunks: { t: string; locked: boolean }[] = []
    for (let i = 0; i <= WHOLE; i++) {
      const body = text(LONG.body.slice(16 * i, 16 * i + 16))
      chunks.push({ t: map[i] ? "▒".repeat(16) : body, locked: !!map[i] })
    }
    return chunks
  }, [map])
  const preset = (c: number, s: number) => () => { setCrypt(c); setSkip(s) }
  return (
    <section className="cs-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Choose a pattern and see which blocks are encrypted</p>
      <div className="cs-ctl">
        <div className="u-field">
          <label htmlFor={`${uid}-c`}>Blocks encrypted in a row (crypt_byte_block): {crypt}</label>
          <input id={`${uid}-c`} className="u-range" type="range" min={1} max={10} value={crypt} onChange={(e) => setCrypt(+e.target.value)} />
        </div>
        <div className="u-field">
          <label htmlFor={`${uid}-s`}>Blocks left clear after them (skip_byte_block): {skip}</label>
          <input id={`${uid}-s`} className="u-range" type="range" min={0} max={15} value={skip} onChange={(e) => setSkip(+e.target.value)} />
        </div>
      </div>
      <div className="cs-presets">
        <button type="button" className="u-btn-quiet" onClick={preset(1, 9)}>1:9, the usual video pattern</button>
        <button type="button" className="u-btn-quiet" onClick={preset(2, 3)}>2:3</button>
        <button type="button" className="u-btn-quiet" onClick={preset(10, 0)}>10:0, everything</button>
      </div>
      <BlockBar size={SIZE} pattern={pattern} state="locked" label={`Pattern ${crypt}:${skip}: ${n} of ${WHOLE} whole blocks encrypted`} />
      <BlockLegend state="locked" />
      <p className="cs-text mono" aria-label="What someone without the key reads in the payload">
        {shown.map((c, i) => <span key={i} className={c.locked ? "is-locked" : undefined}>{c.t}</span>)}
      </p>
      <p className="cs-res" role="status">
        Pattern {crypt}:{skip}: <b>{n} of {WHOLE}</b> whole blocks are encrypted, {n * 16} of the {SIZE} payload bytes ({pct}%). The {SIZE % 16} bytes after the last whole block are always clear. Counter mode (cenc) would work on all {Math.ceil(SIZE / 16)} blocks.
      </p>
    </section>
  )
}

const MODES: { id: Chain; label: string }[] = [
  { id: "per-subsample", label: "Restart at the IV in every subsample (correct)" },
  { id: "never-restart", label: "Never restart: carry the chain from one subsample into the next" },
  { id: "per-run", label: "Restart at the IV for every encrypted block (run)" },
]

export function BreakLab() {
  const uid = useId()
  const [mode, setMode] = useState<Chain>("never-restart")
  const out = cbcsSample(LAB_ENCRYPTED, KEY, CONST_IV, LAB.subsamples, VIDEO_PATTERN, "decrypt", mode)
  const rows = useMemo(() => {
    const starts = LAB.subsamples.map((_, k) => LAB.subsamples.slice(0, k).reduce((a, s) => a + s.clear + s.prot, 0) + LAB.subsamples[k].clear)
    return LAB.subsamples.map((s, k) => {
      const o = starts[k]
      const runs = cbcsRuns(s.prot, VIDEO_PATTERN).map(([a, b]) => ({ at: a / 16, ok: toHex(out.slice(o + a, o + b)) === toHex(LAB.bytes.slice(o + a, o + b)), t: text(out.slice(o + a, o + b)), hex: toHex(out.slice(o + a, o + a + 8)) }))
      return { k, size: s.prot, runs }
    })
  }, [out])
  const all = rows.flatMap((r) => r.runs)
  const good = all.filter((r) => r.ok).length
  return (
    <section className="cs-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Break the CBC chain</p>
      <div className="u-field">
        <label htmlFor={`${uid}-m`}>How the decryptor chains the blocks</label>
        <select id={`${uid}-m`} value={mode} onChange={(e) => setMode(e.target.value as Chain)}>{MODES.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</select>
      </div>
      <ul className="cs-nals" aria-label="Each encrypted block of the two NAL units, decrypted">
        {rows.map((r) => (
          <li key={r.k}>
            <span className="u-cap">NAL unit {r.k}: {r.size} payload bytes, encrypted blocks {r.runs.map((x) => x.at).join(", ")}</span>
            {r.runs.map((x) => <span key={x.at} className="mono">block {x.at}: {x.ok ? `ok, “${x.t}”` : `wrong, ${x.hex}…`}</span>)}
          </li>
        ))}
      </ul>
      <p className="cs-res" role="status">
        {good === all.length ? <CheckCircle size={20} weight="fill" aria-hidden /> : <XCircle size={20} weight="fill" aria-hidden />}{" "}
        <b>{good} of {all.length}</b> encrypted blocks decrypt correctly.{" "}
        {mode === "per-subsample" && "Every chain starts at the IV, as cbcs says."}
        {mode === "never-restart" && "Only the first block of the second NAL unit is wrong: CBC decryption needs just a block and the one before it, so a bad starting value spoils one block."}
        {mode === "per-run" && "Only the first block of each NAL unit is right. Every later run was chained to the IV, but it should have been chained to the ciphertext of the run before it."}
      </p>
    </section>
  )
}

const pad16 = (s: string) => ascii(s.padEnd(16, " ").slice(0, 16))
export function LeakLab() {
  const uid = useId()
  const [a, setA] = useState("the lamp turns s")
  const [b, setB] = useState("the lamp turns s")
  const [perSample, setPerSample] = useState(false)
  const ivB = perSample ? CONST_IV.map((x) => x ^ 0xff) : CONST_IV
  const enc = (s: string, iv: number[]) => cbcsSample(pad16(s), KEY, iv, [{ clear: 0, prot: 16 }], VIDEO_PATTERN, "encrypt")
  const ca = enc(a, CONST_IV), cb = enc(b, ivB)
  const same = toHex(ca) === toHex(cb)
  const equalText = toHex(pad16(a)) === toHex(pad16(b))
  return (
    <section className="cs-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Equal first blocks in two subsamples</p>
      <div className="cs-ctl">
        <div className="u-field"><label htmlFor={`${uid}-a`}>First 16 bytes of subsample A</label><input id={`${uid}-a`} className="mono" value={a} maxLength={16} onChange={(e) => setA(e.target.value)} /></div>
        <div className="u-field"><label htmlFor={`${uid}-b`}>First 16 bytes of subsample B</label><input id={`${uid}-b`} className="mono" value={b} maxLength={16} onChange={(e) => setB(e.target.value)} /></div>
      </div>
      <label className="u-toggle"><input type="checkbox" checked={perSample} onChange={(e) => setPerSample(e.target.checked)} /> Subsample B has its own 16-byte IV (per-sample IVs) instead of the constant one</label>
      <div className="cs-stp">
        <p><span className="cs-stp-l">A encrypted</span><span className="mono">{toHex(ca)}</span></p>
        <p><span className="cs-stp-l">B encrypted</span><span className="mono">{toHex(cb)}</span></p>
      </div>
      <p className="cs-res" role="status">
        {same ? <XCircle size={20} weight="fill" aria-hidden /> : <CheckCircle size={20} weight="fill" aria-hidden />}{" "}
        {same ? "The two encrypted blocks are equal. Anyone can see that the two subsamples start with the same 16 bytes, without the key." : equalText ? "Same text, different encrypted blocks: the two chains start at different IVs, so equal text is hidden." : "Different text gives different encrypted blocks."}
      </p>
    </section>
  )
}
