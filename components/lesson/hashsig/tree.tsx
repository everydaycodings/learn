"use client"
// A tree of four one-time keys. Pick the leaf that signs and see which hashes the verifier needs and what it computes.
import { useId, useState } from "react"
import { HEIGHT, MESSAGE, short, treeSign, treeTrace, treeVerify, rootOf } from "@/lib/hashsig"
import { TREE } from "./data"
import "./hashsig.css"

const ROOT = rootOf(TREE)
// node centres: leaves at y 150, middle at y 85, root at y 20
const LX = [50, 130, 210, 290]
const POS = [
  [LX.map((x) => [x, 150]), 0],
  [[[90, 85], [250, 85]], 0],
  [[[170, 22]], 0],
] as const

export function TreeFigure() {
  const uid = useId()
  const [i, setI] = useState(1)
  const s = treeSign(TREE, i, MESSAGE)
  const trace = treeTrace(s)
  const ok = treeVerify(ROOT, HEIGHT, MESSAGE, s)
  const onPath = (lvl: number, n: number) => (n === i >> lvl)
  const sibling = (lvl: number, n: number) => lvl < HEIGHT && n === ((i >> lvl) ^ 1)
  return (
    <section className="hs-tree u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>A tree of four one-time keys and the path for one signature</p>
      <div className="hs-seg" role="group" aria-label="Which one-time key signs">
        {[0, 1, 2, 3].map((n) => <button key={n} type="button" className="u-btn-quiet" aria-pressed={i === n} onClick={() => setI(n)}>Key {n} signs</button>)}
      </div>
      <svg className="hs-treesvg" viewBox="0 0 340 180" role="img" aria-label={`A tree with 4 leaves. Key ${i} signs. Its signature carries the sibling hashes ${s.path.map(short).join(" and ")}. The verifier hashes up to the root ${short(ROOT)}.`}>
        {[0, 1, 2, 3].map((n) => <line key={`a${n}`} className={`hs-tl${onPath(0, n) ? " is-on" : ""}`} x1={LX[n]} y1={136} x2={POS[1][0][n >> 1][0]} y2={99} />)}
        {[0, 1].map((n) => <line key={`b${n}`} className={`hs-tl${onPath(1, n) ? " is-on" : ""}`} x1={POS[1][0][n][0]} y1={71} x2={170} y2={36} />)}
        {POS.map(([pts], lvl) =>
          pts.map(([x, y], n) => {
            const cls = onPath(lvl, n) ? "is-calc" : sibling(lvl, n) ? "is-path" : ""
            const hash = lvl === 0 ? TREE.levels[0][n] : TREE.levels[lvl][n]
            return (
              <g key={`${lvl}${n}`}>
                <rect className={`hs-tn ${lvl === 0 ? "is-leaf " : ""}${lvl === 2 ? "is-root " : ""}${cls}`} x={x - 30} y={y - 14} width={60} height={28} rx={6} />
                <text className="hs-tt" x={x} y={y + 4} textAnchor="middle">{short(hash)}</text>
                {lvl === 0 && <text className="hs-tc" x={x} y={y + 28} textAnchor="middle">key {n}</text>}
                {lvl === 2 && <text className="hs-tc" x={x + 52} y={y + 4} textAnchor="start">root</text>}
              </g>
            )
          }),
        )}
      </svg>
      <ol className="hs-steps">
        <li>The verifier hashes the one-time public key that came with the signature. That gives leaf {i}, <span className="mono">{short(trace[0])}</span>.</li>
        {s.path.map((sib, h) => (
          <li key={h}>Sibling <span className="mono">{short(sib)}</span> goes on the {((i >> h) & 1) === 0 ? "right" : "left"} (key {i} is {((i >> h) & 1) === 0 ? "a left" : "a right"} child at this level). The hash of the pair is <span className="mono">{short(trace[h + 1])}</span>{h === HEIGHT - 1 ? ", the root." : "."}</li>
        ))}
      </ol>
      <p className="u-verdict" role="status" aria-live="polite">
        {ok ? `The result, ${short(trace[HEIGHT])}, equals the published root ${short(ROOT)}. Accepted. The signature carries 8 secrets, a one-time public key of 16 hashes and ${HEIGHT} path hashes.` : "The root does not match."}
      </p>
      <p className="u-cap">Hashes are the first 6 hex digits. Solid marks lie on the verifier&apos;s path, dashed marks are the siblings the signature carries. The published public key is only the root.</p>
    </section>
  )
}
