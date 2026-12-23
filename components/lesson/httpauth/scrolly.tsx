"use client"
// Scroll figure: the challenge read apart, then one column of the three-scheme table at a time with a real message for it.
import type { ReactNode } from "react"
import { Scrolly } from "../scrolly"
import { OFFER, USER, SITE, PASSWORD, NONCE, CNONCE, basicHeader, ha1, ha2, digestFields, digestAuthorization, bearerReply, parseChallenges } from "@/lib/httpauth"
import "./ha.css"

const COLS = ["basic", "digest", "bearer"] as const
const ROWS: { label: string; cells: [string, string, string] }[] = [
  { label: "Defined in", cells: ["RFC 7617", "RFC 7616", "RFC 6750"] },
  { label: "alice sends", cells: ["her password, as base64", "a hash that mixes her password with the server's nonce, her own cnonce and a count", "a token she was given earlier"] },
  { label: "One copied request, no TLS", cells: ["is her password", "cannot be sent again (the count was used), but lets a thief test guesses offline", "works until the token expires"] },
  { label: "The server stores", cells: ["a slow salted hash of the password", "HA1, which is as good as the password here", "a hash of the token"] },
]

function Glance({ on }: { on: string }) {
  const i = COLS.indexOf(on as (typeof COLS)[number])
  if (i < 0) return null
  return (
    <dl className="ha-glance">
      <p className="u-cap">{on[0].toUpperCase() + on.slice(1)} at a glance</p>
      {ROWS.map((r) => <div key={r.label}><dt>{r.label}</dt><dd>{r.cells[i]}</dd></div>)}
    </dl>
  )
}

function Wire({ show }: { show: string }): ReactNode {
  if (show === "challenge") {
    const cs = parseChallenges(OFFER)!
    return (
      <>
        <p className="ha-raw mono">WWW-Authenticate: {OFFER}</p>
        <div className="ha-cards">
          {cs.map((c) => (
            <p key={c.scheme} className="ha-card"><b>{c.scheme}</b>{Object.entries(c.params).map(([k, v]) => <span key={k} className="mono">{k} = {v}</span>)}</p>
          ))}
        </div>
      </>
    )
  }
  if (show === "basic") {
    const h = basicHeader(USER, PASSWORD)
    return <p className="ha-msg mono"><span className="ha-who">alice sends on every request</span><span>Authorization: {h}</span><span>scheme word: {h.split(" ")[0]}</span><span>credentials: base64 of user-id, a colon, password</span></p>
  }
  if (show === "digest") {
    const f = digestFields("SHA-256", {})
    const h1 = ha1("SHA-256", USER, SITE, PASSWORD)
    return (
      <div className="ha-stp">
        <p><span className="ha-stp-l">HA1</span><span className="mono ha-key">{h1}</span></p>
        <p><span className="ha-stp-l">HA2</span><span className="mono">{ha2("SHA-256", "GET", f.uri)}</span></p>
        <p><span className="ha-stp-l">nonce, nc, cnonce</span><span className="mono">{NONCE}, {f.nc}, {CNONCE}</span></p>
        <p><span className="ha-stp-l">response</span><span className="mono">{f.response}</span></p>
        <p className="ha-raw mono">Authorization: {digestAuthorization(f).slice(0, 96)} ...</p>
      </div>
    )
  }
  const rows: [string, string | null, string][] = [["no header", null, "read"], ["unknown token", "Bearer t-nope", "read"], ["token without the scope", "Bearer t-9c1e", "write"], ["good token", "Bearer t-9c1e", "read"]]
  return (
    <div className="ha-stp">
      {rows.map(([label, header, need]) => {
        const r = bearerReply(header, null, need)
        return <p key={label} className="ha-msg mono"><span className="ha-who">{label}</span><span className="ha-st">{r.status}{r.www ? " " + r.www : " OK"}</span></p>
      })}
    </div>
  )
}

function Figure({ show }: { show: string; cycle: boolean }) {
  return <div className="ha-fig"><Wire show={show} /><Glance on={show} /></div>
}
export function HttpauthScrolly({ children }: { children: ReactNode }) { return <Scrolly Figure={Figure}>{children}</Scrolly> }
