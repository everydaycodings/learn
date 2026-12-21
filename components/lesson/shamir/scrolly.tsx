"use client"
// The figure beside the level 2 scroll: one stage at a time, always with the running example.
import { COEFS, INT_SHARES, LESSON_POLY, N, P, SECRET, SHARES, fitFor, evaluate, integerCandidates, lagrangeRows, weightFraction } from "@/lib/shamir"
import { Scrolly } from "../scrolly"
import "./shm.css"

const cand = integerCandidates(INT_SHARES[0].y, INT_SHARES[1].y, P)

function ShareTable({ wrap }: { wrap: boolean }) {
  return (
    <div className="shm-tbl-wrap">
      <table className="shm-tbl">
        <caption>f(x) = {SECRET} + {COEFS[0]}x + {COEFS[1]}x², for x = 0 to {N}</caption>
        <thead><tr><th scope="col">x</th><th scope="col">ordinary value</th>{wrap && <th scope="col">on the clock of {P}</th>}</tr></thead>
        <tbody>
          {[0, ...SHARES.map((s) => s.x)].map((x) => {
            const raw = LESSON_POLY.reduceRight((a, c) => a * x + c, 0)
            const wrapped = evaluate(LESSON_POLY, x, P)
            return (
              <tr key={x}>
                <th scope="row">{x === 0 ? "0 (the secret)" : `${x}`}</th>
                <td>{raw}</td>
                {wrap && <td className={wrapped !== raw ? "is-wrap" : undefined}>{wrapped}{wrapped !== raw ? ` = ${raw} − ${raw - wrapped}` : ""}</td>}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function Lagrange({ picks }: { picks: number[] }) {
  const shares = picks.map((x) => SHARES[x - 1])
  const rows = lagrangeRows(shares, P)
  const xs = picks
  return (
    <div className="shm-tbl-wrap">
      <table className="shm-tbl">
        <caption>Shares {picks.join(", ")}: weight of each, then weight × y</caption>
        <thead><tr><th scope="col">share</th><th scope="col">weight at x = 0</th><th scope="col">on the clock</th><th scope="col">weight × y</th></tr></thead>
        <tbody>
          {rows.map((r, i) => {
            const f = weightFraction(xs, i)
            return (
              <tr key={r.x}>
                <th scope="row">({r.x}, {r.y})</th>
                <td>{f.num}/{f.den < 0 ? `(${f.den})` : f.den}</td>
                <td>{r.weight}</td>
                <td>{r.term}</td>
              </tr>
            )
          })}
        </tbody>
        <tfoot><tr><th scope="row" colSpan={3}>Sum, then % {P}</th><td>{rows.reduce((a, r) => a + r.term, 0) % P}</td></tr></tfoot>
      </table>
    </div>
  )
}

function ShamirFigure({ show }: { show: string }) {
  if (show === "ordinary") return <figure className="scr-f shm-fig" role="group" aria-label="Running example"><figcaption>Ordinary numbers, no clock yet</figcaption><ShareTable wrap={false} /></figure>
  if (show === "leak") {
    return (
      <figure className="scr-f shm-fig" role="group" aria-label="Running example">
        <figcaption>What two ordinary-number shares give away</figcaption>
        <div className="u-stats">
          <p><b>{cand.length}</b><span>secrets still possible, out of {P}</span></p>
          <p><b>{cand[0]}</b><span>smallest</span></p>
          <p><b>{cand[cand.length - 1]}</b><span>largest</span></p>
        </div>
        <p className="shm-note">Shares {INT_SHARES[0].y} and {INT_SHARES[1].y}, if both random numbers were whole numbers from 0 to {P - 1}. The real secret, {SECRET}, is inside the range. Secrets below {cand[0]} or above {cand[cand.length - 1]} are ruled out by two shares alone.</p>
      </figure>
    )
  }
  if (show === "clock") return <figure className="scr-f shm-fig" role="group" aria-label="Running example"><figcaption>The same curve on a clock of {P}</figcaption><ShareTable wrap /></figure>
  if (show === "lagrange123") return <figure className="scr-f shm-fig" role="group" aria-label="Running example"><figcaption>Rebuild from Ana, Ben and Cy</figcaption><Lagrange picks={[1, 2, 3]} /><p className="shm-note">By hand: 3 × {SHARES[0].y} − 3 × {SHARES[1].y} + {SHARES[2].y} = {3 * SHARES[0].y} − {3 * SHARES[1].y} + {SHARES[2].y} = {SECRET}. The clock is not even needed here.</p></figure>
  if (show === "lagrange245") return <figure className="scr-f shm-fig" role="group" aria-label="Running example"><figcaption>Rebuild from Ben, Dee and Eli</figcaption><Lagrange picks={[2, 4, 5]} /><p className="shm-note">Different people, different weights, the same {SECRET}.</p></figure>
  // fewer than three
  const held = SHARES.slice(0, 2)
  return (
    <figure className="scr-f shm-fig" role="group" aria-label="Running example">
      <figcaption>Ana and Ben hold shares 1 and 2. Four of the {P} secrets that fit.</figcaption>
      <div className="shm-tbl-wrap">
        <table className="shm-tbl">
          <thead><tr><th scope="col">guess</th><th scope="col">the curve it needs</th><th scope="col">it would give Cy, Dee, Eli</th></tr></thead>
          <tbody>
            {[0, 500, SECRET, 2000].map((g) => {
              const f = fitFor(held, g, P)
              return (
                <tr key={g}>
                  <th scope="row">{g}</th>
                  <td>{f[0]} + {f[1]}x + {f[2]}x²</td>
                  <td>{[3, 4, 5].map((x) => evaluate(f, x, P)).join(", ")}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="shm-note">Each of these curves passes through both held shares. Nothing Ana and Ben hold favours one of them.</p>
    </figure>
  )
}

export function ShamirScrolly({ children }: { children: React.ReactNode }) {
  return <Scrolly Figure={ShamirFigure}>{children}</Scrolly>
}
