"use client"
// Level 4: a log that grows. Pick how many entries the log had when you last saw its head, and see the consistency proof to the head of eight.
import { useId, useMemo, useState } from "react"
import { FILES, LEAVES, ROOT, consistencyProof, fromText, leafHash, rootOf, short, treeOf, verifyConsistency, type TNode } from "@/lib/merkle"
import { TreeFigure, leavesOf, type Roles } from "./tree"
import "./merkle.css"

const NAMES = FILES.map((f) => f.name)
const flat = (n: TNode): TNode[] => (n.kids ? [n, ...flat(n.kids[0]), ...flat(n.kids[1])] : [n])

export function Consistency() {
  const uid = useId()
  const [old, setOld] = useState(5)
  const [rewrite, setRewrite] = useState(false)
  const r = useMemo(() => {
    const leaves = rewrite ? [leafHash(fromText("alpha!")), ...LEAVES.slice(1)] : LEAVES // a log that quietly changed a.txt
    const tree = treeOf(leaves)
    const head = rootOf(LEAVES.slice(0, old)) // the head we saved earlier
    const proof = consistencyProof(old, leaves)
    const ok = verifyConsistency(old, 8, head, tree.hash, proof)
    const roles: Roles = {}
    leavesOf(tree).forEach((l, i) => { if (i < old) roles[l.key] = "old" })
    for (const n of flat(tree)) if (proof.includes(n.hash)) roles[n.key] = "sib"
    return { tree, head, proof, ok, roles, newHead: tree.hash }
  }, [old, rewrite])
  return (
    <section className="mk-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Consistency proof between two heads</p>
      <div className="mk-ctl">
        <div className="u-field">
          <label htmlFor={`${uid}-o`}>Entries in the log when you saved its head</label>
          <select id={`${uid}-o`} value={old} onChange={(e) => setOld(+e.target.value)}>
            {[1, 2, 3, 4, 5, 6, 7].map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </div>
        <label className="u-toggle"><input type="checkbox" checked={rewrite} onChange={(e) => setRewrite(e.target.checked)} /> The log secretly changed a.txt</label>
      </div>
      <TreeFigure root={r.tree} roles={r.roles} files={NAMES}
        label={`The log now has eight entries. The consistency proof from ${old} entries has ${r.proof.length} hashes.`}
        legend={[["old", `Entries you saw (the first ${old})`], ["sib", "In the consistency proof"]]} />
      <p className="u-cap">You saved the head <span className="mono">{short(r.head)}</span> when the log had {old} {old === 1 ? "entry" : "entries"}. The log now says its head is <span className="mono">{short(r.newHead)}</span>, and gives you {r.proof.length} {r.proof.length === 1 ? "hash" : "hashes"}: {r.proof.length ? r.proof.map(short).join(", ") : "none"}.</p>
      <p className="u-verdict" role="status">
        {r.ok
          ? `From those ${r.proof.length} hashes you rebuild the old head, ${short(r.head)}, and the new head, ${short(r.newHead)}. Both match, so the first ${old} entries are unchanged.`
          : `The old head and the new head cannot both be rebuilt from those hashes. Refused: the log is not showing the same first ${old} entries. ${rewrite ? "It changed a.txt." : ""}`}
        {old === 8 ? "" : ""}
      </p>
      <p className="u-cap">For comparison, the head of the real 8-entry tree is <span className="mono">{short(ROOT)}</span>.</p>
    </section>
  )
}
