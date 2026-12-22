// The three messages of one round with the lesson's numbers: Pia commits, Vic challenges, Pia responds, Vic checks.
// `upto` is how many rows are lit (0 to 4). Rows not yet reached stay readable but faint, so the finished state is always complete.
import { c, r, s, t, x, y } from "./data"
import "./zk.css"

export function Handshake({ upto = 4, label }: { upto?: number; label: string }) {
  const rows = [
    { arrow: "→", title: "1. Pia sends a commitment", value: `t = ${t}`, note: "a number made from her one-time number, which she keeps" },
    { arrow: "←", title: "2. Vic sends a challenge", value: `c = ${c}`, note: "a number he picks after he has seen the commitment" },
    { arrow: "→", title: "3. Pia sends a response", value: `s = ${s}`, note: "a number that mixes her one-time number, the challenge and the secret" },
    { arrow: "✓", title: "4. Vic checks", value: "accepted", note: "his calculator says the three numbers fit the public number" },
  ]
  return (
    <div role="group" aria-label={label}>
      <div className="zk-hs-who" style={{ marginBottom: "0.75rem" }}>
        <div className="zk-who is-prover">
          <b>Pia, the prover</b>
          <span>Keeps the secret <span className="zk-secret is-hidden">x = {x}</span> and the one-time number <span className="zk-secret is-hidden">r = {r}</span>. Neither is ever sent.</span>
        </div>
        <div className="zk-who">
          <b>Vic, the verifier</b>
          <span>Knows only the public number <span className="mono">y = {y}</span> and what Pia sends.</span>
        </div>
      </div>
      <ol className="zk-hs">
        {rows.map((row, i) => (
          <li key={row.title} className={`zk-msg${i + 1 > upto ? " is-later" : i + 1 === upto ? " is-now" : ""}`}>
            <span className="zk-arrow" aria-hidden>{row.arrow}</span>
            <span className="zk-msg-t"><b>{row.title}: <span className="zk-val">{row.value}</span></b><span>{row.note}</span></span>
          </li>
        ))}
      </ol>
    </div>
  )
}
