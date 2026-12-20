"use client"
// The from-scratch listing on the generic step player: leaf, pair, root, proof and check, with a file you can change.
import { useMemo, useState } from "react"
import { ArrowCounterClockwise } from "@phosphor-icons/react"
import { FILES, LEAVES, ROOT, fromText, leafHash, nodeHash, proof, toHex, treeOf, verifyTrace } from "@/lib/merkle"
import type { CodeListing } from "@/lib/lesson-types"
import { StepPlayer, type PlayerStep } from "../step-player"
import { TreeFigure, proofRoles } from "./tree"
import "./merkle.css"

const TREE = treeOf(LEAVES)
const NAMES = FILES.map((f) => f.name)

export function MerkleStepper({ listings }: { listings: CodeListing[] }) {
  const [index, setIndex] = useState(2)
  const [typed, setTyped] = useState(FILES[2].text)
  const pick = (i: number) => { setIndex(i); setTyped(FILES[i].text) }

  const steps: PlayerStep[] = useMemo(() => {
    const sp = proof(index, LEAVES)
    const trace = verifyTrace(leafHash(fromText(typed)), sp)
    const ok = trace[trace.length - 1] === ROOT
    return [
      {
        title: "Hash one file, with its tag",
        region: "leaf",
        figure: (
          <div className="mk-stp">
            <p><span className="mk-stp-l">tag</span><span className="mono">00</span></p>
            <p><span className="mk-stp-l">file</span><span className="mono">{toHex(fromText(typed))}</span><span className="u-cap">({typed})</span></p>
            <p><span className="mk-stp-l">hash</span><span className="mono">{leafHash(fromText(typed))}</span></p>
          </div>
        ),
        text: <p>The byte 00 goes in front of the file&apos;s bytes, and SHA-256 hashes the lot. Change the text under the stepper and this hash changes.</p>,
      },
      {
        title: "Hash a pair, with its tag",
        region: "node",
        figure: (
          <div className="mk-stp">
            <p><span className="mk-stp-l">tag</span><span className="mono">01</span></p>
            <p><span className="mk-stp-l">left</span><span className="mono">{LEAVES[0]}</span></p>
            <p><span className="mk-stp-l">right</span><span className="mono">{LEAVES[1]}</span></p>
            <p><span className="mk-stp-l">hash</span><span className="mono">{nodeHash(LEAVES[0], LEAVES[1])}</span></p>
          </div>
        ),
        text: <p>The tag 01, then the left hash, then the right hash, as 32 bytes each. Here a.txt and b.txt. Swap left and right and you get a different hash.</p>,
      },
      {
        title: "Find the root",
        region: "root",
        figure: <TreeFigure root={TREE} files={NAMES} compact label={`Tree of eight files with root ${ROOT.slice(0, 6)}`} />,
        text: <p>The function splits the list at the largest power of two below its length, finds the root of each half, and pairs them. For 8 files that is 4 and 4. The root is <span className="mono">{ROOT}</span>.</p>,
      },
      {
        title: `Collect the proof for ${NAMES[index]}`,
        region: "proof",
        figure: (
          <div className="mk-stp">
            <TreeFigure root={TREE} roles={proofRoles(TREE, index)} files={NAMES} compact label={`Proof for ${NAMES[index]}: ${sp.length} hashes`} />
            {sp.map((s, i) => <p key={i}><span className="mk-stp-l">{s.side}</span><span className="mono">{s.hash}</span></p>)}
          </div>
        ),
        text: <p>The same split, followed down to the file. At each split the half the file is not in is folded into one hash and added to the proof, with its side. That makes {sp.length} hashes, {sp.length * 32} bytes. The file is the first box above the stepper.</p>,
      },
      {
        title: "Check it against the root",
        region: "verify",
        figure: (
          <div className="mk-stp">
            {trace.map((h, i) => <p key={i}><span className="mk-stp-l">{i === 0 ? "file" : `level ${i}`}</span><span className="mono">{h}</span></p>)}
            <p className="u-verdict" role="status">{ok ? "The last hash equals the root: accepted." : "The last hash is not the root: rejected."}</p>
          </div>
        ),
        text: <p>Hash the file you were given, then climb: pair with each sibling on the side the proof names. The result must equal the root you trust. The root never comes from the sender of the proof.</p>,
      },
    ]
  }, [index, typed])

  const header = (
    <>
      <div className="u-field">
        <label htmlFor="mk-sel">File to prove</label>
        <select id="mk-sel" value={index} onChange={(e) => pick(+e.target.value)}>{NAMES.map((n, i) => <option key={n} value={i}>{n}</option>)}</select>
      </div>
      <div className="u-field">
        <label htmlFor="mk-typed">What the file says when checked</label>
        <input id="mk-typed" className="mono" value={typed} maxLength={24} onChange={(e) => setTyped(e.target.value)} spellCheck={false} autoComplete="off" />
      </div>
      <div className="sp-wide">
        <button type="button" className="u-link" onClick={() => pick(index)} disabled={typed === FILES[index].text}><ArrowCounterClockwise size={14} aria-hidden /> Put the text back</button>
      </div>
    </>
  )
  return <StepPlayer label="A Merkle tree step by step" listings={listings} steps={steps} header={header} checkedLabel="Run here: leaf and pair hashes, the root of 8 files, a proof and its check" />
}
