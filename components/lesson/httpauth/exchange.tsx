"use client"
// First figure: pick what alice's client sends and which page she asks for, and read the server's answer.
import { useId, useState } from "react"
import { exchange, type Path, type Sent } from "@/lib/httpauth"
import "./ha.css"

const SENT: { id: Sent; name: string }[] = [
  { id: "nothing", name: "No Authorization header" },
  { id: "wrong", name: "Basic header with a wrong password" },
  { id: "right", name: "Basic header with the right password" },
]
const PATHS: { id: Path; name: string }[] = [
  { id: "/reports", name: "/reports (alice may read it)" },
  { id: "/admin", name: "/admin (admins only)" },
]

export function ExchangeFigure() {
  const uid = useId()
  const [sent, setSent] = useState<Sent>("nothing")
  const [path, setPath] = useState<Path>("/reports")
  const ex = exchange(sent, path)
  return (
    <section className="ha-panel u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>One request to example.com and the answer</p>
      <div className="ha-two">
        <fieldset className="ha-opts">
          <legend>What alice&apos;s client sends</legend>
          {SENT.map((s) => <label key={s.id} className="u-toggle"><input type="radio" name={`${uid}-s`} checked={sent === s.id} onChange={() => setSent(s.id)} /> {s.name}</label>)}
        </fieldset>
        <fieldset className="ha-opts">
          <legend>The page she asks for</legend>
          {PATHS.map((p) => <label key={p.id} className="u-toggle"><input type="radio" name={`${uid}-p`} checked={path === p.id} onChange={() => setPath(p.id)} /> {p.name}</label>)}
        </fieldset>
      </div>
      <div className="ha-two">
        <p className="ha-msg mono"><span className="ha-who">Request</span>{ex.request.map((l) => <span key={l}>{l}</span>)}</p>
        <p className="ha-msg mono"><span className="ha-who">Answer</span><span className="ha-st">HTTP/1.1 {ex.status}</span>{ex.response.map((l) => <span key={l}>{l}</span>)}</p>
      </div>
      <p className="ha-res u-verdict" role="status"><b>{ex.status}.</b> {ex.says}</p>
    </section>
  )
}
