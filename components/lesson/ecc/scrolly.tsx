"use client"
// The figure for the "how adding works" scrolly. `show` is chord, reflect, tangent, mirror or clock.
import type { ReactNode } from "react"
import { Scrolly } from "../scrolly"
import { DotGrid } from "./dots"
import { SmoothSvg, compute, describe, type Spot } from "./smooth"
import "./ecc.css"

const CASES: Record<string, { p: Spot; q: Spot; steps: 0 | 1 | 2; title: string }> = {
  chord: { p: { x: -1.5, s: 1 }, q: { x: 1, s: -1 }, steps: 1, title: "A line through two points" },
  reflect: { p: { x: -1.5, s: 1 }, q: { x: 1, s: -1 }, steps: 2, title: "Reflect the third crossing" },
  tangent: { p: { x: 0, s: 1 }, q: { x: 0, s: 1 }, steps: 2, title: "Adding a point to itself" },
  mirror: { p: { x: -1.5, s: 1 }, q: { x: -1.5, s: -1 }, steps: 1, title: "A vertical line" },
}

function EcFigure({ show }: { show: string; cycle: boolean }) {
  let body: ReactNode
  let title: string
  if (show === "clock") {
    title = "The same curve on a clock of 17"
    body = <DotGrid trail={5} labelled={5} mirror label="The 18 points of y² = x³ + 2x + 2 on a 17 by 17 grid, with G to 5G joined" />
  } else {
    const k = CASES[show]
    title = k.title
    const c = compute(k.p, k.q)
    body = <SmoothSvg c={c} steps={k.steps} role="img" aria-label={`${title}. ${describe(c)}`} />
  }
  return (
    <figure className="scr-f ec-sf" role="group" aria-label={title}>
      <figcaption>{title}</figcaption>
      {body}
    </figure>
  )
}

export function EccScrolly({ children }: { children: ReactNode }) {
  return <Scrolly Figure={EcFigure}>{children}</Scrolly>
}
