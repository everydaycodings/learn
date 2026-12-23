"use client"
import type { ReactNode } from "react"
import { Scrolly } from "../scrolly"
import { ManifestFigure } from "./text"
import "./mn.css"

function Figure({ show }: { show: string; cycle: boolean }) {
  return <ManifestFigure show={show} />
}

export function ManifestScrolly({ children }: { children: ReactNode }) {
  return <Scrolly Figure={Figure}>{children}</Scrolly>
}
