"use client"
// The from-scratch listing on the step player, with block 2's transaction as a live input.
import { useMemo, useState } from "react"
import { ArrowCounterClockwise } from "@phosphor-icons/react"
import type { CodeListing } from "@/lib/lesson-types"
import { CHAIN, K, TXS, blockHash, firstBad, merkleRoot, mine, sha, short, tamper, zeroBits, EDITED_TXS } from "@/lib/chain"
import { StepPlayer, type PlayerStep } from "../step-player"
import { ZeroHash } from "./blocks"
import "./chain.css"

const DEFAULT = TXS[1][0]

export function ChainStepper({ listings }: { listings: CodeListing[] }) {
  const [typed, setTyped] = useState(DEFAULT)
  const steps: PlayerStep[] = useMemo(() => {
    const txs = [typed]
    const prev = CHAIN.hashes[0]
    const root = merkleRoot(txs)
    const old = blockHash({ txs, prev, nonce: CHAIN.blocks[1].nonce })
    const m = mine(prev, txs, K)
    const t = tamper(1, EDITED_TXS, "remine")
    const bad = firstBad([CHAIN.blocks[0], { ...CHAIN.blocks[1], txs: EDITED_TXS }, ...CHAIN.blocks.slice(2)], K)
    return [
      {
        title: "Hash the block's parts",
        region: "hash",
        figure: (
          <div className="chain-stp">
            <p><span className="chain-l">payment</span><span>{typed}</span></p>
            <p><span className="chain-l">its hash</span><span className="mono">{short(sha(typed))}…</span></p>
            <p><span className="chain-l">root</span><span className="mono">{short(root)}… (one payment: the root is its hash)</span></p>
            <p><span className="chain-l">hashed</span><span className="mono">{short(prev)}… | {short(root)}… | {CHAIN.blocks[1].nonce}</span></p>
            <p><span className="chain-l">hash</span><span className="mono"><ZeroHash hash={old} />… ({zeroBits(old)} zero bits)</span></p>
          </div>
        ),
        text: <p>The block&apos;s hash covers the link, the Merkle root and the nonce, joined with bars. Change the payment under the stepper and the root, and so the hash, change. With the lesson&apos;s payment and nonce 84 the hash has {zeroBits(CHAIN.hashes[1])} zero bits.</p>,
      },
      {
        title: "Search for a nonce",
        region: "mine",
        figure: (
          <div className="chain-stp">
            <p><span className="chain-l">needed</span><span>{K} zero bits, on average {2 ** K} tries</span></p>
            <p><span className="chain-l">found</span><span>nonce {m.block.nonce} after {m.tries} tries</span></p>
            <p><span className="chain-l">hash</span><span className="mono"><ZeroHash hash={m.hash} />…</span></p>
          </div>
        ),
        text: <p>Start at nonce 0 and add 1 until the hash has {K} zero bits. For this payment it took {m.tries} tries. No step is skipped, and nothing tells you in advance which nonce wins.</p>,
      },
      {
        title: "Check a chain",
        region: "verify",
        figure: (
          <div className="chain-stp">
            <p><span className="chain-l">chain</span><span>four blocks, block 2 edited to “{EDITED_TXS[0]}”, nonce kept</span></p>
            <p><span className="chain-l">result</span><span>{bad ? `first bad block is ${bad.index + 1} (${bad.why})` : "no bad block"}</span></p>
          </div>
        ),
        text: <p>The checker walks the blocks in order. For each it asks two questions: does <em>points at</em> equal the hash of the block before, and does its own hash start with {K} zero bits? The edited block 2 fails the second.</p>,
      },
      {
        title: "Try to cover the edit",
        region: "run",
        figure: (
          <div className="chain-stp">
            <p><span className="chain-l">redo</span><span>blocks 2 to 4 mined again: {t.tries} tries</span></p>
            <p><span className="chain-l">first time</span><span>{CHAIN.tries.slice(1).reduce((a, b) => a + b, 0)} tries</span></p>
          </div>
        ),
        text: <p>Mining block 2 again alone leaves block 3 pointing at the old hash, so the break moves one block later. To hide the edit, every block after it must be mined again.</p>,
      },
    ]
  }, [typed])
  return (
    <StepPlayer
      label="Build and check a small chain"
      listings={listings}
      steps={steps}
      checkedLabel="Run in all five languages, with the same output printed each time. The hash values match SHA-256 from node:crypto."
      header={
        <div className="chain-ctl">
          <div className="u-field">
            <label htmlFor="chain-stepper-tx">Payment in block 2</label>
            <input id="chain-stepper-tx" value={typed} onChange={(e) => setTyped(e.target.value)} spellCheck={false} autoComplete="off" />
          </div>
          <button type="button" className="u-btn-quiet" onClick={() => setTyped(DEFAULT)}><ArrowCounterClockwise size={16} aria-hidden /> Reset</button>
        </div>
      }
    />
  )
}
