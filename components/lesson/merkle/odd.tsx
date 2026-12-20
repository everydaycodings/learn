"use client"
// Two ways to handle an odd number of leaves, on the lists [a, b, c] and [a, b, c, c], and what the tag bytes keep apart.
import { useId, useState } from "react"
import { LEAVES, fromHex, leafHash, short, treeOf, verifySides, world } from "@/lib/merkle"
import { TreeFigure } from "./tree"
import "./merkle.css"

const [A, B, C] = LEAVES.slice(0, 3)
const LISTS = [
  { hashes: [A, B, C], files: ["a.txt", "b.txt", "c.txt"], name: "[a, b, c]" },
  { hashes: [A, B, C, C], files: ["a.txt", "b.txt", "c.txt", "c.txt"], name: "[a, b, c, c]" },
]
const RULES = [
  { id: "split" as const, name: "RFC 9162: split at a power of two", note: "A lone hash goes up alone." },
  { id: "duplicate" as const, name: "Bitcoin: pair the last with itself", note: "A lone hash is paired with a copy of itself." },
]

export function OddLeaves() {
  const uid = useId()
  const [rule, setRule] = useState<"split" | "duplicate">("split")
  const trees = LISTS.map((l) => treeOf(l.hashes, rule))
  const same = trees[0].hash === trees[1].hash
  const names = (files: string[]) => (rule === "duplicate" && files.length % 2 === 1 ? [...files, "copy of c.txt"] : files)
  return (
    <section className="mk-lab u-panel" aria-labelledby={`${uid}-h`}>
      <fieldset className="mk-ctl mk-pick">
        <legend id={`${uid}-h`}>How an odd hash is handled</legend>
        {RULES.map((r) => <button key={r.id} type="button" className="u-btn-quiet" aria-pressed={rule === r.id} onClick={() => setRule(r.id)}>{r.name}</button>)}
      </fieldset>
      <div className="mk-two">
        {LISTS.map((l, i) => (
          <div key={l.name} className="mk-col">
            <h3 className="mk-h">The list {l.name}</h3>
            <TreeFigure root={trees[i]} files={names(l.files)} labelWidth={88}
              label={`Tree of the list ${l.name} under the ${rule === "split" ? "RFC 9162" : "Bitcoin"} rule. Its root is ${short(trees[i].hash)}.`} />
            <p className="u-cap">Root <span className="mono">{short(trees[i].hash)}</span></p>
          </div>
        ))}
      </div>
      <p className="u-cap">{RULES.find((r) => r.id === rule)!.note} Dashed boxes are copies.</p>
      <p className="u-verdict" role="status">
        {same
          ? `The two lists have the same root, ${short(trees[0].hash)}. One root now stands for two different lists.`
          : `The two lists have different roots, ${short(trees[0].hash)} and ${short(trees[1].hash)}. Each root stands for exactly one list.`}
      </p>
    </section>
  )
}
/** A 64-byte "file" that is really two hashes written one after the other: does it pass as an inner node of the tree? */
export function TagDemo() {
  const uid = useId()
  const [tags, setTags] = useState(false)
  const w = world(tags)
  const [left, right, up] = [w.levels[1][0], w.levels[1][1], w.levels[2][0]]
  const file = [...fromHex(left), ...fromHex(right)]
  const asLeaf = leafHash(file, tags)
  const same = asLeaf === up
  const climbs = verifySides(asLeaf, [{ hash: w.levels[2][1], side: "right" }], w.root, tags)
  return (
    <section className="mk-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Tag bytes</p>
      <label className="u-toggle"><input type="checkbox" checked={tags} onChange={(e) => setTags(e.target.checked)} /> Put a tag byte in front: 00 for a file, 01 for a pair</label>
      <dl className="mk-rows">
        <div><dt>Inside the tree: the hash of the pair {short(left)} and {short(right)}</dt><dd className="mono">{short(up)}</dd></div>
        <div><dt>A file of 64 bytes: those same two hashes, one after the other. Its leaf hash is</dt><dd className="mono">{short(asLeaf)}</dd></div>
        <div><dt>Are they equal?</dt><dd>{same ? "Yes" : "No"}</dd></div>
        <div><dt>Send this file with a proof of one hash ({short(w.levels[2][1])}, on the right). Does it climb to the root, {short(w.root)}?</dt><dd>{climbs ? "Yes" : "No"}</dd></div>
      </dl>
      <p className="u-verdict" role="status">
        {same
          ? "Without tag bytes, a 64-byte file that is two hashes looks exactly like the pair above it. A verifier that does not know how tall the tree is accepts it as a file in a tree of two."
          : "With the tags, the file is hashed with 00 and the pair with 01. The two hashes cannot be equal, so a file cannot stand in for an inner node."}
      </p>
    </section>
  )
}
