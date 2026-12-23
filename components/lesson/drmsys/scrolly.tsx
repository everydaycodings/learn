"use client"
// Level 2 figure: one key ID in three spellings, then each system's label byte by byte, then where the labels sit in the playlists. Values from lib/drmsys.ts.
import type { ReactNode } from "react"
import { Scrolly } from "../scrolly"
import { FAIRPLAY_ID, KID, PLAYREADY_ID, WIDEVINE_ID, dashProtection, guidSwap, lighthouseInit, playreadyKeyLine, playreadyKidValue, toHex, uuid, widevineKeyLine } from "@/lib/drmsys"
import { Fields, KidRow, short, type Field } from "./parts"
import "./drmsys.css"

const I = lighthouseInit()
const SWAPPED = guidSwap(KID)

function Kid() {
  return (
    <div className="ds-fig">
      <p className="ds-h">One key ID, two byte orders</p>
      <KidRow hex={KID} label="In a pssh box, a tenc box and a manifest" caption={`${uuid(KID)}: the order every system except PlayReady uses`} />
      <KidRow hex={SWAPPED} other={KID} label="In a PlayReady Header" caption={`Groups of 4, 2 and 2 bytes read backwards, the last 8 as they are. The outlined bytes moved. In base64: ${playreadyKidValue(KID)}`} />
    </div>
  )
}

const h = (box: number[], a: number, b: number) => toHex(box.slice(a, b))

const COMMON_ROWS: Field[] = [
  { hex: h(I.common, 0, 4), name: "size", note: `${I.common.length} bytes in all` },
  { hex: h(I.common, 4, 8), name: "type", note: "the letters pssh" },
  { hex: h(I.common, 8, 12), name: "version and flags", note: "version 1: key IDs are listed in the box", isNew: true },
  { hex: h(I.common, 12, 28), name: "system ID", note: "1077efec-c0b2-4d02-ace3-3c1e52e2fb4b, the W3C common system" },
  { hex: h(I.common, 28, 32), name: "key ID count", note: "1", isNew: true },
  { hex: h(I.common, 32, 48), name: "key ID", note: "Lighthouse's, in the usual order", id: true, isNew: true },
  { hex: h(I.common, 48, 52), name: "data size", note: "0: the common system has no data of its own" },
]

const WV = I.widevine
const WIDEVINE_ROWS: Field[] = [
  { hex: h(WV, 0, 4), name: "size", note: `${WV.length} bytes in all` },
  { hex: h(WV, 4, 8), name: "type", note: "the letters pssh" },
  { hex: h(WV, 8, 12), name: "version and flags", note: "version 0: no key ID list in the box" },
  { hex: h(WV, 12, 28), name: "system ID", note: WIDEVINE_ID },
  { hex: h(WV, 28, 32), name: "data size", note: `${WV.length - 32} bytes of protobuf follow` },
  { hex: h(WV, 32, 34), name: "tag and length", note: "field 2, key_id: 16 bytes follow", isNew: true },
  { hex: h(WV, 34, 50), name: "key ID", note: "Lighthouse's, in the usual order", id: true, isNew: true },
  { hex: h(WV, 50, 52), name: "tag and length", note: "field 4, content_id: 10 bytes follow", isNew: true },
  { hex: h(WV, 52, 62), name: "content ID", note: "the letters of lighthouse", isNew: true },
  { hex: h(WV, 62, 63), name: "tag", note: "field 9, protection_scheme, a number", isNew: true },
  { hex: h(WV, 63, 68), name: "scheme", note: "1667392371, the four letters cbcs as one number", isNew: true },
]

const PR = I.playready
const PLAYREADY_ROWS: Field[] = [
  { hex: h(PR, 0, 4), name: "size", note: `${PR.length} bytes in all` },
  { hex: h(PR, 4, 12), name: "type, version and flags", note: "pssh, version 0" },
  { hex: h(PR, 12, 28), name: "system ID", note: PLAYREADY_ID },
  { hex: h(PR, 28, 32), name: "data size", note: `${PR.length - 32} bytes: one PlayReady Object` },
  { hex: h(PR, 32, 36), name: "Object length", note: `${PR.length - 32}, now lowest byte first`, isNew: true },
  { hex: h(PR, 36, 38), name: "record count", note: "1", isNew: true },
  { hex: h(PR, 38, 40), name: "record type", note: "1: a PlayReady Header", isNew: true },
  { hex: h(PR, 40, 42), name: "record length", note: `${PR.length - 42} bytes, lowest byte first`, isNew: true },
  { hex: `${h(PR, 42, 50)}…`, name: "the header, in UTF-16", note: `each letter takes 2 bytes: 3c 00 is <, 57 00 is W. ${I.prh.length} letters make ${2 * I.prh.length} bytes`, isNew: true },
]

