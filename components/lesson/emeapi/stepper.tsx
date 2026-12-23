"use client"
// Level 3: the Clear Key license server listing on the step player, with a request you can edit.
import { useMemo, useState } from "react"
import type { CodeListing } from "@/lib/lesson-types"
import { ERROR_TEXT, KEY_HEX, KID_HEX, b64urlDecode, b64urlEncode, bytesToHex, hexToBytes, makeLicense, parseRequest } from "@/lib/emeapi"
import { StepPlayer, type PlayerStep } from "../step-player"
import { REQUEST } from "./data"
import "./ea.css"

function Rows({ rows }: { rows: [string, string, boolean?][] }) {
  return (
    <ul className="ea-rows">
      {rows.map(([l, v, secret]) => <li key={l}><span className="ea-l">{l}</span><span className={`mono${secret ? " ea-secret" : ""}`}>{v}</span></li>)}
    </ul>
  )
}

export function EmeapiStepper({ listings }: { listings: CodeListing[] }) {
  const [text, setText] = useState(REQUEST)
  const steps: PlayerStep[] = useMemo(() => {
    const parsed = parseRequest(text)
    const lic = makeLicense(text)
    const kidB64 = b64urlEncode(hexToBytes(KID_HEX))
    return [
      {
        title: "Write the bytes as base64url",
        region: "base64url",
        figure: (
          <Rows rows={[
            ["key ID, 16 bytes", KID_HEX],
            ["base64url", kidB64],
            ["characters", `${kidB64.length}, with no = at the end`],
            ["decoded again", bytesToHex(b64urlDecode(kidB64) ?? [])],
            ["the same, padded", `${kidB64}== is refused`],
          ]} />
        ),
        text: <p>JSON cannot hold raw bytes, so the standard writes every key ID and key as base64url text. Three bytes become four characters. 16 bytes do not divide by three, so the last group is short, and the usual base64 would add <code>==</code>. Here there is no padding at all, and decoding must give back exactly the same text when encoded again.</p>,
      },
      {
        title: "Read the request",
        region: "parse-request",
        figure: parsed.ok
          ? <Rows rows={[["kids", parsed.kids.join(", ")], ["type", parsed.type], ["verdict", "well formed"]]} />
          : <Rows rows={[["verdict", `refused: ${parsed.error}`], ["because", ERROR_TEXT[parsed.error]]]} />,
        text: <p>The server checks in this order: is it JSON, does it have the right shape, is the type one of the two session types, is every key ID 16 bytes of base64url. Anything else is refused before any key is looked at. Change the request above to try each refusal.</p>,
      },
      {
        title: "Look up the keys and answer",
        region: "build-license",
        figure: lic.ok
          ? <Rows rows={[["key found for", KID_HEX], ["content key", KEY_HEX, true], ["license", lic.body]]} />
          : <Rows rows={[["no license", parsed.ok ? "a key ID is unknown, so the whole request is refused" : "the request was refused earlier"]]} />,
        text: <p>For each key ID the server finds the content key and writes one entry of a JSON Web Key Set: <code>kty</code> is <code>oct</code> (a plain sequence of bytes), <code>k</code> is the key and <code>kid</code> is its name. If any key ID is unknown, nothing is sent: a partial license would only fail later, at playback.</p>,
      },
    ]
  }, [text])
  return (
    <StepPlayer
      label="A Clear Key license server"
      listings={listings}
      steps={steps}
      checkedLabel="Run here in all five languages: the request and license for the course key, the key read back from the license, and eleven refused requests"
      header={
        <div className="ea-hdr">
          <label>Request text
            <input type="text" value={text} onChange={(e) => setText(e.target.value)} aria-label="The license request text the server reads" spellCheck={false} />
          </label>
          <button type="button" className="u-btn-quiet" onClick={() => setText(REQUEST)}>Reset the request</button>
        </div>
      }
    />
  )
}
