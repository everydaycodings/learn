"use client"
// The from-scratch decryption on the generic step player: counter block, decrypt with one stream, show. A switch restarts the counter per subsample.
import { useMemo, useState } from "react"
import { ENCRYPTED, ENTRIES, KEY, cencSample, cencSampleRestart, counterBlock, keystreamStart, protectedRanges, text, toHex } from "@/lib/cencbox"
import type { CodeListing } from "@/lib/lesson-types"
import { StepPlayer, type PlayerStep } from "../step-player"
import { CellLegend, SampleCells } from "./parts"
import "./cencbox.css"

export function CencboxStepper({ listings }: { listings: CodeListing[] }) {
  const [restart, setRestart] = useState(false)
  const steps: PlayerStep[] = useMemo(() => {
    const e = ENTRIES[0], sample = ENCRYPTED[0]
    const subs = e.subsamples!
    const out = restart ? cencSampleRestart(sample, KEY, e) : cencSample(sample, KEY, e)
    const ranges = protectedRanges(sample.length, subs)
    return [
      {
        title: "Make the counter block",
        region: "counter",
        figure: (
          <div className="cx-stp">
            <p><span className="cx-stp-l">IV</span><span className="mono">{toHex(e.iv)}</span></p>
            <p><span className="cx-stp-l">8 zero bytes</span><span className="mono">0000000000000000</span></p>
            <p><span className="cx-stp-l">counter block</span><span className="mono">{toHex(counterBlock(e.iv, 0))}</span></p>
          </div>
        ),
        text: <p>AES works on 16 bytes at a time, and the IV from senc is 8 bytes. So the IV goes first and 8 zero bytes follow. They are the block counter. AES encrypts this block, and the result is the first 16 bytes of keystream. For the next 16 the counter becomes 1, then 2.</p>,
      },
      {
        title: "Decrypt the protected ranges with one stream",
        region: "decrypt",
        figure: (
          <div className="cx-stp">
            <SampleCells bytes={sample} subsamples={subs} state="locked" blocks label="The sample as stored" />
            <CellLegend state="locked" />
            {ranges.map(([s, t], k) => {
              const [b, o] = restart ? [0, 0] : keystreamStart(subs, k)
              return <p key={k}><span className="cx-stp-l">subsample {k}</span><span className="u-cap">bytes {s} to {t - 1} use keystream from block {b}, byte {o}</span></p>
            })}
          </div>
        ),
        text: <p>{restart ? "With the switch on, every subsample starts a new stream, so the second one reuses the start of the keystream. " : "One stream is made for the sample. "}Clear bytes are skipped, and each protected range is run through the stream. Because the stream is never restarted, the second range carries on in the middle of block 1.</p>,
      },
      {
        title: "Read the result",
        region: "show",
        figure: (
          <div className="cx-stp">
            <SampleCells bytes={out} subsamples={subs} state="open" label="The sample after decrypting" />
            {ranges.map(([s, t], k) => (
              <p key={k}><span className="cx-stp-l">NAL unit {k}</span><span className="mono">{restart && k > 0 ? toHex(out.slice(s, t)) : text(out.slice(s, t))}</span></p>
            ))}
            <p className="u-verdict" role="status">{restart ? "The second range is noise: the counter was restarted, so the wrong keystream was used." : "Both ranges read as text: the counter continued correctly."}</p>
          </div>
        ),
        text: <p>The first range is right either way, because both versions start it at block 0. The second range shows the difference, and nothing in the file warns you: AES-CTR has no check that a decryption was right.</p>,
      },
    ]
  }, [restart])
  const header = (
    <label className="u-toggle sp-wide"><input type="checkbox" checked={restart} onChange={(e) => setRestart(e.target.checked)} /> Restart the counter in every subsample (the common mistake)</label>
  )
  return <StepPlayer label="Decrypting one cenc sample step by step" listings={listings} steps={steps} header={header} checkedLabel="Run here: the counter block, one AES-CTR stream over the protected ranges of the example sample, and the same with a restarted counter" />
}
