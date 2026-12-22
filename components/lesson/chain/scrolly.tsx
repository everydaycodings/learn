"use client"
import type { ReactNode } from "react"
import { Scrolly } from "../scrolly"
import { CHAIN, TXS, ZERO, chainWork, expectedTries, headerText, merkleRoot, sha, short } from "@/lib/chain"
import { ZeroHash } from "./blocks"
import "./chain.css"

const B1 = CHAIN.blocks[0]
const LEAVES = TXS[0].map(sha)
const WORK_KS = [4, 8, 12, 16, 20]
const FORK_A = [8, 8, 8]
const FORK_B = [12, 12]

function Anatomy() {
  return (
    <div className="chain-fig">
      <p className="chain-h">Block 1, taken apart</p>
      <div className="chain-stp">
        {TXS[0].map((t, i) => <p key={t}><span className="chain-l">payment {i + 1}</span><span>{t} <span className="u-cap">hash {short(LEAVES[i])}…</span></span></p>)}
        <p><span className="chain-l">root</span><span>hash of the two hashes side by side: <span className="mono">{short(merkleRoot(TXS[0]))}…</span></span></p>
        <p><span className="chain-l">header</span><span className="mono">{headerText(B1).split("|").map((x, i) => (i === 2 ? x : short(x) + "…")).join(" | ")}</span></p>
        <p><span className="chain-l">hash</span><span className="mono"><ZeroHash hash={CHAIN.hashes[0]} />… (starts with {CHAIN.hashes[0].match(/^0*/)![0].length} zero digits)</span></p>
        <p><span className="chain-l">previous</span><span className="mono">{ZERO.slice(0, 6)}… (the first block has none)</span></p>
      </div>
    </div>
  )
}

function Work() {
  return (
    <div className="chain-fig">
      <p className="chain-h">Average tries for k zero bits</p>
      {WORK_KS.map((k) => (
        <div key={k} className="chain-bar">
          <span>{k} bits</span>
          <i style={{ width: `${Math.round((k / 20) * 100)}%` }} aria-hidden />
          <span className="num">{expectedTries(k).toLocaleString("en-US")} tries</span>
        </div>
      ))}
      <p className="u-cap">The bar shows the number of bits. The number beside it doubles with every added bit.</p>
    </div>
  )
}

function Fork() {
  const max = chainWork(FORK_B)
  const rows: [string, number[]][] = [["Chain A", FORK_A], ["Chain B", FORK_B]]
  return (
    <div className="chain-fig">
      <p className="chain-h">Two competing chains</p>
      {rows.map(([name, ks]) => (
        <div key={name} className="chain-bar">
          <span>{name}</span>
          <i style={{ width: `${Math.max(2, Math.round((chainWork(ks) / max) * 100))}%` }} aria-hidden />
          <span className="num">{ks.length} blocks, {chainWork(ks).toLocaleString("en-US")} work</span>
        </div>
      ))}
      <p className="u-cap">Chain A has more blocks of {FORK_A[0]} zero bits. Chain B has fewer blocks of {FORK_B[0]} zero bits. Bar length is total work.</p>
    </div>
  )
}

function Figure({ show }: { show: string; cycle: boolean }) {
  if (show === "anatomy") return <Anatomy />
  if (show === "work") return <Work />
  return <Fork />
}

export function ChainScrolly({ children }: { children: ReactNode }) { return <Scrolly Figure={Figure}>{children}</Scrolly> }
