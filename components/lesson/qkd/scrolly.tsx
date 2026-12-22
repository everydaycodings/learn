"use client"
import type { ReactNode } from "react"
import { Scrolly } from "../scrolly"
import { PhotonTable } from "./parts"
import { SEED } from "@/lib/qkd"
import "./qkd.css"

function Figure({ show }: { show: string; cycle: boolean }) {
  const t = (cols: ("alice" | "bob" | "kept" | "eve")[], eve: boolean, caption: string) => <PhotonTable seed={SEED} rows={12} cols={cols} eve={eve} caption={caption} />
  if (show === "send") return t(["alice"], false, "Alice's first 12 photons: a random bit in a random basis")
  if (show === "measure") return t(["alice", "bob"], false, "Bob measures each photon in a basis he picks at random")
  if (show === "sift") return t(["alice", "bob", "kept"], false, "Bases announced, bits kept back: only the same-basis rows stay")
  if (show === "eve") return t(["alice", "eve", "bob", "kept"], true, "The same 12 photons with Eve in the middle")
  return t(["alice", "bob", "kept"], false, "The same 12 photons, no Eve")
}
export function QkdScrolly({ children }: { children: ReactNode }) { return <Scrolly Figure={Figure}>{children}</Scrolly> }
