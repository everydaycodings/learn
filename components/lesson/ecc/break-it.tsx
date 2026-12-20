"use client"
// "Try to break it" for elliptic curves, two ways: hop-count the private key from the public point, or send the server points that are not on its curve.
import { useId, useMemo, useState } from "react"
import { ATTACK, TINY, attackRound, crt, dlog, onCurve, type Point } from "@/lib/ecc"
import { DotGrid, TRAIL } from "./dots"
import "./ecc.css"

type Mode = "hop" | "off"
const show = (p: Point) => (p ? `(${p.x}, ${p.y})` : "infinity")

/** How long 2^bits hops take at a billion hops a second, in words. */
function takes(bits: number): string {
  const s = 2 ** bits / 1e9
  if (s < 1e-3) return "less than a millisecond"
  if (s < 60) return `${s < 10 ? s.toFixed(1) : Math.round(s)} seconds`
  if (s < 3600 * 48) return `${Math.round(s / 3600)} hours`
  const y = s / 31_557_600
  if (y < 1000) return `${Math.round(y)} years`
  return `about 10^${Math.round(Math.log10(y))} years`
}

export function BreakIt() {
  const uid = useId()
  const [mode, setMode] = useState<Mode>("hop")
  const [d, setD] = useState(11)
  const [guard, setGuard] = useState(false)
  const [sent, setSent] = useState(0)

  const Q = TRAIL[d - 1]
  const found = useMemo(() => dlog(TINY, { x: BigInt(Q.x), y: BigInt(Q.y) }), [Q])
  const rounds = useMemo(() => ATTACK.map((q) => attackRound(TINY, BigInt(d), q)), [d])
  const got = rounds.slice(0, sent)
  const learned = !guard && sent === ATTACK.length ? crt(rounds.map((r) => r.r), rounds.map((r) => r.order)) : null

  const modes: { id: Mode; label: string }[] = [{ id: "hop", label: "Count the hops back" }, { id: "off", label: "Send a point off the curve" }]
  return (
    <section className="ec-fig u-panel ec-break" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Try to break it</p>
      <div className="ec-row" role="group" aria-label="Which attack">
        {modes.map((m) => <button key={m.id} type="button" className="u-btn-quiet" aria-pressed={mode === m.id} onClick={() => { setMode(m.id); setSent(0) }}>{m.label}</button>)}
      </div>
      <div className="u-field ec-slide">
        <label htmlFor={`${uid}-d`}>The secret private key: {d}</label>
        <input id={`${uid}-d`} className="u-range" type="range" min={1} max={18} value={d} onChange={(e) => { setD(+e.target.value); setSent(0) }} aria-valuetext={`private key ${d}`} />
      </div>

      {mode === "hop" ? (
        <>
          <div className="ec-clock-in">
            <DotGrid trail={found.k} marks={[{ kind: "cur", at: Q, label: `${d}G` }]} label={`The attacker hops from G until it reaches ${show({ x: BigInt(Q.x), y: BigInt(Q.y) })}`} />
            <div className="ec-clock-side">
              <div className="u-stats" role="status" aria-live="polite">
                <p><b className="num">{found.hops}</b><span>additions to reach the public point</span></p>
                <p><b className="num">19</b><span>keys to try at most</span></p>
                <p><b className="num mono">{show({ x: BigInt(Q.x), y: BigInt(Q.y) })}</b><span>public point</span></p>
              </div>
              <p className="u-verdict">On 19 points the attacker is done in at most 17 additions. The work doubles with every bit the group gains.</p>
            </div>
          </div>
          <table className="ec-table">
            <caption className="u-cap">The work to find a private key by hopping, for a group of 2ⁿ points, at a billion hops a second (the best known generic attack needs about the square root, 2ⁿ⁄²)</caption>
            <thead><tr><th scope="col">Key bits n</th><th scope="col">Hops, about 2ⁿ⁄²</th><th scope="col">Time</th></tr></thead>
            <tbody>
              {[32, 64, 96, 128, 256].map((n) => (
                <tr key={n}><th scope="row" className="num">{n}</th><td className="num">2<sup>{n / 2}</sup></td><td>{takes(n / 2)}</td></tr>
              ))}
            </tbody>
          </table>
        </>
      ) : (
        <>
          <label className="u-toggle"><input type="checkbox" checked={guard} onChange={(e) => { setGuard(e.target.checked); setSent(0) }} /> The server checks that each point is on its curve</label>
          <p className="u-cap">The server multiplies any point it is sent by its secret and shows the answer, as a key-agreement server does. The attacker picks points on <em>other</em> curves, y² = x³ + 2x + b, where a point of small order r repeats after r hops. The answer then leaks the secret modulo r.</p>
          <div className="ec-row">
            <button type="button" className="u-btn" onClick={() => setSent((n) => Math.min(ATTACK.length, n + 1))} disabled={sent >= ATTACK.length}>Send point {Math.min(sent + 1, ATTACK.length)} of {ATTACK.length}</button>
            <button type="button" className="u-link" onClick={() => setSent(0)} disabled={sent === 0}>Start over</button>
          </div>
          <ol className="ec-rounds" role="status" aria-live="polite" aria-label="What the attacker sent and learned">
            {got.map((r, i) => (
              <li key={i}>
                <span>Sent <b className="mono">{show(r.Q)}</b> from y² = x³ + 2x + {String(ATTACK[i].b)}, a point of order {r.order}. On the real curve? <b>{onCurve(TINY, r.Q) ? "yes" : "no"}</b>.</span>
                <span>{guard ? "The server refuses it. Nothing is learned." : <>The server answers <b className="mono">{show(r.answer)}</b>, so the key is {r.r} mod {r.order}.</>}</span>
              </li>
            ))}
          </ol>
          {sent === ATTACK.length && (
            <p className="u-verdict" role="status">{learned !== null ? `Together: the key is ${learned}${learned === d ? ", exactly the secret. The attacker never hopped back." : ""}` : "With the check on, three points gave the attacker nothing."}</p>
          )}
        </>
      )}
    </section>
  )
}