function Common() {
  return (
    <div className="ds-fig">
      <p className="ds-h">The common pssh box (W3C), byte by byte</p>
      <Fields rows={COMMON_ROWS} label="Fields of the common pssh box" />
    </div>
  )
}

function Widevine() {
  return (
    <div className="ds-fig">
      <p className="ds-h">Widevine&apos;s pssh box</p>
      <Fields rows={WIDEVINE_ROWS} label="Fields of the Widevine pssh box" />
      <p className="u-cap">Rows with a bold edge are the protobuf data. The field numbers come from Google&apos;s published .proto file.</p>
    </div>
  )
}

function Playready() {
  return (
    <div className="ds-fig">
      <p className="ds-h">PlayReady&apos;s pssh box</p>
      <Fields rows={PLAYREADY_ROWS} label="Fields of the PlayReady pssh box" />
      <p className="ds-rl">The header text, readable</p>
      <pre className="ds-code" aria-label="PlayReady Header">{I.prh.replace(/></g, ">\n<")}</pre>
    </div>
  )
}

function Fairplay() {
  return (
    <div className="ds-fig">
      <p className="ds-h">FairPlay Streaming: no pssh, a skd:// address and a message exchange</p>
      <ol className="ds-flow" aria-label="The FairPlay Streaming exchange">
        <li><b>The playlist names the key</b><span className="mono">{I.fairplayLine.slice("#EXT-X-KEY:".length, 70)}…</span></li>
        <li><b>The app has the service&apos;s certificate</b><span>It holds the public key of the service. FairPlay checks that certificate before it does anything else.</span></li>
        <li className="is-hidden"><b>FairPlay on the device builds an SPC</b><span className="u-cap">The server playback context. It carries a session key, an anti-replay value and an anonymous device ID, locked so only the service can open it. Apple publishes the format to members of its developer program.</span></li>
        <li><b>The app sends the content ID and the SPC to its key server</b><span>The service decides here who may watch.</span></li>
        <li className="is-hidden"><b>The key server opens the SPC and answers with a CKC</b><span className="u-cap">The content key context holds the content key and its IV, wrapped for this one exchange. Apple publishes the format to members of its developer program.</span></li>
        <li><b>The app passes the CKC to FairPlay</b><span>Each SPC works once. The key stays inside the operating system of the device.</span></li>
      </ol>
      <p className="u-cap">Dashed rows: Apple describes what they do, not how the bytes are laid out.</p>
    </div>
  )
}

const W = (n: number) => short(n === 0 ? widevineKeyLine(I.widevine) : playreadyKeyLine(I.pro), 150)
function Manifest() {
  return (
    <div className="ds-fig">
      <p className="ds-h">Where the labels sit, one entry per system</p>
      <p className="ds-rl">In an HLS media playlist</p>
      <pre className="ds-code" aria-label="HLS key lines">{[I.fairplayLine, W(0), W(1)].join("\n")}</pre>
      <p className="ds-rl">In a DASH manifest</p>
      <pre className="ds-code" aria-label="DASH ContentProtection elements">{[
        `<ContentProtection schemeIdUri="urn:mpeg:dash:mp4protection:2011" value="cbcs" cenc:default_KID="${uuid(KID)}"/>`,
        short(dashProtection(WIDEVINE_ID, I.widevine), 130),
        short(dashProtection(PLAYREADY_ID, I.playready, I.pro), 130),
        `<ContentProtection schemeIdUri="urn:uuid:${FAIRPLAY_ID}"/>  (only if the service lists it in DASH)`,
      ].join("\n")}</pre>
    </div>
  )
}

function Figure({ show }: { show: string; cycle: boolean }): ReactNode {
  if (show === "kid") return <Kid />
  if (show === "common") return <Common />
  if (show === "widevine") return <Widevine />
  if (show === "playready") return <Playready />
  if (show === "fairplay") return <Fairplay />
  return <Manifest />
}

export function DrmsysScrolly({ children }: { children: ReactNode }) {
  return <Scrolly Figure={Figure}>{children}</Scrolly>
}
