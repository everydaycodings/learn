"use client"
// Hands-on figure: change one block, then try to hide it. Without `work` only links count (level 1). With `work` the hash must also start with zeros (level 2).
import { useId, useMemo, useState } from "react"
import { CHAIN, EDITED_TXS, TXS, tamper, type Mode } from "@/lib/chain"
import { ChainStrip } from "./blocks"
import "./chain.css"

export function ChainEdit({ work = false }: { work?: boolean }) {
  const uid = useId()
  const [at, setAt] = useState(1)
  const [text, setText] = useState(EDITED_TXS[0])
  const [mode, setMode] = useState<Mode>("none")
  const txs = text.trim() ? [text.trim()] : TXS[at]
  const { rows, tries } = useMemo(() => tamper(at, txs, mode), [at, text, mode]) // eslint-disable-line react-hooks/exhaustive-deps
  const failing = rows.map((r, i) => ({ i, link: !r.linkOk, work: work && !r.workOk })).filter((f) => f.link || f.work)
  const honest = CHAIN.tries.slice(at).reduce((a, b) => a + b, 0)
  const changed = rows.some((r) => r.changed)

  let summary: string
  if (!changed) summary = "Nothing changed: the text is the same as the original, so every check passes."
  else if (failing.length === 0) {
    summary = work
      ? `Every check passes. Redoing the work took ${tries} tries over ${rows.length - at} block${rows.length - at === 1 ? "" : "s"}, against ${honest} tries the first time.`
      : `Every link matches again. But blocks ${at + 1} to ${rows.length} all have new hashes, and nothing so far stopped anyone from doing this.`
  } else {
    const list = failing.map((f) => `block ${f.i + 1} (${f.link ? "link" : "work"})`).join(", ")
    summary = `${failing.length} block${failing.length === 1 ? " fails" : "s fail"}: ${list}. A checker stops at the first, block ${failing[0].i + 1}.`
  }

  return (
    <section className="chain-lab u-panel" aria-label="Change a block and see what breaks">
      <div className="chain-ctl">
        <div className="u-field">
          <label htmlFor={`${uid}-b`}>Block to change</label>
          <select id={`${uid}-b`} value={at} onChange={(e) => setAt(+e.target.value)}>
            {TXS.map((_, i) => <option key={i} value={i}>Block {i + 1}</option>)}
          </select>
        </div>
        <div className="u-field">
          <label htmlFor={`${uid}-t`}>New text for that block</label>
          <input id={`${uid}-t`} value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} autoComplete="off" />
        </div>
      </div>
      <fieldset className="chain-opts">
        <legend>After changing it</legend>
        <label className="u-toggle"><input type="radio" name={`${uid}-m`} checked={mode === "none"} onChange={() => setMode("none")} /> Stop there</label>
        <label className="u-toggle"><input type="radio" name={`${uid}-m`} checked={mode === "relink"} onChange={() => setMode("relink")} /> Also rewrite every later “points at” to match</label>
        {work && <label className="u-toggle"><input type="radio" name={`${uid}-m`} checked={mode === "remine"} onChange={() => setMode("remine")} /> Also find new nonces for this block and every later one</label>}
      </fieldset>
      <ChainStrip rows={rows} edited={at} work={work} label="The chain after the change" />
      <p className="u-verdict chain-sum" role="status">{summary}</p>
    </section>
  )
}
