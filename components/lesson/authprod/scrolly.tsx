"use client"
import type { ReactNode } from "react"
import { Scrolly } from "../scrolly"
import {
  ALERT_ROWS, ALICE_IP, ATTACKER, DELAYS, KNOBS, LONDON, PARIS, PROXY, RESET_MAIL_LINE, SYDNEY, TRUSTED, GOOD_ENV,
  clientIp, distanceKm, impossibleTravel, problems, redact, stuffing,
} from "@/lib/authprod"
import "./ad.css"

const CASES: { h: string; p: string; why: string }[] = [
  { h: ATTACKER, p: PROXY, why: "one proxy, the address it saw" },
  { h: `198.51.100.9, ${ATTACKER}`, p: PROXY, why: "the client wrote the left end" },
  { h: `${ATTACKER}, 10.0.0.9`, p: PROXY, why: "two of our proxies in a row" },
  { h: "9.9.9.9", p: "203.0.113.99", why: "a direct connection, no proxy" },
]

function Proxy() {
  const rows = CASES.map((c) => ({ ...c, ip: clientIp(c.h, c.p, TRUSTED) }))
  return (
    <div className="ad-scroll">
      <table className="ad-tbl">
        <caption>Header, the machine that connected, and the address we use</caption>
        <thead><tr><th scope="col">X-Forwarded-For</th><th scope="col">Connected from</th><th scope="col">We use</th><th scope="col">Why</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.h + r.p}><td className="mono">{r.h}</td><td className="mono">{r.p}</td><td className="mono ad-ok">{r.ip}</td><td>{r.why}</td></tr>)}</tbody>
      </table>
    </div>
  )
}

function Limits() {
  return (
    <div className="ad-panel">
      <p className="u-cap">Wait after the Nth wrong sign-in in a row, for one address on one account, in seconds:</p>
      <ol className="ad-chips" aria-label="Seconds to wait after each failure">
        {DELAYS.map((d) => <li key={d.failure} className={d.wait > 0 ? "is-wait" : undefined}><b>{d.failure}</b>: {d.wait}</li>)}
      </ol>
      <div className="ad-two">
        <div className="ad-box"><h4>Per address and account</h4><p>The delay above. Alice from her own address is not slowed by guesses from {ATTACKER}.</p></div>
        <div className="ad-box"><h4>Per address</h4><p>Twenty failures in ten minutes, on any accounts, slow the address.</p></div>
        <div className="ad-box"><h4>Per account</h4><p>Twenty failures in an hour from any addresses raise a flag. Ask for a second factor. Do not lock.</p></div>
        <div className="ad-box"><h4>The ceiling</h4><p>No wait is longer than 900 seconds, fifteen minutes.</p></div>
      </div>
    </div>
  )
}

function Log() {
  return (
    <div className="ad-two">
      <div className="ad-box"><h4>The line a console sender prints</h4><p className="ad-pre">{RESET_MAIL_LINE}</p><p className="u-cap">Anyone who can read this log can reset Alice&apos;s password for fifteen minutes.</p></div>
      <div className="ad-box"><h4>After redact()</h4><p className="ad-pre">{String(redact(RESET_MAIL_LINE))}</p><p className="u-cap">Better still: do not log the link at all. Log that a reset was requested.</p></div>
    </div>
  )
}

function Alert() {
  const alerts = stuffing(ALERT_ROWS, 1100)
  const km = Math.round(distanceKm(LONDON, SYDNEY))
  return (
    <div className="ad-panel">
      <div className="ad-scroll">
        <table className="ad-tbl">
          <caption>Failed sign-ins in the last ten minutes</caption>
          <thead><tr><th scope="col">Address</th><th scope="col">Failed tries</th><th scope="col">Different accounts</th><th scope="col">Alert at 10 accounts</th></tr></thead>
          <tbody>
            <tr><td className="mono">{ATTACKER}</td><td className="num">10</td><td className="num">10</td><td className="ad-ok">{alerts.some((a) => a.ip === ATTACKER) ? "Alert: stuffing" : "none"}</td></tr>
            <tr><td className="mono">{ALICE_IP}</td><td className="num">3</td><td className="num">1</td><td>{alerts.some((a) => a.ip === ALICE_IP) ? "Alert" : "none: three typos"}</td></tr>
          </tbody>
        </table>
      </div>
      <p>Impossible travel: London at 09:00, then Sydney at 11:00 is {km.toLocaleString("en")} km in 2 hours, or {Math.round(km / 2).toLocaleString("en")} km/h. {impossibleTravel(LONDON, SYDNEY) ? "Alert." : "No alert."} London to Paris in the same 2 hours is {Math.round(distanceKm(LONDON, PARIS))} km: {impossibleTravel(LONDON, PARIS) ? "alert." : "no alert."}</p>
    </div>
  )
}

function Start() {
  const bad = Object.fromEntries(KNOBS.map((k) => [k.env, k.unsafe]))
  const found = problems({ ...GOOD_ENV, ...bad })
  return (
    <div className="ad-panel">
      <p className="u-cap">A development laptop&apos;s settings, offered to the production server:</p>
      <ul className="ad-list">{found.map((f) => <li key={f} className="ad-item"><span className="mono">{f}</span></li>)}</ul>
      <p className="u-verdict" role="status">The process exits before it listens. {found.length} problems, none with a value in it.</p>
    </div>
  )
}

function Restore() {
  return (
    <div className="ad-panel">
      <ol className="ad-list">
        <li className="ad-item"><b>02:00</b> The nightly backup holds Alice&apos;s session and an unspent reset link.</li>
        <li className="ad-item"><b>09:00</b> Alice resets her password. Every session ends and the link is spent. Both are deleted from the live database.</li>
        <li className="ad-item"><b>14:00</b> The live database is lost. The 02:00 backup is restored.</li>
        <li className="ad-item"><b>14:05</b> The old session answers 200 again, and the spent link works again. A backup is a copy of the past, including everything we later revoked.</li>
        <li className="ad-item"><b>14:06</b> The after-restore step deletes every session and pending token. Everyone signs in once more. Nothing else is lost.</li>
      </ol>
    </div>
  )
}

function Figure({ show }: { show: string; cycle: boolean }) {
  const body: Record<string, ReactNode> = { proxy: <Proxy />, limits: <Limits />, log: <Log />, alert: <Alert />, start: <Start />, restore: <Restore /> }
  const title: Record<string, string> = { proxy: "Which address is the person at?", limits: "Slow the guesses, never lock", log: "Log the event, never the link", alert: "Two alerts, in simple form", start: "Refuse to start", restore: "A backup remembers what you revoked" }
  const k = show in body ? show : "proxy"
  return <figure className="ad-panel u-panel" aria-label={title[k]}><h4>{title[k]}</h4>{body[k]}</figure>
}
export function AuthprodScrolly({ children }: { children: ReactNode }) { return <Scrolly Figure={Figure}>{children}</Scrolly> }
