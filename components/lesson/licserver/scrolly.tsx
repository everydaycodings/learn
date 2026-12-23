"use client"
// Level 2: the five parts of a license decision, each with a control that runs the real toy.
import { useId, useState, type ReactNode } from "react"
import { KEYS, KEY_HARBOUR, KEY_HD, KEY_SD, PLAY_WINDOW, ROTATION, SESSION_TIMEOUT, STREAM_LIMIT, T0, keyPeriod, liveKeyId, mac, mint, scene, span, verify } from "@/lib/licserver"
import { Scrolly } from "../scrolly"
import { Ticket } from "./parts"
import "./licserver.css"

const TOKEN = mint("alice", KEY_SD, "alice-phone", T0 + 300, "demo")
const BODY = TOKEN.slice(0, TOKEN.lastIndexOf("."))

function TokenFig() {
  const uid = useId()
  const [edited, setEdited] = useState(false)
  const sent = edited ? TOKEN.replace("alice|", "mallory|") : TOKEN
  const body = sent.slice(0, sent.lastIndexOf("."))
  const v = verify(sent, T0)
  return (
    <div className="u-panel">
      <ul className="ls-rows">
        <li><span className="ls-l">Text of the claims</span><span className="mono">{body}</span></li>
        <li><span className="ls-l">Tag sent</span><span className="mono ls-secret">{TOKEN.slice(TOKEN.lastIndexOf(".") + 1)}</span></li>
        <li><span className="ls-l">Tag the server works out from that text</span><span className="mono ls-secret">{mac(body)}</span></li>
      </ul>
      <label className="u-toggle" htmlFor={`${uid}-e`} style={{ marginTop: "0.8rem" }}>
        <input id={`${uid}-e`} type="checkbox" checked={edited} onChange={(e) => setEdited(e.target.checked)} /> Change the name from alice to mallory, keep the old tag
      </label>
      <p className="ls-res u-verdict" role="status">{v.ok ? "The two tags are the same. The server believes the claims." : `The two tags differ. The server says: ${v.why}.`}</p>
      <p className="u-cap">The secret that makes the tag is held only by the service&apos;s backend and its license server. The claims above are {BODY.length} characters long.</p>
    </div>
  )
}

const HOUR = 3600
function RentalFig() {
  const uid = useId()
  const [since, setSince] = useState<number | null>(0)
  const r = scene({ device: "alice-phone", since })
  const set = (n: number | null) => setSince(n)
  return (
    <div className="u-panel">
      <div className="ls-ctl">
        <div className="u-field">
          <label htmlFor={`${uid}-s`}>Time since Alice first pressed play: {since === null ? "she has not pressed play" : span(since)}</label>
          <input id={`${uid}-s`} className="u-range" type="range" min={0} max={60 * HOUR} step={HOUR} value={since ?? 0} onChange={(e) => set(Number(e.target.value))} disabled={since === null} />
        </div>
        <div className="ls-btns">
          <button type="button" className="u-btn-quiet" onClick={() => set(null)} aria-pressed={since === null}>Not started</button>
          <button type="button" className="u-btn-quiet" onClick={() => set(PLAY_WINDOW - 1)}>47 h 59 min 59 s</button>
          <button type="button" className="u-btn-quiet" onClick={() => set(PLAY_WINDOW)}>Exactly 48 h</button>
        </div>
      </div>
      <Ticket d={r.d} title="The answer to her next request" />
      <p className="ls-res" role="status">{r.d.ok ? `The rental is open. The license lasts ${span(r.d.policy.license)}, the shorter of 6 hours and the rental left.` : `The rental window is over, so the server says: ${r.d.why}.`}</p>
    </div>
  )
}

