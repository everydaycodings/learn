"use client"
// The hybrid listing on the generic step player: change Alice's throwaway number, and the six parts of the code light up in turn.
import { useId, useMemo, useState } from "react"
import type { CodeListing } from "@/lib/lesson-types"
import { BOB, FILE, HEADER, chunksOf, counterNonce, decap, deriveKey, encap, openFile, sealFile, text, toHex } from "@/lib/hybrid"
import { StepPlayer, type PlayerStep } from "../step-player"
import { Num, Run } from "./bytes"
import "./hy.css"

const clamp = (n: number) => Math.min(21, Math.max(1, Math.round(n) || 1))
const plain = chunksOf(FILE)

export function HybridStepper({ listings }: { listings: CodeListing[] }) {
  const uid = useId()
  const [e, setE] = useState(6)
  const steps: PlayerStep[] = useMemo(() => {
    const { enc, shared } = encap(BOB.pk, e)
    const bob = decap(enc, BOB.sk)
    const allowed = bob !== null
    const key = deriveKey(shared, enc, BOB.pk)
    const pkg = sealFile(BOB.pk, e, plain)
    const opened = openFile(BOB.sk, BOB.pk, pkg)
    const wrap = (n: React.ReactNode) => <div className="hy-fig">{n}</div>
    const flipped = { ...pkg, chunks: pkg.chunks.map((c, i) => (i === 0 ? c.map((x, k) => (k === 0 ? x ^ 1 : x)) : c)) }
    const verdicts = [
      ["edited chunk", openFile(BOB.sk, BOB.pk, flipped)],
      ["last chunk dropped", openFile(BOB.sk, BOB.pk, { ...pkg, chunks: pkg.chunks.slice(0, 2) })],
      ["every chunk removed", openFile(BOB.sk, BOB.pk, { ...pkg, chunks: pkg.chunks.slice(0, 0) })],
      ["chunks swapped", openFile(BOB.sk, BOB.pk, { ...pkg, chunks: [pkg.chunks[1], pkg.chunks[0], pkg.chunks[2]] })],
      ["enc 31 (not 8)", openFile(BOB.sk, BOB.pk, { ...pkg, enc: 31 })],
      ["wrong recipient (Carol)", openFile(7, 17, pkg)],
    ] as const
    return [
      {
        title: "capsule: a throwaway number and a shared number", region: "capsule",
        figure: wrap(<><div className="hy-nums"><Num label="Alice's throwaway e" value={e} tone="key" /><Num label="enc = 5^e mod 23" value={enc} /><Num label="Alice: Bob's number^e" value={shared} tone="key" /><Num label="Bob: enc^15" value={bob ?? "refused"} tone="key" /></div></>),
        text: <p>Alice keeps e = {e} and sends enc = {enc}. She raises Bob&apos;s public number {BOB.pk} to e and gets {shared}. {allowed ? `Bob raises enc to his private number ${BOB.sk} and gets ${bob}, the same number.` : `Bob refuses: ${enc} is 0, 1 or 22, which would give the same shared number whatever his secret is. Pick another e.`}</p>,
      },
      {
        title: "derive: a key that knows its capsule", region: "derive",
        figure: wrap(<><Run bytes={key} tone="key" label="The derived key" /><p className="u-cap">HKDF-SHA-256 of the shared number {shared}, with the label &ldquo;toy-hybrid v1&rdquo;, enc {enc} and Bob&apos;s number {BOB.pk} as context, cut to 16 bytes.</p></>),
        text: <p>The shared number is not a key. HKDF turns it into 16 bytes, and the label, enc and Bob&apos;s public number go in as context. Change e and the key changes completely.</p>,
      },
      {
        title: "nonce: a counter, safe because the key is new", region: "nonce",
        figure: wrap(<ul className="hy-chunks" aria-label="Nonces">{[0, 1, 2].map((i) => <li key={i}><small>chunk {i + 1}{i === 2 ? ", the last" : ""}</small><Run bytes={counterNonce(i, i === 2)} tone="data" label={`Nonce for chunk ${i + 1}`} /></li>)}</ul>),
        text: <p>Each chunk gets 12 bytes: seven zeros, its number in four bytes, then 1 only for the last chunk. A nonce must never repeat under one key. The counter cannot repeat inside this file, and the key is new for every package, so it cannot repeat across files either.</p>,
      },
      {
        title: "seal: lock every chunk", region: "seal",
        figure: wrap(<ul className="hy-chunks" aria-label="Locked chunks">{pkg.chunks.map((c, i) => <li key={i}><small>chunk {i + 1}: {text(plain[i])}</small><Run bytes={c} tone="lock" label={`Locked chunk ${i + 1}`} /></li>)}</ul>),
        text: <p>AES-128-GCM locks each chunk and adds a 16-byte tag. The file name &ldquo;{text(HEADER)}&rdquo; is the associated data: it stays readable but cannot be changed without failing the check. Chunk sizes are {plain.map((c) => c.length).join(", ")} bytes, and each locked chunk is 16 longer.</p>,
      },
      {
        title: "open: check everything, then release", region: "open",
        figure: wrap(opened.plain ? <><p className="hy-text">{text(opened.plain.flat())}</p><p className="u-cap">Bob rebuilt the key, checked all {pkg.chunks.length} tags, and only then returned the text.</p></> : <p className="u-verdict">{opened.verdict}</p>),
        text: <p>Bob decapsulates, derives the same key and opens each chunk with its own nonce, treating the chunk he got last as the last. If any chunk fails, he returns nothing.</p>,
      },
      {
        title: "attacks: six ways to go wrong", region: "attacks",
        figure: wrap(<table className="hy-table"><caption className="sr-only">What Bob does with each changed package</caption><thead><tr><th scope="col">Change</th><th scope="col">Result</th></tr></thead><tbody>{verdicts.map(([n, r]) => <tr key={n}><td>{n}</td><td>{r.plain ? "accepted" : r.verdict}</td></tr>)}</tbody></table>),
        text: <p>Each change is caught, each for its own reason: a changed bit fails the tag, a cut-off end fails because chunk 2 was not sealed as the last, a package with no chunks is refused at once, swapped chunks fail because the counter is in the nonce, a value that is not allowed is refused before any key is made, and Carol gets a different key. {toHex(key).slice(0, 8)} is the start of this run&apos;s key.</p>,
      },
    ]
  }, [e])
  const header = (
    <div className="u-field">
      <label htmlFor={`${uid}-e`}>Alice&apos;s throwaway number e (1 to 21)</label>
      <input id={`${uid}-e`} type="number" min={1} max={21} value={e} onChange={(ev) => setE(clamp(+ev.target.value))} />
    </div>
  )
  return <StepPlayer label="Run the hybrid package step by step" listings={listings} steps={steps} header={header} checkedLabel="Run here: enc=8, both sides get 2, three locked chunks, opened, and six changed packages refused" />
}
