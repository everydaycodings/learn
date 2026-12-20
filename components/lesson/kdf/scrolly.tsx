"use client"
// Extract and expand on real bytes for the level 2 scrolly. `show` is one of extract, t1, t2, t3, cut.
import { Scrolly } from "../scrolly"
import { LABELS, SALT, SECRET, extract, expandTrace, fromText } from "@/lib/kdf"
import { KdRun } from "./run"
import "./kd.css"

const INFO = fromText(LABELS.c2s)
const PRK = extract(SALT, SECRET)
const T = expandTrace(PRK, INFO, 70)
type Show = "extract" | "t1" | "t2" | "t3" | "cut"
const HERE: Record<Show, number[]> = { extract: [0, 1, 2], t1: [2, 3, 4], t2: [2, 4, 5], t3: [2, 4, 6], cut: [4, 5, 6, 7] }

function ExpandFigure({ show }: { show: string; cycle: boolean }) {
  const here = HERE[show as Show] ?? []
  const row = (i: number, label: string, node: React.ReactNode) => (
    <div className={`kd-row ${here.includes(i) ? "is-here" : "is-off"}`} aria-current={here.includes(i) ? "step" : undefined}>
      <span>{label}</span>
      {node}
    </div>
  )
  const [b1, b2, b3] = T.blocks
  return (
    <figure className="scr-f kd-pass" role="group" aria-label="Extract and expand on our secret, one value per row">
      <figcaption>Extract, then expand to 70 bytes</figcaption>
      <div className="kd-rows">
        {row(0, "Secret (32 bytes)", <KdRun bytes={SECRET} tone="key" label="Secret" limit={12} />)}
        {row(1, "Salt (public text)", <KdRun bytes={SALT} tone="data" label="Salt" limit={12} />)}
        {row(2, "PRK = HMAC(salt, secret)", <KdRun bytes={PRK} tone="key" label="PRK" limit={12} />)}
        {row(3, "Block 1 = HMAC(PRK, label + 01)", <KdRun bytes={b1.out} tone="key" label="Block 1" limit={12} />)}
        {row(4, "Label (public text)", <KdRun bytes={INFO} tone="data" label="Label" limit={12} />)}
        {row(5, "Block 2 = HMAC(PRK, block 1 + label + 02)", <KdRun bytes={b2.out} tone="key" label="Block 2" limit={12} />)}
        {row(6, "Block 3 = HMAC(PRK, block 2 + label + 03)", <KdRun bytes={b3.out} tone="key" label="Block 3" limit={12} />)}
        {row(7, "First 70 of the 96 bytes joined", <KdRun bytes={T.okm} tone="key" label="Output keying material" limit={12} />)}
      </div>
    </figure>
  )
}

export const KdfScrolly = ({ children }: { children: React.ReactNode }) => <Scrolly Figure={ExpandFigure}>{children}</Scrolly>
