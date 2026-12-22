"use client"
import type { ReactNode } from "react"
import { Scrolly } from "../scrolly"
import { BothRows, CompareRow, SecretRow, StepsTable } from "./compare"
import { ChannelsTable, NoiseTable, SearchTable } from "./tables"
import "./timing.css"

function Figure({ show }: { show: string; cycle: boolean }) {
  if (show === "leak") return <div className="tm-fig u-panel"><StepsTable constantToo={false} /></div>
  if (show === "search") return <div className="tm-fig u-panel"><SearchTable /></div>
  if (show === "noise") return <div className="tm-fig u-panel"><NoiseTable /></div>
  if (show === "accum") return <div className="tm-fig u-panel"><SecretRow /><CompareRow guess="K7QX" mode="xor" title="Constant time, guess K7QX" /></div>
  if (show === "other") return <div className="tm-fig u-panel"><ChannelsTable /></div>
  return <div className="tm-fig u-panel"><BothRows guess="K7XZ" /></div>
}

export function TimingScrolly({ children }: { children: ReactNode }) { return <Scrolly Figure={Figure}>{children}</Scrolly> }
