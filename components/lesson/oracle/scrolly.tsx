"use client"
import type { ReactNode } from "react"
import { Scrolly } from "../scrolly"
import { Flow, scene } from "./flow"
import { CostFigure, RepliesTable } from "./tables"
import "./oracle.css"

const PLAIN = scene("split", "none")

function Figure({ show }: { show: string; cycle: boolean }) {
  if (show === "decrypt") return <Flow s={PLAIN} stage={3} />
  if (show === "check") return <Flow s={PLAIN} stage={5} />
  if (show === "replies") return <RepliesTable />
  return <CostFigure />
}

export function OracleScrolly({ children }: { children: ReactNode }) {
  return <Scrolly Figure={Figure}>{children}</Scrolly>
}