const OTHERS = ["alice-tv", "alice-tablet", "alice-laptop"]
function StreamsFig() {
  const uid = useId()
  const [age, setAge] = useState(60)
  const ages = { "alice-phone": age, "alice-tv": 20, "alice-tablet": 10, "alice-laptop": 5 }
  const r = scene({ device: "alice-pc", since: 3600, ages })
  return (
    <div className="u-panel">
      <div className="ls-ctl">
        <div className="u-field">
          <label htmlFor={`${uid}-a`}>Seconds since the phone last sent a heartbeat: {age}</label>
          <input id={`${uid}-a`} className="u-range" type="range" min={0} max={140} step={1} value={age} onChange={(e) => setAge(Number(e.target.value))} />
        </div>
        <div className="ls-btns">
          <button type="button" className="u-btn-quiet" onClick={() => setAge(SESSION_TIMEOUT - 1)}>119 s</button>
          <button type="button" className="u-btn-quiet" onClick={() => setAge(SESSION_TIMEOUT)}>120 s</button>
        </div>
      </div>
      <ul className="ls-slots">
        {[["alice-phone", age], ...OTHERS.map((d) => [d, ages[d as keyof typeof ages]])].map(([d, a]) => (
          <li key={d as string} className={(a as number) < SESSION_TIMEOUT ? "is-live" : "is-quiet"}>
            <b>{d}</b>{(a as number) < SESSION_TIMEOUT ? `streaming, heartbeat ${a} s ago` : `silent for ${a} s: not counted`}
          </li>
        ))}
      </ul>
      <p className="ls-res" role="status">
        The pc asks for a fifth screen (the limit is {STREAM_LIMIT}). {r.d.ok ? "A slot is free, so it gets a license." : `No slot is free: ${r.d.why}.`}
      </p>
    </div>
  )
}

function KeysFig() {
  return (
    <div className="u-panel ls-scroll">
      <table className="ls-table">
        <thead><tr><th scope="col">Key ID</th><th scope="col">Protects</th><th scope="col">Goes to</th></tr></thead>
        <tbody>
          {[KEY_SD, KEY_HD, KEY_HARBOUR].map((k) => (
            <tr key={k}>
              <td className="mono">{k}</td>
              <td>{KEYS[k].film}, {KEYS[k].track}</td>
              <td>{KEYS[k].hd ? "only devices with hardware-backed decoding (L1)" : "every device that passes the checks"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="u-cap">A software-only laptop asking for both Lighthouse keys gets the first one and no second. The license is still issued.</p>
    </div>
  )
}

function RotationFig() {
  const uid = useId()
  const [sec, setSec] = useState(0)
  const i = keyPeriod(T0, T0 + sec, ROTATION)
  const first = Math.max(0, i - 1)
  const idxs = [first, first + 1, first + 2, first + 3]
  return (
    <div className="u-panel">
      <div className="ls-ctl">
        <div className="u-field">
          <label htmlFor={`${uid}-r`}>Time into the live stream: {Math.floor(sec / 60)} min {sec % 60} s</label>
          <input id={`${uid}-r`} className="u-range" type="range" min={0} max={3600} step={30} value={sec} onChange={(e) => setSec(Number(e.target.value))} />
        </div>
      </div>
      <ul className="ls-strip">
        {idxs.map((n) => <li key={n} className={n === i ? "is-now" : ""}>key {n}{n === i ? " (now)" : ""}</li>)}
      </ul>
      <ul className="ls-rows" style={{ marginTop: "0.8rem" }}>
        <li><span className="ls-l">Key in use</span><span className="mono">{liveKeyId(i)}</span></li>
        <li><span className="ls-l">Changes in</span><span className="num">{ROTATION - (sec % ROTATION)} s</span></li>
        <li><span className="ls-l">Next key ID</span><span className="mono">{liveKeyId(i + 1)}</span></li>
      </ul>
      <p className="ls-res" role="status">Period {i} of a stream that changes key every {span(ROTATION)}. The player needs a license holding key {i + 1} before second {(i + 1) * ROTATION}.</p>
    </div>
  )
}

function Figure({ show }: { show: string; cycle: boolean }): ReactNode {
  if (show === "token") return <TokenFig />
  if (show === "rental") return <RentalFig />
  if (show === "streams") return <StreamsFig />
  if (show === "keys") return <KeysFig />
  return <RotationFig />
}

export function LicserverScrolly({ children }: { children: ReactNode }) { return <Scrolly Figure={Figure}>{children}</Scrolly> }
