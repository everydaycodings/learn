"use client"
// Level 1: build the package for the running file, open it as Bob and as Carol, then change the file size and see which part grows.
import { useId, useState } from "react"
import { ALICE_E, BOB, FILE, FILE_TEXT, chunksOf, encap, openFile, oaepMax, packageSizes, rsaBlocksNeeded, sealFile } from "@/lib/hybrid"
import { modPow } from "@/lib/dh"
import { Num, Run, Verdict } from "./bytes"
import "./hy.css"

const CAROL = { sk: 7, pk: modPow(5, 7, 23) }
const SIZES = [
  { id: "29", bytes: 29, label: "29 bytes (our file)" },
  { id: "190", bytes: 190, label: "190 bytes" },
  { id: "1k", bytes: 1_000, label: "1 KB" },
  { id: "1m", bytes: 1_000_000, label: "1 MB" },
  { id: "1g", bytes: 1_000_000_000, label: "1 GB" },
]
const WAYS = [
  { id: "dh", label: "Throwaway key pair (X25519)" },
  { id: "rsa", label: "Random key wrapped by RSA-2048" },
] as const
const fmt = (n: number) => n.toLocaleString("en-US")
const pkg = sealFile(BOB.pk, ALICE_E, chunksOf(FILE))

export function PackageFigure() {
  const uid = useId()
  const [built, setBuilt] = useState(false)
  const [who, setWho] = useState<"bob" | "carol" | null>(null)
  const [size, setSize] = useState("29")
  const [way, setWay] = useState<"dh" | "rsa">("dh")
  const bytes = SIZES.find((s) => s.id === size)!.bytes
  const parts = packageSizes(bytes, way)
  const total = parts.sealedKey + parts.locked
  const result = who === "bob" ? openFile(BOB.sk, BOB.pk, pkg) : who === "carol" ? openFile(CAROL.sk, CAROL.pk, pkg) : null
  const blocks = rsaBlocksNeeded(bytes)

  return (
    <section className="hy-fig u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Build a package for Bob and open it</p>
      <div className="hy-btns">
        <button type="button" className="u-btn" onClick={() => { setBuilt(true); setWho(null) }}>Lock the file for Bob</button>
        <button type="button" className="u-btn-quiet" disabled={!built} onClick={() => setWho("bob")}>Open it as Bob</button>
        <button type="button" className="u-btn-quiet" disabled={!built} onClick={() => setWho("carol")}>Open it as Carol</button>
      </div>
      <div aria-live="polite" className="hy-fig">
        {!built ? <p className="u-cap">The file is the line &ldquo;{FILE_TEXT}&rdquo; ({FILE.length} bytes). Bob&apos;s public number is {BOB.pk}. Press the first button.</p> : (
          <div className="hy-wire">
            <span className="u-cap">The package on the wire: one small capsule, then the locked file</span>
            <div className="hy-nums"><Num label="capsule (enc)" value={encap(BOB.pk, ALICE_E).enc} /></div>
            <ul className="hy-chunks" aria-label="The locked chunks">
              {pkg.chunks.map((c, i) => <li key={i}><small>chunk {i + 1}</small><Run bytes={c} tone="lock" label={`Locked chunk ${i + 1}`} /></li>)}
            </ul>
          </div>
        )}
        {result && (
          result.plain
            ? <Verdict ok>Bob (private number {BOB.sk}) rebuilds the key from the capsule and reads: &ldquo;{String.fromCharCode(...result.plain.flat())}&rdquo;</Verdict>
            : <Verdict ok={false}>Carol (private number {CAROL.sk}) gets a different key from the same capsule, so the first chunk fails its check. She sees nothing.</Verdict>
        )}
      </div>

      <div className="hy-cols">
        <fieldset className="hy-seg">
          <legend>How big is the file?</legend>
          {SIZES.map((s) => (
            <label key={s.id}><input type="radio" name={`${uid}-size`} checked={size === s.id} onChange={() => setSize(s.id)} />{s.label}</label>
          ))}
        </fieldset>
        <fieldset className="hy-seg">
          <legend>How is the fresh key agreed?</legend>
          {WAYS.map((w) => (
            <label key={w.id}><input type="radio" name={`${uid}-way`} checked={way === w.id} onChange={() => setWay(w.id)} />{w.label}</label>
          ))}
        </fieldset>
      </div>
      <div className="hy-bar" role="img" aria-label={`Package of ${fmt(total)} bytes: ${fmt(parts.sealedKey)} bytes of sealed key and ${fmt(parts.locked)} bytes of locked file`}>
        <span className="is-key" style={{ flexBasis: `${Math.max(0, (parts.sealedKey / total) * 100)}%`, flexGrow: 0 }} />
        <span className="is-file" />
      </div>
      <ul className="hy-legend" aria-hidden>
        <li style={{ ["--c" as string]: "var(--blue)" }}>sealed key (public data)</li>
        <li style={{ ["--c" as string]: "var(--red)" }}>locked file</li>
      </ul>
      <div className="u-stats" role="status" aria-live="polite">
        <p><b>{fmt(parts.sealedKey)} bytes</b><span>sealed key: {way === "rsa" ? "one RSA-2048 block" : "the throwaway public key"}. It does not change with the file.</span></p>
        <p><b>{fmt(parts.locked)} bytes</b><span>locked file, if locked in one piece: the file plus one 16-byte check tag. This part grows.</span></p>
        <p><b>1</b><span>public-key operations to lock it. RSA alone would need {fmt(blocks)} block{blocks === 1 ? "" : "s"}, each holding at most {oaepMax(256, 32)} bytes.</span></p>
      </div>
    </section>
  )
}
