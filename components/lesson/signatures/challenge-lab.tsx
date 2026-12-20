"use client"
// Which pieces must the challenge hash? Leave one out and a forgery appears. Every row is computed by running the forgery on the tiny curve.
import { useId, useMemo, useState } from "react"
import { CheckCircle, XCircle } from "@phosphor-icons/react"
import { D, MESSAGE, EX_Q } from "./data"
import { forgeWithoutR, shiftKey, sign, verify, type Parts } from "@/lib/signatures"
import "./sig.css"

const FORGED = "send everything to Mallory"
const OTHER = "pay Bob 5000"

function attacks(parts: Parts) {
  // 1. no key: for every s, solve R = s·G − e·Q and hope the verifier agrees
  let a = 0, an = 0
  for (let s = 0n; s < 19n; s++) {
    try { const f = forgeWithoutR(EX_Q, FORGED, s, parts); an++; if (verify(EX_Q, FORGED, f, parts).ok) a++ } catch { /* R would be infinity */ }
  }
  // 2. a real signature on one message, offered for another
  const sg = sign(D, MESSAGE, undefined, parts)
  const b = verify(EX_Q, OTHER, sg, parts).ok ? 1 : 0
  // 3. a real signature, moved to the key Q + t·G
  let c = 0, cn = 0
  for (let t = 1n; t < 19n; t++) {
    const { sig, Q2 } = shiftKey(D, MESSAGE, t, parts)
    if (!Q2) continue
    cn++
    if (verify(Q2, MESSAGE, sig, parts).ok) c++
  }
  return [
    { id: "r", name: "Forge a signature with no key", detail: `Attacker wants a signature on "${FORGED}". For each s from 0 to 18 it solves R = s·G − e·Q.`, got: a, of: an, needs: "R" },
    { id: "m", name: "Reuse a signature on another message", detail: `Alice's signature on "${MESSAGE}" is offered for "${OTHER}".`, got: b, of: 1, needs: "the message" },
    { id: "q", name: "Move a signature to a related key", detail: "Alice's signature is turned into one for the key Q + t·G, for each t from 1 to 18 (where that key exists).", got: c, of: cn, needs: "Q" },
  ]
}

export function ChallengeLab() {
  const uid = useId()
  const [parts, setParts] = useState<Parts>({ R: true, Q: true, m: true })
  const rows = useMemo(() => attacks(parts), [parts])
  const set = (k: keyof Parts) => (e: React.ChangeEvent<HTMLInputElement>) => setParts({ ...parts, [k]: e.target.checked })
  const allIn = parts.R && parts.Q && parts.m
  const open = rows.filter((r) => r.got * 5 >= r.of * 4).map((r) => r.name.toLowerCase())
  return (
    <section className="sg-fig u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>What goes into the challenge</p>
      <fieldset className="sg-card">
        <legend className="u-cap">The challenge e is a hash of…</legend>
        <div className="sg-tabs">
          <label className="u-toggle"><input type="checkbox" checked={parts.R} onChange={set("R")} /> the commitment R</label>
          <label className="u-toggle"><input type="checkbox" checked={parts.Q} onChange={set("Q")} /> the public key Q</label>
          <label className="u-toggle"><input type="checkbox" checked={parts.m} onChange={set("m")} /> the message</label>
        </div>
      </fieldset>
      <table className="sg-table">
        <caption className="u-cap" style={{ textAlign: "left", paddingBottom: "0.5rem" }}>Forgeries tried against the verifier, with the hash set above</caption>
        <thead><tr><th scope="col">Attack</th><th scope="col">Accepted</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td><b>{r.name}</b><br /><span className="sg-note">{r.detail}</span></td>
              <td role="status" aria-live="polite">
                {r.got * 5 >= r.of * 4
                  ? <><XCircle size={18} weight="fill" aria-hidden /> <b>{r.got} of {r.of}</b>: it works</>
                  : <><CheckCircle size={18} weight="fill" aria-hidden /> <b>{r.got} of {r.of}</b>: refused{r.got ? `, apart from ${r.got === 1 ? "one that slipped" : r.got + " that slipped"} through by luck` : ""}</>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="u-verdict" role="status" aria-live="polite">
        {allIn ? "With R, Q and the message all in the hash, almost every forgery is refused. The few that get through are luck, about 1 in 19 on average, which is all a clock of 19 allows. On P-256 the same chance is about 1 in 2²⁵⁶." : `Leaving out ${[!parts.R && "R", !parts.Q && "Q", !parts.m && "the message"].filter(Boolean).join(" and ").replace("R and Q and the message", "all three")} opens: ${open.join("; ") || "nothing here, but see the Deeper below"}.`}
      </p>
    </section>
  )
}
