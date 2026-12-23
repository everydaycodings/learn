"use client"
// Level 3: the two listings on the step player, with the real values the listing prints.
import { useMemo, useState } from "react"
import type { CodeListing } from "@/lib/lesson-types"
import * as P from "@/lib/protect"
import { StepPlayer, type PlayerStep } from "../step-player"
import { hex } from "./data"
import { Rows } from "./parts"
import "./protect.css"

const lines = P.packageLines()
const line = (prefix: string) => lines.find((l) => l.startsWith(prefix)) ?? ""

export function PackageStepper({ listings }: { listings: CodeListing[] }) {
  const steps: PlayerStep[] = useMemo(() => [
    { title: "Boxes: size, type, body", region: "boxes", figure: <Rows rows={[["box", "4 bytes of size, 4 letters of type, then the body"], ["tenc as a box", line("tenc").slice(line("tenc").indexOf(":") + 2)], ["its size", "0x20 = 32 bytes"]]} />,
      text: <p>A packager writes boxes. A box starts with its size, counted with its own 8-byte header, and its four-letter type. Most boxes then have a version and flags. Every line of the output below begins with the size of the box, so <code>0000002074656e63</code> is 32 bytes of <code>tenc</code>.</p> },
    { title: "One IV for each sample", region: "iv", figure: <Rows rows={[0, 1, 2].map((i) => [`sample ${i}`, hex(P.sampleIv(i))] as [string, string])} />,
      text: <p>The first IV is a made-up number, and each sample after it gets one more. The rule that matters is that no IV repeats under one key. Real packagers often draw them at random.</p> },
    { title: "Lock a sample", region: "encrypt", figure: <Rows rows={[["clear", `"${P.TOY_SAMPLES[0]}"`, "data"], ["key", P.KEY, "key"], ["locked", line("sample 0").split("locked ")[1], "lock"]]} />,
      text: <p>AES in counter mode turns the key, the IV and a block counter into a keystream, and XOR does the rest. The locked sample is exactly as long as the clear one, so no size field anywhere needs to change.</p> },
    { title: "Say how it is locked", region: "protection", figure: <Rows rows={[["tenc", line("tenc").slice(line("tenc").indexOf(":") + 2), "data"], ["pssh", line("pssh").slice(line("pssh").indexOf(":") + 2), "data"]]} />,
      text: <p>The <code>tenc</code> box holds the key ID and the IV size. The <code>pssh</code> box tells the browser a key is needed and which one. Both name the key ID, never the key.</p> },
    { title: "Write the segment", region: "segment", figure: <Rows rows={[["trun", line("trun")], ["saiz", line("saiz")], ["saio", line("saio")], ["senc", line("senc")]].map(([a, b]) => [a, b.slice(b.indexOf(":") + 2)] as [string, string])} />,
      text: <p><code>senc</code> lists the IV of each sample. <code>saiz</code> says how long each entry is and <code>saio</code> says where the list starts. Their sizes change the moof, so <code>trun</code>&apos;s data offset must be worked out after, and the code builds the moof twice.</p> },
    { title: "Check the numbers and unlock", region: "show", figure: <Rows rows={[["offsets", line("trun data offset")], ["unlocked", line("unlocked").slice(10)]]} />,
      text: <p>The data offset is the moof size plus 8, and <code>saio</code> points at the first IV. The last line runs the same function on the locked samples and gets the readable text back.</p> },
  ], [])
  return <StepPlayer label="Package and lock three samples" listings={listings} steps={steps} checkedLabel="Python, C, Rust, Go and TypeScript print identical output, equal to what lib/protect.ts writes. The 'cenc' encryption is also checked with Node's own AES-CTR, and a whole clip made the same way decodes in ffmpeg to the clear frames (run on a machine with ffmpeg)." />
}

export function LicenseStepper({ listings }: { listings: CodeListing[] }) {
  const [edited, setEdited] = useState(false)
  const steps: PlayerStep[] = useMemo(() => {
    const good = P.ticket("alice", P.KID, "alice-phone", P.NOW)
    const token = edited ? good.replace("alice-phone", "mallory-pc") : good
    const r = P.serveLicense(token, P.REQUEST, P.NOW)
    return [
      { title: "Check the ticket", region: "ticket", figure: <Rows rows={[["ticket", token], ["verdict", r.status === 401 ? `refused: ${r.body}` : "signature good, not expired"]]} />,
        text: <p>The ticket is five claims, a dot and an HMAC tag. The server recomputes the tag with the shared secret and compares in constant time. {edited ? "One claim was changed after signing, so the tags differ and nothing else is read." : "Untouched, it passes, and the server learns which key ID it covers."}</p> },
      { title: "Read the request", region: "request", figure: <Rows rows={[["request", P.REQUEST], ["verdict", r.status === 401 ? "not read: the ticket came first" : "well formed"]]} />,
        text: <p>The request is the JSON the browser&apos;s Clear Key module wrote. The server accepts only what it understands: a list of key IDs in base64url and a session type.</p> },
      { title: "Answer", region: "license", figure: <Rows rows={[["status", String(r.status)], ["body", r.body, r.status === 200 ? "key" : undefined]]} />,
        text: <p>The ticket must cover the key ID asked for. If so, and the server holds the key, the answer is a JWK Set. Otherwise it is 401, 403 or 404 and the body names no key.</p> },
    ]
  }, [edited])
  return (
    <StepPlayer
      label="A Clear Key license server with a gate"
      listings={listings}
      steps={steps}
      checkedLabel="Python, C, Rust, Go and TypeScript print identical output, equal to what lib/protect.ts answers for the same tickets and requests."
      header={<label className="u-toggle"><input type="checkbox" checked={edited} onChange={(e) => setEdited(e.target.checked)} /> Change the device in the ticket after it was signed</label>}
    />
  )
}
