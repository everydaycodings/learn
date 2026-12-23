"use client"
// The from-scratch builder on the generic step player: swap, common pssh, Widevine data, PlayReady header, object, read back. The key ID can be edited.
import { useId, useMemo, useState } from "react"
import { WarningCircle } from "@phosphor-icons/react"
import { KID, base64, checkKid, commonPssh, fromHex, guidSwap, parsePlayreadyObject, parsePssh, playreadyHeader, playreadyKids, playreadyObject, playreadyKidValue, playreadyPssh, toHex, widevineData, widevinePssh, type Bytes } from "@/lib/drmsys"
import type { CodeListing } from "@/lib/lesson-types"
import { StepPlayer, type PlayerStep } from "../step-player"
import { KidRow, short } from "./parts"
import "./drmsys.css"

export function DrmsysStepper({ listings }: { listings: CodeListing[] }) {
  const uid = useId()
  const [text, setText] = useState(KID)
  let problem: string | null = null
  try { checkKid(text) } catch (e) { problem = (e as Error).message }
  const kid = problem ? KID : text
  const steps: PlayerStep[] = useMemo(() => {
    const swapped = guidSwap(kid)
    const common = commonPssh([kid]), wvData = widevineData({ kids: [kid], contentId: "lighthouse", scheme: "cbcs" }), wv = widevinePssh({ kids: [kid], contentId: "lighthouse", scheme: "cbcs" })
    const xml = playreadyHeader(kid, "AESCBC"), obj = playreadyObject(xml), pr = playreadyPssh(xml)
    const back = parsePssh(pr), readXml = parsePlayreadyObject(back.data), readKid = playreadyKids(readXml)[0]
    const row = (l: string, v: string) => <p key={l}><span className="ds-stp-l">{l}</span><span className="mono">{v}</span></p>
    const bytes = (b: Bytes) => `${b.length} bytes`
    return [
      {
        title: "Put the key ID in GUID order",
        region: "guid-swap",
        figure: <div className="ds-stp"><KidRow hex={kid} label="Key ID, usual order" caption="the order in the pssh box and the manifest" /><KidRow hex={swapped} other={kid} label="PlayReady order" caption={`written in base64 as ${playreadyKidValue(kid)}`} /></div>,
        text: <p>The first 4 bytes, the next 2 and the next 2 are each written backwards. The last 8 stay. Doing it twice gives the original, so the same function swaps back.</p>,
      },
      {
        title: "Wrap it in a box: the common pssh",
        region: "common",
        figure: <div className="ds-stp">{row("box", toHex(common))}{row("size", bytes(common))}{row("key IDs listed in the box", "1 (version 1)")}</div>,
        text: <p>A pssh box is a size, the letters pssh, a version, a system ID and a data size. Version 1 adds a count and a list of key IDs before the data size. The size counts its own 8 header bytes.</p>,
      },
      {
        title: "Write Widevine's protobuf",
        region: "widevine",
        figure: <div className="ds-stp">{row("data", toHex(wvData))}{row("data size", bytes(wvData))}{row("box", `${bytes(wv)}, version 0, key ID inside the data`)}</div>,
        text: <p>Each field is a tag, then its value. The tag is the field number times 8 plus a kind: 2 for bytes and text with a length in front, 0 for a plain number. The scheme cbcs becomes the number 1667392371, written in 5 bytes.</p>,
      },
      {
        title: "Write the PlayReady Header",
        region: "playready-header",
        figure: <div className="ds-stp"><pre className="ds-code" aria-label="PlayReady Header text">{xml.replace(/></g, ">\n<")}</pre>{row("KID VALUE", playreadyKidValue(kid))}</div>,
        text: <p>The header is plain text. The key ID goes in as base64 of the swapped bytes. Leave the swap out and the header is still valid XML, but it names a different key.</p>,
      },
      {
        title: "Wrap the header in an Object and a box",
        region: "playready-object",
        figure: <div className="ds-stp">{row("object head", toHex(obj.slice(0, 10)))}{row("text", `${xml.length} letters, ${2 * xml.length} bytes in UTF-16`)}{row("object", bytes(obj))}{row("pssh box", bytes(pr))}</div>,
        text: <p>The object is a length, a record count and records of type, length and value, with every number lowest byte first. The record holds the header in UTF-16. The pssh box around it uses the usual highest-byte-first sizes.</p>,
      },
      {
        title: "Read it back like a player",
        region: "read-back",
        figure: <div className="ds-stp">{row("system ID", back.systemId)}{row("header found", short(readXml, 60))}{row("key ID after swapping back", readKid)}<p className="u-verdict" role="status">{readKid === kid ? "The key ID that comes out is the one that went in." : "The key ID changed on the way: a bug."}</p></div>,
        text: <p>A reader checks every length against what is left, because it is reading someone else&apos;s file. Then it decodes the base64 and swaps back to find the key in its store. The 16 bytes of a key ID take {base64(fromHex(kid)).length} letters of base64.</p>,
      },
    ]
  }, [kid])
  const header = (
    <div className="u-field">
      <label htmlFor={`${uid}-k`}>Key ID (32 hex digits)</label>
      <input id={`${uid}-k`} className="mono" value={text} onChange={(e) => setText(e.target.value.trim())} aria-invalid={problem ? true : undefined} aria-describedby={problem ? `${uid}-e` : undefined} spellCheck={false} autoComplete="off" />
      {problem && <p className="u-err" id={`${uid}-e`} role="alert"><WarningCircle size={16} aria-hidden /> {problem}. Showing Lighthouse&apos;s key ID instead.</p>}
      <button type="button" className="u-btn-quiet" onClick={() => setText(KID)}>Reset to Lighthouse&apos;s key ID</button>
    </div>
  )
  return <StepPlayer label="Building init data for three systems, step by step" listings={listings} steps={steps} header={header} checkedLabel="Run here: the key ID swap against Python's GUID type, the common pssh, a hand-written Widevine protobuf, a PlayReady Object rebuilt byte for byte from Microsoft's example, read back, and ten refused inputs." />
}
