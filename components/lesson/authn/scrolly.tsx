"use client"
import type { ReactNode } from "react"
import { Scrolly } from "../scrolly"
import { STAGES, LoopFigure } from "./loop"
import "./authn.css"

function Figure({ show }: { show: string; cycle: boolean }) {
  const i = STAGES.findIndex((s) => s.id === show)
  return <LoopFigure active={i} label={`Login loop, step ${i + 1}: ${STAGES[i]?.t ?? ""}`} />
}
export function AuthnScrolly({ children }: { children: ReactNode }) { return <Scrolly Figure={Figure}>{children}</Scrolly> }
