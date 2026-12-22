"use client"
// Small shared drawings and the table of photons, used by the hero, the scroll figure, the lab and the stepper.
import { BASIS_NAME, angle, photons, send, type Basis, type Bit } from "@/lib/qkd"
import "./qkd.css"

// Rounded end points for the four angles, in a 28 by 28 box: 0° across, 90° up, 45° and 135° the two diagonals.
const ENDS: Record<number, [number, number, number, number]> = { 0: [5, 14, 23, 14], 90: [14, 5, 14, 23], 45: [7, 21, 21, 7], 135: [7, 7, 21, 21] }

export function Pol({ basis, bit, dim }: { basis: Basis; bit: Bit; dim?: boolean }) {
  const a = angle(basis, bit)
  const [x1, y1, x2, y2] = ENDS[a]
  return (
    <svg className={`qkd-pol${dim ? " qkd-pol--dim" : ""}`} viewBox="0 0 28 28" width="28" height="28" role="img" aria-label={`photon polarised at ${a} degrees`}>
      <circle cx="14" cy="14" r="12.5" />
      <line x1={x1} y1={y1} x2={x2} y2={y2} />
    </svg>
  )
}

export const Sym = ({ basis }: { basis: Basis }) => <span className="qkd-sym"><b aria-hidden>{BASIS_NAME[basis]}</b><span className="sr-only">{basis === 0 ? "plus basis" : "cross basis"}</span></span>

export type Col = "alice" | "eve" | "bob" | "kept"

// The first `rows` photons of a seed. cols says which columns are shown; eve says whether Eve sits in the middle.
export function PhotonTable({ seed, rows, cols, eve, caption }: { seed: number; rows: number; cols: Col[]; eve: boolean; caption: string }) {
  const ps = photons(seed, rows)
  const has = (c: Col) => cols.includes(c)
  return (
    <div className="qkd-scroll">
      <table className="qkd-tbl">
        <caption>{caption}</caption>
        <thead>
          <tr>
            <th scope="col">#</th>
            {has("alice") && <><th scope="col">Alice bit</th><th scope="col">Alice basis</th></>}
            {has("eve") && <><th scope="col">Eve basis</th><th scope="col">Eve reads</th></>}
            {has("bob") && <><th scope="col">Bob basis</th><th scope="col">Bob reads</th></>}
            {has("kept") && <th scope="col">Kept?</th>}
          </tr>
        </thead>
        <tbody>
          {ps.map((p, i) => {
            const r = send(p, eve)
            const same = p.aBasis === p.bBasis
            const bad = same && r.bob !== p.aBit
            return (
              <tr key={i} className={has("kept") && !same ? "is-off" : ""}>
                <td className="num">{i + 1}</td>
                {has("alice") && <><td className="num mono">{p.aBit}</td><td><span className="qkd-sym"><Pol basis={p.aBasis} bit={p.aBit} dim={has("kept") && !same} /><Sym basis={p.aBasis} /></span></td></>}
                {has("eve") && <><td><Sym basis={p.eBasis} /></td><td className="num mono">{r.eve}</td></>}
                {has("bob") && <><td><Sym basis={p.bBasis} /></td><td className={`num mono${has("kept") && bad ? " is-bad" : ""}`}>{r.bob}{has("kept") && bad ? " (wrong)" : ""}</td></>}
                {has("kept") && <td className={same ? "is-ok" : ""}>{same ? "keep" : "drop"}</td>}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
