// The threat model in one table: one row per flow, from lib/authplan.ts. No state, so it renders on the server.
import { FLOWS } from "@/lib/authplan"
import "./ap.css"

export function ThreatTable() {
  return (
    <div className="ap-wrap l-wide">
      <table className="ap-tbl">
        <caption>For each flow: the attack, the control that stops it, and the lesson that explains both</caption>
        <thead><tr><th scope="col">Flow</th><th scope="col">The attack</th><th scope="col">The control</th><th scope="col">Read</th></tr></thead>
        <tbody>
          {FLOWS.map((f) => (
            <tr key={f.id}>
              <th scope="row">{f.name}</th>
              <td>{f.attack}</td>
              <td>{f.control}</td>
              <td>{f.lessons.map((l, i) => <span key={l.href}>{i > 0 && ", "}<a className="u-link" href={l.href}>{l.title}</a></span>)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
