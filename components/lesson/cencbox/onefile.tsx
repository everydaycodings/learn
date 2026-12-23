"use client"
// Level 1 hands-on: one encrypted file, three players. Each player reads the pssh box for its own system. Without a key from its license
// server it sees locked bytes. With the key, every player decrypts to the same bytes.
import { useId, useState } from "react"
import { CLEAR, ENCRYPTED, ENTRIES, KEY, KID, SYSTEMS, cencSample, protectedRanges, text, toHex } from "@/lib/cencbox"
import { CellLegend, SampleCells } from "./parts"
import "./cencbox.css"

const NOTE: Record<string, string> = {
  common: "Data: 0 bytes. The W3C Clear Key box holds only the key ID.",
  widevine: "Data: bytes meant for that system's license server. This lesson does not open them.",
  playready: "Data: bytes meant for that system's license server. This lesson does not open them.",
}

export function OneFile() {
  const uid = useId()
  const [who, setWho] = useState<string>("common")
  const [licensed, setLicensed] = useState(false)
  const ranges = protectedRanges(ENCRYPTED[0].length, ENTRIES[0].subsamples)
  const mine = SYSTEMS.find((s) => s.id === who)!
  const sample = licensed ? cencSample(ENCRYPTED[0], KEY, ENTRIES[0]) : ENCRYPTED[0]
  const say = licensed
    ? `${mine.name} player: used the pssh box with its own system ID, asked its license server for key ID ${KID.slice(0, 8)}…, got the key, and decrypted. The bytes below are the clear sample. The other two players would end with exactly the same bytes.`
    : `${mine.name} player: found its pssh box and the key ID ${KID.slice(0, 8)}…, but has no key yet. It can only see the locked bytes.`
  return (
    <section className="cx-fig u-panel" aria-labelledby={`${uid}-h`}>
      <p className="cx-h" id={`${uid}-h`}>One encrypted file, three players</p>
      <div className="cx-ctl">
        <fieldset>
          <legend>Which player is playing the file?</legend>
          {SYSTEMS.map((s) => (
            <label key={s.id} className="u-toggle"><input type="radio" name={`${uid}-p`} checked={who === s.id} onChange={() => setWho(s.id)} /> {s.name}</label>
          ))}
        </fieldset>
        <label className="u-toggle"><input type="checkbox" checked={licensed} onChange={(e) => setLicensed(e.target.checked)} /> The license server has sent the key</label>
      </div>
      <ul className="cx-sys" aria-label="The three pssh boxes in the file">
        {SYSTEMS.map((s) => (
          <li key={s.id} className={s.id === who ? "is-mine" : undefined}>
            <b>pssh for {s.name}{s.id === who ? " (this player reads this one)" : ""}</b>
            <code>system ID {s.systemId}</code>
            <span className="u-cap">{NOTE[s.id]}</span>
          </li>
        ))}
      </ul>
      <SampleCells bytes={sample} subsamples={ENTRIES[0].subsamples} state={licensed ? "open" : "locked"} label={`The first sample, ${licensed ? "decrypted" : "still encrypted"}: ${toHex(sample.slice(0, 12))} and on`} />
      <CellLegend state={licensed ? "open" : "locked"} />
      <ul className="cx-nals" aria-label="The protected text in the sample">
        {ranges.map(([from, to], k) => {
          const body = sample.slice(from, to)
          return <li key={k}><span className="u-cap">NAL unit {k}:</span><span className="mono">{licensed ? text(body) : toHex(body)}</span></li>
        })}
      </ul>
      <p className="cx-say" role="status">{say}</p>
      <p className="u-cap">The clear text of the sample, for comparison: {ranges.map(([from, to], k) => <span key={k}>{k ? " and " : ""}“{text(CLEAR[0].bytes.slice(from, to))}”</span>)}. Every player gets these same bytes, because the encryption is the same for all of them. Only the license differs.</p>
    </section>
  )
}
