"use client"
// Level 1 hands-on: change one file and see which hashes change on the way to the root.
import { useId, useMemo, useState } from "react"
import { ArrowCounterClockwise } from "@phosphor-icons/react"
import { FILES, LEAVES, ROOT, fromText, leafHash, short, treeOf, type TNode } from "@/lib/merkle"
import { TreeFigure, type Roles } from "./tree"
import "./merkle.css"

const BASE = treeOf(LEAVES)
const NAMES = FILES.map((f) => f.name)
const flat = (n: TNode): TNode[] => (n.kids ? [n, ...flat(n.kids[0]), ...flat(n.kids[1])] : [n])
const ORIGINAL = new Map(flat(BASE).map((n) => [n.key, n.hash]))

export function EditTree() {
  const uid = useId()
  const [index, setIndex] = useState(2)
  const [texts, setTexts] = useState(FILES.map((f) => f.text))

  const r = useMemo(() => {
    const tree = treeOf(texts.map((t) => leafHash(fromText(t))))
    const nodes = flat(tree)
    const changed = nodes.filter((n) => n.hash !== ORIGINAL.get(n.key))
    const roles: Roles = Object.fromEntries(changed.map((n) => [n.key, "changed" as const]))
    return { tree, nodes, roles, changed }
  }, [texts])
  const edited = texts.map((t, i) => t !== FILES[i].text)
  const reset = () => setTexts(FILES.map((f) => f.text))

  const total = r.nodes.length
  const verdict = r.changed.length === 0
    ? `Nothing has changed, so all ${total} hashes are the same as before. Edit a file to see what happens.`
    : `${r.changed.length} of ${total} hashes changed: ${r.changed.length === 4 && edited.filter(Boolean).length === 1 ? "the file's own hash and the 3 hashes above it, up to the root" : "every hash on a path from a changed file up to the root"}. The other ${total - r.changed.length} are the same as before. The root is now ${short(r.tree.hash)}, and it was ${short(ROOT)}.`

  return (
    <section className="mk-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Change a file and watch the hashes</p>
      <div className="mk-ctl">
        <div className="u-field">
          <label htmlFor={`${uid}-f`}>File to change</label>
          <select id={`${uid}-f`} value={index} onChange={(e) => setIndex(+e.target.value)}>
            {NAMES.map((n, i) => <option key={n} value={i}>{n}{edited[i] ? " (changed)" : ""}</option>)}
          </select>
        </div>
        <div className="u-field">
          <label htmlFor={`${uid}-t`}>What {NAMES[index]} says</label>
          <input id={`${uid}-t`} className="mono" value={texts[index]} maxLength={24} spellCheck={false} autoComplete="off" onChange={(e) => setTexts((t) => t.map((x, i) => (i === index ? e.target.value : x)))} />
        </div>
        <button type="button" className="u-link" onClick={reset} disabled={!edited.some(Boolean)}><ArrowCounterClockwise size={14} aria-hidden /> Put the files back</button>
      </div>
      <TreeFigure
        root={r.tree}
        roles={r.roles}
        files={NAMES}
        label={`Tree of eight files. ${r.changed.length} of ${total} hashes differ from the original tree.`}
        legend={[["changed", "Changed since the start"]]}
      />
      <p className="u-verdict" role="status">{verdict}</p>
    </section>
  )
}
