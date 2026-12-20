"use client"
// The from-scratch Base64 listing on the generic step player: alphabet, then join / split / lookup / pad for each group, then decode and the RFC check.
import { useMemo, useState } from "react"
import { base64Decode, base64Encode, fromText, groupTrace, textOf } from "@/lib/basics"
import type { CodeListing } from "@/lib/lesson-types"
import { StepPlayer, type PlayerStep } from "../step-player"
import { AlphabetTable, GroupCard } from "./steps"
import "./basics.css"

const PRESETS = ["Hi Bob", "Hi B", "Hi"]
const RFC = ["", "f", "fo", "foo", "foob", "fooba", "foobar"]
const BAD = ["SGk", "SG!g", "SGk=SGk=", "Zh=="]
const WHY = ["length is not a multiple of 4", "a character outside the alphabet", "an = in the middle", "leftover bits are not zero"]

export function BasicsStepper({ listings }: { listings: CodeListing[] }) {
  const [text, setText] = useState("Hi Bob")
  const steps: PlayerStep[] = useMemo(() => {
    const data = fromText(text)
    const groups = Array.from({ length: Math.ceil(data.length / 3) }, (_, i) => data.slice(3 * i, 3 * i + 3))
    const all = groups.map((g) => groupTrace(g))
    const out: PlayerStep[] = [{
      title: "The alphabet", region: "alphabet",
      figure: <AlphabetTable hits={all.flatMap((g) => g.sextets.slice(0, g.keep))} />,
      text: <p>64 characters, numbered 0 to 63. The ones your message will use are outlined.</p>,
    }]
    groups.forEach((g, i) => {
      const t = all[i]
      const stages: [string, string, number, string][] = [
        ["Join", "join", 1, `Group ${i + 1}: the ${g.length} byte${g.length > 1 ? "s" : ""} become one 24-bit number, ${t.n}.${g.length < 3 ? " The missing bytes count as zero." : ""}`],
        ["Split", "split", 3, `The 24 bits are cut into four numbers: ${t.sextets.join(", ")}.`],
        ["Look up", "lookup", 4, `Each number picks a character: ${t.chars.join(" ")}.`],
        ["Pad", "pad", 4, t.pad ? `Only ${t.keep} of the four characters carry real bits, so ${t.pad} = sign${t.pad > 1 ? "s" : ""} fill the rest.` : "All three bytes were real, so no = signs are needed."],
      ]
      stages.forEach(([name, region, stage, msg]) => out.push({
        title: `Group ${i + 1}: ${name}`, region,
        figure: <GroupCard chunk={g} stage={stage} label={`Group ${i + 1}`} />,
        text: <p>{msg}</p>,
      }))
    })
    const enc = base64Encode(data)
    out.push({
      title: "Decode, and refuse bad input", region: "decode",
      figure: (
        <div className="bsc-rows" style={{ display: "grid", gap: "0.4rem" }}>
          <p className="bsc-val">{enc} decodes to {JSON.stringify(textOf(base64Decode(enc)!))}</p>
          {BAD.map((b, k) => <p key={b} className="bsc-val">{b} is refused: {WHY[k]}</p>)}
        </div>
      ),
      text: <p>The decoder reverses the steps, and returns nothing at all for text that no encoder could have written.</p>,
    })
    out.push({
      title: "Check against RFC 4648", region: "check",
      figure: (
        <div style={{ display: "grid", gap: "0.3rem" }}>
          {RFC.map((r) => <p key={r} className="bsc-val">{JSON.stringify(r)} gives {JSON.stringify(base64Encode(fromText(r)))}</p>)}
        </div>
      ),
      text: <p>These seven pairs are the test vectors in section 10 of the standard. The listing encodes and decodes each one.</p>,
    })
    return out
  }, [text])

  const header = (
    <div className="bsc-presets" role="group" aria-label="Message to encode">
      {PRESETS.map((p) => <button key={p} type="button" className="u-btn-quiet" aria-pressed={text === p} onClick={() => setText(p)}>{p}</button>)}
    </div>
  )
  return <StepPlayer label="Base64 from scratch, step by step" listings={listings} steps={steps} header={header} checkedLabel="Run here: matches RFC 4648 section 10" />
}
