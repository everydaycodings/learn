"use client"
// Level 4: break it. Three attacks on the running example: swap Bob's public key in transit, reuse the throwaway number, cut off the last chunk.
import { useId, useState } from "react"
import { ALICE_E, BOB, FILE, HEADER, chunksOf, fromText, openFile, sealFile, text } from "@/lib/hybrid"
import { modPow } from "@/lib/dh"
import { Num, Run, Verdict } from "./bytes"
import "./hy.css"

const MALLORY = { sk: 3, pk: modPow(5, 3, 23) }
const SECOND = fromText("Truth is beauty, beauty truth")
const plain = chunksOf(FILE)
const ATTACKS = [
  { id: "swap", label: "Swap Bob's key in transit" },
  { id: "reuse", label: "Reuse the throwaway number" },
  { id: "cut", label: "Cut off the last chunk" },
] as const
type Attack = (typeof ATTACKS)[number]["id"]
const xor = (a: number[], b: number[]) => a.map((v, i) => v ^ b[i])

function Swap() {
  const [swapped, setSwapped] = useState(false)
  const pkUsed = swapped ? MALLORY.pk : BOB.pk
  const pkg = sealFile(pkUsed, ALICE_E, plain)
  const bob = openFile(BOB.sk, BOB.pk, pkg)
  const mallory = openFile(MALLORY.sk, MALLORY.pk, pkg)
  return (
    <>
      <label className="u-toggle"><input type="checkbox" checked={swapped} onChange={(e) => setSwapped(e.target.checked)} /> Mallory replaces Bob&apos;s public number with her own</label>
      <div className="hy-nums"><Num label="the number Alice locks for" value={pkUsed} /><Num label="Bob's real number" value={BOB.pk} /><Num label="Mallory's number" value={MALLORY.pk} /></div>
      <div className="hy-cols" aria-live="polite">
        <div className="hy-card"><h4>Bob opens it</h4>{bob.plain ? <p className="hy-text">{text(bob.plain.flat())}</p> : <p className="u-verdict">{bob.verdict}</p>}</div>
        <div className="hy-card"><h4>Mallory opens it</h4>{mallory.plain ? <p className="hy-text">{text(mallory.plain.flat())}</p> : <p className="u-verdict">{mallory.verdict}</p>}</div>
      </div>
      <Verdict ok={!swapped}>{swapped ? "Everything worked, for the wrong person. Alice's lock was perfect and Mallory reads the file. Nothing in the maths tells Alice whose number she was handed: that needs a certificate or another way to know the key is Bob's." : "Only Bob's private number opens it. Tick the box to swap the key."}</Verdict>
    </>
  )
}

function Reuse() {
  const [again, setAgain] = useState(true)
  const a = sealFile(BOB.pk, ALICE_E, plain)
  const b = sealFile(BOB.pk, again ? ALICE_E : 9, chunksOf(SECOND))
  const x = xor(a.chunks[0].slice(0, 10), b.chunks[0].slice(0, 10))
  const known = FILE.slice(0, 10)
  const leaked = xor(x, known)
  return (
    <>
      <label className="u-toggle"><input type="checkbox" checked={again} onChange={(e) => setAgain(e.target.checked)} /> Alice reuses throwaway number {ALICE_E} for a second file</label>
      <div className="hy-nums"><Num label="file 1 uses" value={ALICE_E} tone="key" /><Num label="file 2 uses" value={again ? ALICE_E : 9} tone="key" /><Num label="same key" value={again ? "yes" : "no"} tone="key" /></div>
      <p className="u-cap">The listener knows file 1 begins &ldquo;{text(known)}&rdquo;. She XORs the first 10 locked bytes of both files, then XORs that with the known text.</p>
      <p className="hy-line"><b>Locked, file 1</b><Run bytes={a.chunks[0].slice(0, 10)} tone="lock" label="First 10 locked bytes of file 1" /></p>
      <p className="hy-line"><b>Locked, file 2</b><Run bytes={b.chunks[0].slice(0, 10)} tone="lock" label="First 10 locked bytes of file 2" /></p>
      <div aria-live="polite">
        <p className="hy-line"><b>She reads</b><span className="hy-text">{text(leaked)}</span></p>
        <Verdict ok={!again}>{again ? `She reads the start of file 2, "${text(SECOND.slice(0, 10))}", with no key. The same key and the same counter nonce gave both files the same keystream. A fresh throwaway number gives a fresh key, and this stops.` : "She reads noise. The second file has its own key, so the same counter nonce is harmless."}</Verdict>
      </div>
    </>
  )
}

function Cut() {
  const [mark, setMark] = useState(true)
  const [cut, setCut] = useState(true)
  const pkg = sealFile(BOB.pk, ALICE_E, plain, HEADER, undefined, mark)
  const sent = cut ? { ...pkg, chunks: pkg.chunks.slice(0, 2) } : pkg
  const r = openFile(BOB.sk, BOB.pk, sent, HEADER, undefined, mark)
  return (
    <>
      <div className="hy-btns">
        <label className="u-toggle"><input type="checkbox" checked={mark} onChange={(e) => setMark(e.target.checked)} /> The last chunk is sealed as the last</label>
        <label className="u-toggle"><input type="checkbox" checked={cut} onChange={(e) => setCut(e.target.checked)} /> Mallory cuts off the final chunk</label>
      </div>
      <ul className="hy-chunks" aria-label="Chunks Bob receives">
        {sent.chunks.map((c, i) => <li key={i}><small>chunk {i + 1} of {sent.chunks.length}: {r.each[i] ? "check passes" : "check fails"}</small><Run bytes={c} tone="lock" label={`Chunk ${i + 1}`} max={10} /></li>)}
      </ul>
      <div aria-live="polite">
        {r.plain ? <p className="hy-line"><b>Bob reads</b><span className="hy-text">{text(r.plain.flat())}</span></p> : null}
        <Verdict ok={!(cut && !!r.plain)}>
          {r.plain ? (cut ? "Bob accepts a file with its end missing, and has no way to know. Every chunk he got is genuine, which is why the checks pass." : "The whole file opens, as it should.") : `Bob refuses the file: ${r.verdict}. Chunk ${sent.chunks.length} was not sealed as the last chunk, so it cannot stand in as the end.`}
        </Verdict>
      </div>
    </>
  )
}

export function BreakLab() {
  const uid = useId()
  const [attack, setAttack] = useState<Attack>("swap")
  return (
    <section className="hy-fig u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Three ways to break hybrid encryption</p>
      <fieldset className="hy-seg">
        <legend>Pick an attack</legend>
        {ATTACKS.map((a) => <label key={a.id}><input type="radio" name={`${uid}-a`} checked={attack === a.id} onChange={() => setAttack(a.id)} />{a.label}</label>)}
      </fieldset>
      {attack === "swap" ? <Swap /> : attack === "reuse" ? <Reuse /> : <Cut />}
    </section>
  )
}
