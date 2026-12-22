// A row of blocks. Every status is written out, so nothing depends on colour. Used by the hero, the edit lab and the scroll figure.
import { CheckCircle, XCircle } from "@phosphor-icons/react"
import { short, type Row } from "@/lib/chain"
import "./chain.css"

/** The hash with its leading zero digits underlined, so "starts with zeros" can be seen. */
export function ZeroHash({ hash }: { hash: string }) {
  const z = hash.match(/^0*/)![0].length
  return <><span className="chain-z">{hash.slice(0, z)}</span>{hash.slice(z, 6 + Math.max(0, z - 2))}</>
}

export function Flag({ ok, yes, no }: { ok: boolean; yes: string; no: string }) {
  return (
    <li className={ok ? "" : "is-no"}>
      {ok ? <CheckCircle size={14} weight="fill" aria-hidden /> : <XCircle size={14} weight="fill" aria-hidden />}
      <span>{ok ? yes : no}</span>
    </li>
  )
}

/** edited: the position of the block that was changed, if any. work: show nonce and the work check. */
export function ChainStrip({ rows, edited = -1, work = false, label }: { rows: Row[]; edited?: number; work?: boolean; label: string }) {
  return (
    <ol className="chain-strip" aria-label={label}>
      {rows.map((r, i) => {
        const bad = !r.linkOk || (work && !r.workOk)
        return (
          <li key={i} className={`chain-block${i === edited ? " is-edit" : ""}${bad ? " is-bad" : ""}`}>
            <h4>Block {i + 1}{i === edited ? " (edited)" : ""}</h4>
            <ul className="chain-txs">{r.txs.map((t) => <li key={t}>{t}</li>)}</ul>
            <dl className="chain-f">
              <dt>points at</dt><dd>{short(r.prev)}</dd>
              {work && <><dt>nonce</dt><dd>{r.nonce}</dd></>}
              <dt>hash</dt><dd>{work ? <ZeroHash hash={r.hash} /> : short(r.hash)}{r.changed ? " (changed)" : ""}</dd>
            </dl>
            <ul className="chain-flags">
              <Flag ok={r.linkOk} yes={i === 0 ? "starts the chain" : "link matches"} no={i === 0 ? "does not start from zeros" : `link broken: block ${i} now hashes to ${short(rows[i - 1].hash)}`} />
              {work && <Flag ok={r.workOk} yes="hash starts with enough zeros" no="hash does not start with enough zeros" />}
            </ul>
          </li>
        )
      })}
    </ol>
  )
}
