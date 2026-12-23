"use client"
// Level 2 figure: the six jobs one at a time, with the real values of the running example.
import type { ReactNode } from "react"
import * as P from "@/lib/protect"
import { Scrolly } from "../scrolly"
import { CENC, CLEAR_SEG, GOOD, IV0, LICENSE, LOCKED0, MPD, SAMPLE0, hex, inside, rows, trafRows, type Row } from "./data"
import { Rows, Tree } from "./parts"
import "./protect.css"

const DEPTH: Record<string, number> = { encv: 2, sinf: 3, frma: 4, schm: 4, tenc: 4 } // inside trak > mdia > minf > stbl > stsd, which the box walk does not open
const initAdded = (): Row[] => Object.keys(DEPTH).map((t) => ({ depth: DEPTH[t], type: t, size: inside(CENC.init, t)!.size }))

function Package() {
  return (
    <div className="pv-fig">
      <p className="pv-h">What the packager hands over, still clear</p>
      <p className="u-cap">Init segment: {P.CLEAR.init.length} bytes</p>
      <Tree label="Boxes of the clear init segment" rows={rows(P.CLEAR.init, 1)} />
      <p className="u-cap">Media segment 1: {P.CLEAR.segments[0].length} bytes, {CLEAR_SEG.samples.length} samples of {CLEAR_SEG.samples.map((s) => s.bytes.length).join(", ")} bytes</p>
      <Tree label="Boxes of clear media segment 1" rows={rows(P.CLEAR.segments[0], 2)} />
    </div>
  )
}
function Encrypt() {
  return (
    <div className="pv-fig">
      <p className="pv-h">One sample, before and after</p>
      <Rows rows={[
        ["sample 0, segment 1", `${SAMPLE0.length} bytes of video`],
        ["first 16 bytes, clear", hex(SAMPLE0, 16), "data"],
        ["IV of this sample", IV0],
        ["content key", P.KEY, "key"],
        ["first 16 bytes, locked", hex(LOCKED0, 16), "lock"],
        ["size after", `${LOCKED0.length} bytes: the same`],
      ]} />
      <p className="u-cap">Counter mode: AES turns the IV and a counter into a stream of bytes, and each video byte is XORed with the next one.</p>
    </div>
  )
}
function Boxes() {
  const traf = trafRows(CENC.segments[0])
  return (
    <div className="pv-fig">
      <p className="pv-h">What protection adds</p>
      <Tree label="Boxes of the protected init segment" rows={[...rows(CENC.init, 1), ...initAdded()]} added={["pssh", "sinf", "frma", "schm", "tenc"]} />
      <Tree label="Boxes inside the protected moof of segment 1" rows={traf} added={["saiz", "saio", "senc"]} />
      <p className="u-cap">The sample entry vp09 is renamed encv, and the real name is kept in frma. The size of mdat is the same as before.</p>
    </div>
  )
}
function Manifest() {
  return (
    <div className="pv-fig">
      <p className="pv-h">manifest.mpd</p>
      <pre className="pv-pre mono" tabIndex={0} aria-label="The DASH manifest">{MPD}</pre>
    </div>
  )
}
function License() {
  return (
    <div className="pv-fig">
      <p className="pv-h">One exchange with the license server</p>
      <Rows rows={[
        ["ticket (from the film service)", GOOD],
        ["request body", P.REQUEST],
        ["answer", `HTTP ${LICENSE.status}`],
        ["license, a JWK Set", LICENSE.body, "key"],
      ]} />
      <p className="u-cap">The ticket stops after {P.TOKEN_SECONDS} seconds. The key is the same 16 bytes as the course key, written in base64url.</p>
    </div>
  )
}
function Play() {
  const lines: [string, string][] = [
    ["fetch manifest.mpd, init.mp4, seg_1.m4s", "the page reads the manifest and appends bytes with MSE"],
    ["event: encrypted", `initData is the ${inside(CENC.init, "pssh")!.size}-byte pssh`],
    ["session.generateRequest(\"cenc\", initData)", "the browser's Clear Key module writes the request"],
    ["event: message", P.REQUEST],
    ["POST to license.example.com, then session.update(license)", "the module now holds the key"],
    ["event: keystatuseschange", "the key ID is usable"],
    ["decode", "frames appear"],
  ]
  return (
    <div className="pv-fig">
      <p className="pv-h">The browser&apos;s side, in order</p>
      <ol className="pv-log">{lines.map(([c, r]) => <li key={c}><code>{c}</code><span>{r}</span></li>)}</ol>
    </div>
  )
}

function Figure({ show }: { show: string; cycle: boolean }) {
  if (show === "package") return <Package />
  if (show === "encrypt") return <Encrypt />
  if (show === "boxes") return <Boxes />
  if (show === "manifest") return <Manifest />
  if (show === "license") return <License />
  return <Play />
}

export function ProtectScrolly({ children }: { children: ReactNode }) { return <Scrolly Figure={Figure}>{children}</Scrolly> }
