"use client"
// Level 2 figures: building the tree one row at a time, and checking one file's proof one step at a time.
import { useId, useMemo, useState } from "react"
import { CaretLeft, CaretRight } from "@phosphor-icons/react"
import { FILES, LEAVES, ROOT, fromText, leafHash, proof, short, treeOf, verifyTrace, type TNode } from "@/lib/merkle"
import { TreeFigure, proofRoles, type Roles } from "./tree"
import "./merkle.css"

const TREE = treeOf(LEAVES)
const NAMES = FILES.map((f) => f.name)
const flat = (n: TNode): TNode[] => (n.kids ? [n, ...flat(n.kids[0]), ...flat(n.kids[1])] : [n])
const ALL = flat(TREE)

const STEPS = [
  { title: "Hash each file", text: <>Each file is hashed by itself, with the byte 00 in front. Eight files give eight hashes, one per file. These are the <b>leaf</b> hashes. c.txt, which says <span className="mono">charlie</span>, becomes <span className="mono">{short(LEAVES[2])}</span>.</> },
  { title: "Pair neighbours and hash each pair", text: <>Take the hashes two at a time: a.txt with b.txt, c.txt with d.txt, and so on. Write the left hash and then the right hash side by side, put the byte 01 in front, and hash all of it. Eight hashes become four. The order matters: the left one comes first.</> },
  { title: "Do it again", text: <>The four hashes are paired and hashed in the same way. Four become two.</> },
  { title: "One hash is left: the root", text: <>The last two are paired once more, and a single hash is left. That is the <b>root</b>, <span className="mono">{short(ROOT)}</span>. It depends on every byte of all eight files, because each hash was made from the ones below it.</> },
]

/** The tree appears one row at a time. */
export function BuildSteps() {
  const uid = useId()
  const [at, setAt] = useState(0)
  const roles: Roles = useMemo(() => Object.fromEntries(ALL.map((n) => [n.key, n.height > at ? "dim" : n.height === at ? "hold" : "old"] as const)), [at])
  const rowCount = (h: number) => ALL.filter((n) => n.height === h).length
  return (
    <section className="mk-lab u-panel" aria-labelledby={`${uid}-h`}>
      <h3 className="mk-h" id={`${uid}-h`}>Step {at + 1} of {STEPS.length}: {STEPS[at].title}</h3>
      <TreeFigure root={TREE} roles={roles} files={NAMES} label={`The tree of eight files, built up to row ${at + 1} of ${STEPS.length}. This row has ${rowCount(at)} hashes.`}
        legend={[["hold", "Made in this step"], ["old", "Made before"], ["dim", "Not made yet"]]} />
      <p className="u-why" role="status">{STEPS[at].text}</p>
      <div className="mk-btns">
        <button type="button" className="u-btn-quiet" onClick={() => setAt((a) => a - 1)} disabled={at === 0}><CaretLeft size={16} aria-hidden /> Back</button>
        <button type="button" className="u-btn" onClick={() => setAt((a) => a + 1)} disabled={at === STEPS.length - 1}>Next <CaretRight size={16} aria-hidden /></button>
      </div>
    </section>
  )
}

/** Choose a file, then climb its proof one step at a time. Change the text and the climb ends somewhere else. */
export function ProofLab() {
  const uid = useId()
  const [index, setIndex] = useState(2)
  const [texts, setTexts] = useState(FILES.map((f) => f.text))
  const [at, setAt] = useState(0)
  const steps = useMemo(() => proof(index, LEAVES), [index])
  const trace = useMemo(() => verifyTrace(leafHash(fromText(texts[index])), steps), [index, texts, steps])
  const done = at >= steps.length + 1
  const last = trace[trace.length - 1]
  const ok = last === ROOT
  const pick = (i: number) => { setIndex(i); setAt(0) }
  return (
    <section className="mk-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Check one file against the root</p>
      <fieldset className="mk-ctl mk-pick">
        <legend>The file you hold</legend>
        {NAMES.map((n, i) => <button key={n} type="button" className="u-btn-quiet" aria-pressed={index === i} onClick={() => pick(i)}>{n}</button>)}
      </fieldset>
      <div className="mk-ctl">
        <div className="u-field">
          <label htmlFor={`${uid}-t`}>What {NAMES[index]} says when you check it</label>
          <input id={`${uid}-t`} className="mono" value={texts[index]} maxLength={24} spellCheck={false} autoComplete="off" onChange={(e) => { setTexts((t) => t.map((x, i) => (i === index ? e.target.value : x))); setAt(0) }} />
        </div>
      </div>
      <TreeFigure root={TREE} roles={proofRoles(TREE, index)} files={NAMES} label={`Tree of eight files. You hold ${NAMES[index]}. Its proof is ${steps.length} hashes.`}
        legend={[["hold", "The file you hold"], ["sib", "Sent as the proof"], ["calc", "You work these out"]]} />
      <ol className="mk-trace" aria-label="The climb">
        <li className={at >= 1 ? "is-on" : "is-off"}>
          {at >= 1 ? <><span>Hash the file{texts[index] !== FILES[index].text ? " as you were given it" : ""}</span><span className="mono">{short(trace[0])}</span></> : <span>Step 1: not done yet</span>}
        </li>
        {steps.map((s, i) => (
          <li key={i} className={at >= i + 2 ? "is-on" : "is-off"}>
            {at >= i + 2 ? (
              <>
                <span>Pair with <span className="mono">{short(s.hash)}</span>, which goes on the {s.side}</span>
                <span className="mono">{short(trace[i + 1])}</span>
              </>
            ) : <span>Step {i + 2}: not done yet</span>}
          </li>
        ))}
      </ol>
      <p className="u-verdict" role="status">
        {done ? (ok ? `The last hash, ${short(last)}, equals the trusted root. Accepted: ${NAMES[index]} is in the tree.` : `The last hash, ${short(last)}, is not the trusted root, ${short(ROOT)}. Refused: this is not the file that was in the tree.`)
          : at === 0 ? "Press Next to hash the file." : `Climbed ${at - 1} of ${steps.length} levels.`}
      </p>
      <div className="mk-btns">
        <button type="button" className="u-btn-quiet" onClick={() => setAt((a) => a - 1)} disabled={at === 0}><CaretLeft size={16} aria-hidden /> Back</button>
        <button type="button" className="u-btn" onClick={() => setAt((a) => a + 1)} disabled={done}>Next <CaretRight size={16} aria-hidden /></button>
        <button type="button" className="u-link" onClick={() => setAt(steps.length + 1)} disabled={done}>Run all steps</button>
      </div>
    </section>
  )
}
