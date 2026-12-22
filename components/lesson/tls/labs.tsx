"use client"
// Break-it labs for level 4: a 0-RTT replay (lib/tls13.ts replayEarlyData) and a downgrade attempt (clientAcceptsOlder).
import { useId, useState } from "react"
import { CheckCircle, XCircle } from "@phosphor-icons/react"
import { DOWNGRADE_12, clientAcceptsOlder, replayEarlyData, type Defence } from "@/lib/tls13"
import "./tls.css"

const DEFENCES: { id: Defence; label: string }[] = [
  { id: "none", label: "No defence" },
  { id: "once", label: "Remember each hello, accept it once" },
  { id: "safe-only", label: "Accept early data only for GET" },
]

export function ReplayLab() {
  const uid = useId()
  const [defence, setDefence] = useState<Defence>("none")
  const [method, setMethod] = useState<"GET" | "POST">("POST")
  const [copies, setCopies] = useState(2)
  const acted = replayEarlyData(defence, method, copies)
  const sent = copies + 1
  const bad = method === "POST" && acted > 1
  const text = method === "POST"
    ? (acted === 0 ? "Nothing happened yet: the server refused the early data. The client sends the POST again after the handshake, once." : `The payment of 100 was made ${acted} time${acted === 1 ? "" : "s"}. The client sent it once.`)
    : `The server answered ${acted} GET request${acted === 1 ? "" : "s"}. A GET only reads, so extra copies cost nothing.`
  return (
    <section className="u-panel tls-fig" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Replay a zero round trip request and see how often the server acts on it</p>
      <fieldset>
        <legend className="u-cap">The request in the early data</legend>
        <div className="tls-tabs">
          <button type="button" className="u-btn-quiet" aria-pressed={method === "POST"} onClick={() => setMethod("POST")}>POST /pay?to=alice&amount=100</button>
          <button type="button" className="u-btn-quiet" aria-pressed={method === "GET"} onClick={() => setMethod("GET")}>GET /balance</button>
        </div>
      </fieldset>
      <fieldset>
        <legend className="u-cap">What the server does about replays</legend>
        <div className="tls-tabs">
          {DEFENCES.map((d) => <button key={d.id} type="button" className="u-btn-quiet" aria-pressed={defence === d.id} onClick={() => setDefence(d.id)}>{d.label}</button>)}
        </div>
      </fieldset>
      <div className="u-field">
        <label htmlFor={`${uid}-c`}>Copies the attacker sends: {copies}</label>
        <input id={`${uid}-c`} className="u-range" type="range" min={0} max={5} value={copies} onChange={(e) => setCopies(+e.target.value)} />
      </div>
      <p className="u-verdict tls-verdict" role="status" aria-live="polite">
        {bad ? <XCircle width={20} height={20} weight="fill" aria-hidden /> : <CheckCircle width={20} height={20} weight="fill" aria-hidden />}
        <span>{sent} copies reached the server (1 real, {copies} copied). {text}</span>
      </p>
    </section>
  )
}

export function DowngradeLab() {
  const uid = useId()
  const [attacked, setAttacked] = useState(true)
  const [checks, setChecks] = useState(true)
  // A TLS 1.3 server pushed down to 1.2 writes the marker. A server that really only speaks 1.2 does not.
  const random = [...new Array<number>(24).fill(7), ...(attacked ? DOWNGRADE_12 : [1, 2, 3, 4, 5, 6, 7, 8])]
  const r = clientAcceptsOlder("1.2", random)
  const connected = !attacked || !checks || r.ok
  const text = attacked
    ? (checks ? `The server speaks TLS 1.3 but was told the client only knows 1.2. It answers with a 1.2 hello, and it must put DOWNGRD and 1 at the end of its random value. The client sees it: ${r.why}.` : "The server was pushed down to 1.2 and left the marker. This client never looks for it, so it carries on with the weaker protocol.")
    : "A server that really only speaks TLS 1.2 sends an ordinary random value. The client sees no marker and goes on."
  return (
    <section className="u-panel tls-fig" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>An attacker tries to push the connection down to TLS 1.2</p>
      <label className="u-toggle"><input type="checkbox" checked={attacked} onChange={(e) => setAttacked(e.target.checked)} /> An attacker rewrites the ClientHello so it seems to offer only TLS 1.2</label>
      <label className="u-toggle"><input type="checkbox" checked={checks} onChange={(e) => setChecks(e.target.checked)} /> The client checks the last 8 bytes of the server random</label>
      <p className="u-verdict tls-verdict" role="status" aria-live="polite">
        {attacked && connected ? <XCircle width={20} height={20} weight="fill" aria-hidden /> : <CheckCircle width={20} height={20} weight="fill" aria-hidden />}
        <span>{connected ? (attacked ? "Connected with TLS 1.2: the attack worked. " : "Connected with TLS 1.2, honestly. ") : "Connection closed with an illegal_parameter alert. "}{text}</span>
      </p>
    </section>
  )
}
