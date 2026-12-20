"use client"
// The two-pass figure for the Level 2 scrolly. `show` is one of key, ipad, inner, opad, outer.
import { Scrolly } from "../scrolly"
import { EXAMPLE_KEY, EXAMPLE_MESSAGE, hmacTrace } from "@/lib/hmac"
import { HexRun } from "./hex-run"
import "./hm.css"

const T = hmacTrace(EXAMPLE_KEY, EXAMPLE_MESSAGE)
type Show = "key" | "ipad" | "inner" | "opad" | "outer"
// which rows each step is about
const HERE: Record<Show, number[]> = { key: [0], ipad: [0, 1], inner: [1, 2, 3], opad: [0, 4], outer: [3, 4, 5] }

function PassFigure({ show }: { show: string; cycle: boolean }) {
  const here = HERE[show as Show] ?? []
  const row = (i: number, label: string, node: React.ReactNode) => (
    <div className={`hm-row ${here.includes(i) ? "is-here" : "is-off"}`} aria-current={here.includes(i) ? "step" : undefined}>
      <span>{label}</span>
      {node}
    </div>
  )
  return (
    <figure className="scr-f hm-pass" role="group" aria-label="HMAC of our message, one value per row">
      <figcaption>HMAC of our message, step by step</figcaption>
      <div className="hm-rows">
        {row(0, "Key block: our key, then zeros (64 bytes)", <HexRun bytes={T.block} tone="key" label="Key block" limit={12} />)}
        {row(1, "Key block ⊕ 36 = inner key", <HexRun bytes={T.ipadKey} tone="key" label="Inner key" limit={12} />)}
        {row(2, "Message", <HexRun bytes={EXAMPLE_MESSAGE} tone="data" label="Message" limit={16} />)}
        {row(3, "Inner hash = SHA-256(inner key, message)", <HexRun bytes={T.inner} tone="data" label="Inner hash" limit={12} />)}
        {row(4, "Key block ⊕ 5c = outer key", <HexRun bytes={T.opadKey} tone="key" label="Outer key" limit={12} />)}
        {row(5, "Tag = SHA-256(outer key, inner hash)", <HexRun bytes={T.tag} tone="data" label="Tag" limit={12} />)}
      </div>
    </figure>
  )
}

export const HmacScrolly = ({ children }: { children: React.ReactNode }) => <Scrolly Figure={PassFigure}>{children}</Scrolly>
