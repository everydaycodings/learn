"use client"
// Break-it lab: damage the picture the way real life does, and see what is left of the hidden message.
import { useEffect, useId, useMemo, useState } from "react"
import { MESSAGE, SEAL, bitsKept, brighten, crop, embed, extract, fromHex, halveAndBack, jpeg, makePicture, readText, sealAad, stream, toBytes, type Picture } from "@/lib/stego"
import { PixelCanvas } from "./picture"
import "./st.css"

const cover = makePicture()
const plainPic = embed(cover.px, toBytes(MESSAGE))
const sealedBytes = fromHex(SEAL.blob)
const sealedPic = embed(cover.px, sealedBytes)

type Damage = { id: string; label: string; apply: (p: Picture) => Picture }
const DAMAGE: Damage[] = [
  { id: "none", label: "None", apply: (p) => p },
  { id: "j90", label: "JPEG, quality 90", apply: (p) => jpeg(p, 90) },
  { id: "j50", label: "JPEG, quality 50", apply: (p) => jpeg(p, 50) },
  { id: "b1", label: "Brighter by 1", apply: (p) => brighten(p, 1) },
  { id: "b2", label: "Brighter by 2", apply: (p) => brighten(p, 2) },
  { id: "cb", label: "Cut off the bottom 8 rows", apply: (p) => crop(p, 0, 0, p.w, p.h - 8) },
  { id: "ct", label: "Cut off the top row", apply: (p) => crop(p, 0, 1, p.w, p.h - 1) },
  { id: "rs", label: "Half size, then back", apply: halveAndBack },
]

/** Open the sealed bytes with AES-256-GCM in the browser, covering the picture's upper bits. */
async function openSealed(p: Picture): Promise<string | null> {
  const blob = extract(p.px)
  if (!blob || blob.length < 28) return null
  try {
    const key = await crypto.subtle.importKey("raw", new Uint8Array(fromHex(SEAL.key)), "AES-GCM", false, ["decrypt"])
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: new Uint8Array(blob.slice(0, 12)), additionalData: new Uint8Array(sealAad(p)), tagLength: 128 }, key, new Uint8Array(blob.slice(12)))
    return new TextDecoder().decode(plain)
  } catch {
    return null
  }
}

export function DamageLab() {
  const uid = useId()
  const [id, setId] = useState("none")
  const [sealed, setSealed] = useState(false)
  const [done, setDone] = useState<{ for: Picture; text: string | null } | null>(null)
  const dmg = DAMAGE.find((d) => d.id === id)!
  const base = sealed ? sealedPic : plainPic
  const nbits = sealed ? stream(sealedBytes).length : stream(toBytes(MESSAGE)).length
  const hit = useMemo(() => dmg.apply({ ...cover, px: base }), [dmg, base])
  const kept = bitsKept(base, hit.px, Math.min(nbits, hit.px.length))
  const read = readText(hit.px)

  useEffect(() => {
    if (!sealed) return
    let live = true
    openSealed(hit).then((r) => live && setDone({ for: hit, text: r }))
    return () => { live = false }
  }, [sealed, hit])

  const opened = done && done.for === hit ? done.text : undefined // undefined while checking
  const rows = hit.h
  return (
    <section className="st-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Damage the picture</p>
      <fieldset className="st-ctl">
        <legend>What happens to the picture</legend>
        <div className="st-btns">
          {DAMAGE.map((d) => <button key={d.id} type="button" className="u-btn-quiet" aria-pressed={id === d.id} onClick={() => setId(d.id)}>{d.label}</button>)}
        </div>
      </fieldset>
      <label className="u-toggle"><input type="checkbox" checked={sealed} onChange={(e) => setSealed(e.target.checked)} /> Seal the message with AES-256-GCM before hiding it</label>

      <div className="st-two">
        <figure className="st-fig">
          <PixelCanvas px={base} w={cover.w} h={cover.h} label="The picture as sent" />
          <figcaption><b>As sent</b>, with {sealed ? "the sealed message" : "MEET AT 6"} inside.</figcaption>
        </figure>
        <figure className="st-fig">
          <PixelCanvas px={hit.px} w={hit.w} h={rows} label={`The picture after: ${dmg.label}`} />
          <figcaption><b>After:</b> {dmg.label.toLowerCase()}. It still looks fine.</figcaption>
        </figure>
      </div>

      <div className="u-stats">
        <p><b>{Math.round(kept * 100)}%</b><span>of the {nbits} hidden bits are still right</span></p>
        <p><b>{read.len}</b><span>bytes the length field now claims (we hid {sealed ? sealedBytes.length : MESSAGE.length})</span></p>
        <p><b>{Math.round(bitsKept(cover.px, hit.px, Math.min(cover.px.length, hit.px.length)) * 100)}%</b><span>of all last bits equal the cover&apos;s</span></p>
      </div>

      {sealed ? (
        <p className="st-read is-lock" aria-live="polite">
          <b>Receiver:</b> {opened === undefined ? "checking the seal…" : opened === null ? "rejected. The seal does not fit, so nothing is shown." : `opened: ${opened}`}
        </p>
      ) : (
        <p className="st-read" aria-live="polite">
          <b>Receiver reads:</b> {read.ok ? (read.text === MESSAGE ? `“${read.text}”` : `“${read.text.replace(/[^\x20-\x7e]/g, "·")}” (wrong)`) : "nothing, the length field is impossible"}
        </p>
      )}
      <p className="u-verdict" aria-live="polite">{verdict(id, kept, sealed)}</p>
    </section>
  )
}

function verdict(id: string, kept: number, sealed: boolean) {
  const lost = sealed ? "The sealed message is rejected, which is better than reading garbage: the receiver knows the picture was changed." : "The message is garbled."
  if (id === "none") return "Nothing changed, so every bit is kept."
  if (sealed && (id === "b2" || id === "cb")) return "Every hidden bit is still there, but the seal also covers the picture's size and upper bits, which changed. The receiver rejects it. That is stricter than the message needs, and it is the price of knowing the picture itself was not swapped."
  if (id === "b2") return "Brighter by 2 keeps every last bit, because adding an even number never changes the last bit. Add 1, or anything odd, and every last bit flips."
  if (id === "cb") return "The message sits at the start of the picture, so cutting from the bottom keeps it. Cut from the top and it is gone."
  if (kept > 0.995) return "The message is intact."
  return `${Math.round(kept * 100)}% of the bits survive, which is no better than coin flips for the rest. ${lost}`
}
