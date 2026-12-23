"use client"
// Break-it lab: an attacker copies alice's refresh token. Three servers, one story.
import { useId, useState } from "react"
import { CheckCircle, XCircle } from "@phosphor-icons/react"
import { ACCESS_TTL, scenario, type Mode } from "@/lib/bearer"
import "./br.css"

const MODES: { id: Mode; name: string }[] = [
  { id: "none", name: "No rotation: the same token every time" },
  { id: "rotate", name: "Rotation only" },
  { id: "detect", name: "Rotation and reuse detection" },
]

export function ThiefLab() {
  const uid = useId()
  const [mode, setMode] = useState<Mode>("detect")
  const lines = scenario(mode)
  const theirs = lines.filter((l) => l.who === "attacker")
  const wins = theirs.filter((l) => l.ok)
  const last = wins[wins.length - 1]
  const alice = lines.find((l) => l.who === "alice")!
  const verdict = last
    ? `The attacker is let in ${wins.length} of ${theirs.length} times, the last at "${last.label.replace("attacker, ", "")}"${last.label.endsWith("day 70") ? " and could go on" : ""}. alice: ${alice.status}.`
    : "The attacker is never let in."
  const after = lines.find((l) => l.who === "attacker" && l.status.includes("revoked"))
  return (
    <section className="br-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>An attacker uses a stolen refresh token against three kinds of server</p>
      <fieldset className="br-opts">
        <legend>The server</legend>
        {MODES.map((m) => (
          <label key={m.id} className="u-toggle"><input type="radio" name={`${uid}-m`} checked={mode === m.id} onChange={() => setMode(m.id)} /> {m.name}</label>
        ))}
      </fieldset>
      <p className="u-cap">alice signs in at second 0. A copy of her refresh token leaks at second 100. Each row is one attempt to trade a refresh token for a new access token.</p>
      <div className="br-scroll">
        <table className="br-tbl">
          <caption>What each side gets when it uses its token</caption>
          <thead><tr><th scope="col">Who and when</th><th scope="col">Answer</th></tr></thead>
          <tbody>
            {lines.map((l) => (
              <tr key={l.label}>
                <th scope="row">{l.label}</th>
                <td><span className="br-res">{l.ok ? <CheckCircle size={18} weight="fill" aria-hidden /> : <XCircle size={18} weight="fill" aria-hidden />}<span>{l.ok ? "let in" : "refused"}: {l.status}</span></span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="u-verdict" role="status">{verdict}{after ? ` An access token the attacker got before the alarm still works until its own expiry, at most ${ACCESS_TTL / 60} minutes after it was made.` : ""}</p>
    </section>
  )
}
