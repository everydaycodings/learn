"use client"
// The from-scratch decryption on the generic step player: runs, checks, decrypt with one CBC chain per subsample, show. A switch skips the restart at the IV.
import { useMemo, useState } from "react"
import { CONST_IV, ENCRYPTED, ENTRIES, KEY, VIDEO_PATTERN, cbcsRuns, cbcsSample, checkCbcs, text, toHex } from "@/lib/cbcs"
import type { CodeListing } from "@/lib/lesson-types"
import { StepPlayer, type PlayerStep } from "../step-player"
import { BlockLegend, ByteCells, lockedBytes } from "./parts"
import "./cbcs.css"

export function CbcsStepper({ listings }: { listings: CodeListing[] }) {
  const [never, setNever] = useState(false)
  const steps: PlayerStep[] = useMemo(() => {
    const subs = ENTRIES[0].subsamples!, sample = ENCRYPTED[0]
    const out = cbcsSample(sample, KEY, CONST_IV, subs, VIDEO_PATTERN, "decrypt", never ? "never-restart" : "per-subsample")
    const locked = lockedBytes(sample.length, subs, (n) => cbcsRuns(n, VIDEO_PATTERN))
    const problems: [string, string | null][] = [
      ["a good sample", checkCbcs(50, subs, VIDEO_PATTERN, CONST_IV)],
      ["IV of 8 bytes", checkCbcs(50, subs, VIDEO_PATTERN, CONST_IV.slice(0, 8))],
      ["pattern 0:0 for video", checkCbcs(50, subs, { crypt: 0, skip: 0 }, CONST_IV)],
      ["subsamples add up to 49", checkCbcs(50, [{ clear: 5, prot: 21 }, { clear: 5, prot: 18 }], VIDEO_PATTERN, CONST_IV)],
    ]
    const nal = (k: number) => { const s = k === 0 ? 5 : 31; return out.slice(s, s + (k === 0 ? 21 : 19)) }
    return [
      {
        title: "Find the encrypted runs",
        region: "runs",
        figure: (
          <div className="cs-stp">
            <ByteCells bytes={sample} locked={locked} state="locked" label="Sample 0 as stored: the encrypted runs are bytes 5 to 20 and 31 to 46" />
            <BlockLegend state="locked" partial={false} />
            <p><span className="cs-stp-l">subsample 0</span><span className="u-cap">21 protected bytes: 1 whole block, so bytes 5 to 20 are encrypted and 5 bytes stay clear</span></p>
            <p><span className="cs-stp-l">subsample 1</span><span className="u-cap">19 protected bytes: 1 whole block, so bytes 31 to 46 are encrypted and 3 bytes stay clear</span></p>
          </div>
        ),
        text: <p>For each subsample the pattern finds the runs of whole blocks. At 1:9 a range shorter than 160 bytes has only its first block encrypted, and the bytes after the last whole block are never encrypted.</p>,
      },
      {
        title: "Check before decrypting",
        region: "check",
        figure: (
          <div className="cs-stp">
            {problems.map(([name, p]) => <p key={name}><span className="cs-stp-l">{name}</span><span className="u-cap">{p ?? "accepted"}</span></p>)}
          </div>
        ),
        text: <p>Everything in the box and in senc comes from a file someone else made. The IV must be 16 bytes, the pattern must not be the ambiguous 0:0 for video, and the subsamples must cover the sample exactly.</p>,
      },
      {
        title: "Decrypt one chain per subsample",
        region: "decrypt",
        figure: (
          <div className="cs-stp">
            <p><span className="cs-stp-l">IV</span><span className="mono cs-iv">{toHex(CONST_IV)}</span></p>
            <p><span className="cs-stp-l">subsample 0</span><span className="u-cap">chained to the IV</span></p>
            <p><span className="cs-stp-l">subsample 1</span><span className="u-cap">{never ? `chained to the last ciphertext block of subsample 0, ${toHex(sample.slice(5, 21)).slice(0, 8)}…: the mistake` : "chained to the same IV again"}</span></p>
            <ByteCells bytes={out} locked={locked} state="open" label="Sample 0 after decrypting" />
            <BlockLegend state="open" partial={false} />
          </div>
        ),
        text: <p>The encrypted blocks of a subsample are put side by side, decrypted as one CBC chain that starts at the IV, and put back where they came from. {never ? "With the switch on, the second chain starts at the first one's last ciphertext block." : "The chain is started again for the second subsample."}</p>,
      },
      {
        title: "Read the result",
        region: "show",
        figure: (
          <div className="cs-stp">
            {[0, 1].map((k) => <p key={k}><span className="cs-stp-l">NAL unit {k}</span><span className="mono">{never && k === 1 ? `${toHex(nal(k).slice(0, 16))} ${text(nal(k).slice(16))}` : text(nal(k))}</span></p>)}
            <p className="u-verdict" role="status">{never ? "The first 16 bytes of the second NAL unit are noise: its chain started at the wrong value. The 3 clear bytes after them are fine." : "Both NAL units read as text."}</p>
          </div>
        ),
        text: <p>In CBC, decrypting a block needs only that block and the one before it. A wrong starting value therefore spoils the first block of the chain and nothing after it. That keeps the damage small, and it also keeps the mistake hidden: the first subsample is right either way.</p>,
      },
    ]
  }, [never])
  const header = (
    <label className="u-toggle sp-wide"><input type="checkbox" checked={never} onChange={(e) => setNever(e.target.checked)} /> Do not restart the chain at the IV for the second subsample (the mistake)</label>
  )
  return <StepPlayer label="Decrypting one cbcs sample step by step" listings={listings} steps={steps} header={header} checkedLabel="Run here: the encrypted runs of the example sample, four refused inputs, AES-CBC decryption with one chain per subsample, and the same without the restart" />
}
