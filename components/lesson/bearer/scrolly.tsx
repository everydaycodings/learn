"use client"
import type { ReactNode } from "react"
import { Scrolly } from "../scrolly"
import { FamilyFig, LookupFig, PairFig, RequestFig } from "./figures"
import "./br.css"

function Figure({ show }: { show: string; cycle: boolean }) {
  if (show === "lookup") return <LookupFig />
  if (show === "pair") return <PairFig />
  if (show === "chain") return <FamilyFig show="chain" />
  if (show === "reuse") return <FamilyFig show="reuse" />
  return <RequestFig />
}
export function BearerScrolly({ children }: { children: ReactNode }) { return <Scrolly Figure={Figure}>{children}</Scrolly> }
