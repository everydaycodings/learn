"use client"
// Level 4 lab: a signed label and a hidden mark on the same picture. Change the picture and see which one survives.
import { useId, useMemo, useState } from "react"
import { LABEL_RECIPIENT, LABEL_SIGNATURE, MASTER, RECIPIENTS, STRENGTH, W, H, brighten, embed, halveAndBack, jpegGray, manifestText, pictureHash, recipientKey, trace } from "@/lib/watermark"
import { f2, gray } from "./data"
import { GrayCanvas } from "./picture"
import "./wm.css"

const sent = embed(gray.px, recipientKey(MASTER, LABEL_RECIPIENT), STRENGTH)
const sentHash = pictureHash(sent)
const short = (h: string) => `${h.slice(0, 10)}…`
type Action = { id: string; label: string; apply: (px: number[]) => number[]; labelCut?: boolean; labelEdited?: boolean }
const ACTIONS: Action[] = [
  { id: "sent", label: "As sent", apply: (p) => p },
  { id: "bright", label: "Brightened by 1", apply: (p) => brighten(p, 1) },
  { id: "jpeg", label: "Saved again as JPEG, quality 90", apply: (p) => jpegGray({ ...gray, px: p }, 90).px },
  { id: "resize", label: "Half size, then back", apply: (p) => halveAndBack({ ...gray, px: p }).px },
  { id: "edit", label: "Label text edited", apply: (p) => p, labelEdited: true },
  { id: "cut", label: "Label cut off", apply: (p) => p, labelCut: true },
]

export function LabelLab() {
  const uid = useId()
  const [id, setId] = useState("bright")
  const a = ACTIONS.find((x) => x.id === id)!
  const px = useMemo(() => a.apply(sent), [a])
  const hash = useMemo(() => pictureHash(px), [px])
  const t = useMemo(() => trace(px, W, H, MASTER, RECIPIENTS), [px])
  const named = t.accused
  const sigOk = !a.labelEdited
  const matches = hash === sentHash
  const labelLine = a.labelCut
    ? "No label. There is nothing to check, and nothing says who made the picture."
    : !sigOk
      ? "Rejected: the signature does not fit the edited text. Anyone who changes the label breaks it."
      : matches
        ? "Accepted: the signature fits the label, and the picture's hash is the one inside it."
        : `Rejected: the signature fits the label, but the picture's hash ${short(hash)} is not the ${short(sentHash)} written in it.`
  const markLine = named.length ? `Found: it names recipient ${named.join(", ")} (score ${f2(t.z[named[0]])}, limit ${f2(t.limit)}).` : `Not found: the best score is ${f2(Math.max(...t.z))}, below the limit ${f2(t.limit)}.`
  return (
    <section className="wm-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>A signed label and a hidden mark on one picture</p>
      <fieldset className="wm-ctl">
        <legend>What happens to the picture or its label</legend>
        <div className="wm-btns">
          {ACTIONS.map((x) => <button key={x.id} type="button" className="u-btn-quiet" aria-pressed={id === x.id} onClick={() => setId(x.id)}>{x.label}</button>)}
        </div>
      </fieldset>
      <div className="wm-two">
        <figure className="wm-fig">
          <GrayCanvas px={px} w={W} h={H} label={`The picture after: ${a.label}`} />
          <figcaption><b>Picture:</b> {a.label.toLowerCase()}. Hash {short(hash)}.</figcaption>
        </figure>
        <div className="wm-fig">
          <p className="wm-read"><b>Signed label</b><br />{a.labelCut ? "(removed)" : a.labelEdited ? manifestText(sent, "Someone Else") : manifestText(sent)}<br /><small>Signature {LABEL_SIGNATURE.slice(0, 24)}…</small></p>
        </div>
      </div>
      <div className="wm-two">
        <p className="wm-read"><b>Label check:</b> {labelLine}</p>
        <p className="wm-read"><b>Hidden mark:</b> {markLine}</p>
      </div>
      <p className="u-verdict" aria-live="polite">
        {a.id === "sent" ? "Both agree: the label is accepted and the mark names recipient 5." : a.labelCut || a.labelEdited ? "The mark does not depend on the label. The label depends on its text and on every grey value." : matches ? "" : "The label broke with one changed value. Whether the mark survives depends on how hard the picture was hit."}
      </p>
    </section>
  )
}
