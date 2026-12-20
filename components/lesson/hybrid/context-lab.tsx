"use client"
// Level 2: why the key derivation takes enc and Bob's public number. The same number can be written in more than one way;
// without the context in the key, a changed spelling still opens the package. Bob's range check is switched off for this lab.
import { useId, useState } from "react"
import { ALICE_E, BOB, FILE, HEADER, chunksOf, deriveKey, openChunk, sealFile, text, toHex, type Bind } from "@/lib/hybrid"
import { modPow } from "@/lib/dh"
import { Run, Verdict } from "./bytes"
import "./hy.css"

const plain = chunksOf(FILE)

export function ContextLab() {
  const uid = useId()
  const [encIn, setEncIn] = useState(true)
  const [pkIn, setPkIn] = useState(true)
  const [encSpell, setEncSpell] = useState(8)
  const [pkSpell, setPkSpell] = useState(19)
  const bind: Bind = { enc: encIn, pk: pkIn }
  const sent = sealFile(BOB.pk, ALICE_E, plain, HEADER, bind)
  const bobShared = modPow(encSpell, BOB.sk, 23) // the clock only looks at the value on the dial: 31 acts as 8
  const aliceKey = deriveKey(modPow(BOB.pk, ALICE_E, 23), sent.enc, BOB.pk, bind)
  const bobKey = deriveKey(bobShared, encSpell, pkSpell, bind)
  const opened = openChunk(bobKey, 0, false, HEADER, sent.chunks[0])
  const sameNumber = encSpell === 8 && pkSpell === 19
  return (
    <section className="hy-fig u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Does a changed spelling of enc or of Bob&apos;s public number still open the package?</p>
      <div className="hy-cols">
        <fieldset className="hy-seg">
          <legend>enc as it reaches Bob</legend>
          {[8, 31].map((v) => <label key={v}><input type="radio" name={`${uid}-e`} checked={encSpell === v} onChange={() => setEncSpell(v)} />{v === 8 ? "8, as sent" : "31, which is 8 on the clock"}</label>)}
        </fieldset>
        <fieldset className="hy-seg">
          <legend>Bob&apos;s public number as Bob writes it</legend>
          {[19, 42].map((v) => <label key={v}><input type="radio" name={`${uid}-p`} checked={pkSpell === v} onChange={() => setPkSpell(v)} />{v === 19 ? "19, as published" : "42, which is 19 on the clock"}</label>)}
        </fieldset>
      </div>
      <div className="hy-btns">
        <label className="u-toggle"><input type="checkbox" checked={encIn} onChange={(e) => setEncIn(e.target.checked)} /> enc is in the key&apos;s context</label>
        <label className="u-toggle"><input type="checkbox" checked={pkIn} onChange={(e) => setPkIn(e.target.checked)} /> Bob&apos;s public number is in the key&apos;s context</label>
      </div>
      <div className="hy-cols" aria-live="polite">
        <div className="hy-card"><h4>Alice&apos;s key</h4><Run bytes={aliceKey} tone="key" label="Alice's key" /></div>
        <div className="hy-card"><h4>Bob&apos;s key</h4><Run bytes={bobKey} tone="key" label="Bob's key" /></div>
      </div>
      <div aria-live="polite">
        {opened
          ? sameNumber
            ? <Verdict ok>Chunk 1 opens: &ldquo;{text(opened)}&rdquo;. Nothing was changed, so it should.</Verdict>
            : <Verdict ok={false}>Chunk 1 opens: &ldquo;{text(opened)}&rdquo;. The package was changed in transit and nobody noticed: a different spelling still gives the same key, because the context does not cover it.</Verdict>
          : <Verdict ok>Chunk 1 is refused: the two keys differ (they start <code>{toHex(aliceKey).slice(0, 8)}</code> and <code>{toHex(bobKey).slice(0, 8)}</code>), so a changed spelling is caught.</Verdict>}
      </div>
      <p className="u-cap">Both spellings give the same shared number, because the clock only looks at where a number lands on the dial. This is the kind of &ldquo;malleability&rdquo; the RFC means: the message can be changed and still open.</p>
    </section>
  )
}
