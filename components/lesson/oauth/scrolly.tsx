"use client"
import type { ReactNode } from "react"
import { Scrolly } from "../scrolly"
import { ALL, ATTACKER_BYTES, Client, NOW, RFC_BYTES, World, b64url, challengeS256, sameText } from "@/lib/oauth"
import { RUN } from "./data"
import { Chip, Kv } from "./parts"
import "./oa.css"

const fx = new Client(ALL)
const params = fx.params()
const WHY: Record<string, string> = {
  response_type: "code: give me an authorization code, not a token",
  client_id: "which app is asking",
  redirect_uri: "where to send alice back",
  scope: "what the app wants to do",
  state: "a note to self that must come back unchanged",
  code_challenge: "a fingerprint of a secret the app keeps",
  code_challenge_method: "S256: the fingerprint is SHA-256",
}

function Roles() {
  const rows: [string, string, string][] = [
    ["Resource owner", "alice", "the person whose data it is"],
    ["Client", "printshop.example", "the app that wants to act for her"],
    ["Authorization server", "example.com sign-in", "signs alice in, asks her, hands out tokens"],
    ["Resource server", "api.example.com/photos", "holds the photos and checks every token"],
  ]
  return (
    <div className="oa-fig">
      <table className="oa-tbl" aria-label="The four roles">
        <thead><tr><th scope="col">Role</th><th scope="col">Here</th><th scope="col">Job</th></tr></thead>
        <tbody>{rows.map(([a, b, c]) => <tr key={a}><th scope="row">{a}</th><td className="mono">{b}</td><td>{c}</td></tr>)}</tbody>
      </table>
      <p className="oa-lab">A scope is one named permission</p>
      <Kv label="Scopes in this lesson" rows={[["photos:read", "look at photos", ""], ["photos:write", "add and change photos", ""]]} />
    </div>
  )
}

function Authorize() {
  return (
    <div className="oa-fig">
      <p className="oa-lab">The request, one parameter per row</p>
      <Kv label="Parameters of the authorization request" rows={params.map(([k, v]) => [k, v, WHY[k]] as [string, ReactNode, string])} />
    </div>
  )
}

function Code() {
  return (
    <div className="oa-fig">
      <p className="oa-lab">The redirect back to printshop</p>
      <p className="oa-line mono">https://printshop.example/callback?code=<Chip kind="data">{RUN.code}</Chip>&amp;state=<Chip kind="data">{RUN.state}</Chip></p>
      <p className="oa-note">The code is in the address bar of alice&apos;s browser, so it can end up in history, logs and screenshots. It must be useless on its own.</p>
    </div>
  )
}

function Token() {
  return (
    <div className="oa-fig">
      <p className="oa-lab">The request, printshop to example.com directly</p>
      <Kv label="Token request" rows={[["grant_type", "authorization_code"], ["code", RUN.code], ["redirect_uri", "https://printshop.example/callback"], ["client_id", "printshop"], ["code_verifier", RUN.verifier]]} />
      <p className="oa-lab">The reply</p>
      <Kv label="Token response" rows={[["access_token", RUN.token], ["token_type", "Bearer"], ["scope", "photos:read"], ["expires_in", "3600"]]} />
    </div>
  )
}

function Api() {
  const w = new World(ALL)
  const c = new Client(ALL)
  const t = c.finish(w, w.authorize(c.request(), NOW), NOW + 1)
  const read = w.api(t.access, "photos:read", NOW + 2)
  const write = w.api(t.access, "photos:write", NOW + 2)
  const none = w.api("t_nothing", "photos:read", NOW + 2)
  return (
    <div className="oa-fig">
      <p className="oa-lab">Three calls with the same kind of request</p>
      <table className="oa-tbl" aria-label="Three calls to the photo API">
        <thead><tr><th scope="col">Call</th><th scope="col">Answer</th></tr></thead>
        <tbody>
          <tr><th scope="row" className="mono">GET /photos, token holds photos:read</th><td className="mono">{read.status} {read.text}</td></tr>
          <tr><th scope="row" className="mono">PUT /photos/1, token holds only photos:read</th><td className="mono">{write.status} {write.text}</td></tr>
          <tr><th scope="row" className="mono">GET /photos, token the server never issued</th><td className="mono">{none.status} {none.text}</td></tr>
        </tbody>
      </table>
    </div>
  )
}

function State() {
  const same = sameText(RUN.state, RUN.state)
  const other = b64url(ATTACKER_BYTES.slice(0, 16))
  return (
    <div className="oa-fig">
      <p className="oa-lab">Alice&apos;s session remembers a state. The callback must bring it back.</p>
      <table className="oa-tbl" aria-label="State compared in two callbacks">
        <thead><tr><th scope="col">Callback</th><th scope="col">state in it</th><th scope="col">printshop</th></tr></thead>
        <tbody>
          <tr><th scope="row">Alice&apos;s own</th><td className="mono">{RUN.state}</td><td>{same ? "accepts" : "refuses"}</td></tr>
          <tr><th scope="row">A link someone planted</th><td className="mono">{other}</td><td>{sameText(RUN.state, other) ? "accepts" : "refuses"}</td></tr>
          <tr><th scope="row">A link with no state</th><td className="mono">(none)</td><td>{sameText(RUN.state, "") ? "accepts" : "refuses"}</td></tr>
        </tbody>
      </table>
      <p className="oa-note">Remembered state: <span className="mono">{RUN.state}</span></p>
    </div>
  )
}

function Pkce() {
  return (
    <div className="oa-fig">
      <p className="oa-lab">The same secret, two forms</p>
      <Kv label="Verifier and challenge" rows={[["code_verifier", <Chip key="v" kind="key">{b64url(RFC_BYTES)}</Chip>, "stays inside printshop until the swap"], ["code_challenge", <Chip key="c" kind="data">{challengeS256(b64url(RFC_BYTES))}</Chip>, "SHA-256 of the line above, in base64url"]]} />
      <p className="oa-note">The two cannot be turned back into each other by anyone who sees only the challenge: SHA-256 runs one way. These are the example values of RFC 7636 Appendix B.</p>
    </div>
  )
}

function Grants() {
  const rows: [string, string, string][] = [
    ["Authorization code with PKCE", "use", "any app with a person in front of it, in a browser, on a phone or on a server"],
    ["Client credentials", "use", "one server calling another, no person involved"],
    ["Device authorization (RFC 8628)", "use", "a TV or a console with no good keyboard"],
    ["Implicit", "do not use", "the token travels in the address bar; RFC 9700 says clients should not use it"],
    ["Password (resource owner password credentials)", "do not use", "the app sees the password; RFC 9700 says it must not be used"],
  ]
  return (
    <div className="oa-fig">
      <table className="oa-tbl" aria-label="Grant types today">
        <thead><tr><th scope="col">Grant</th><th scope="col">Today</th><th scope="col">Why</th></tr></thead>
        <tbody>{rows.map(([a, b, c]) => <tr key={a}><th scope="row">{a}</th><td><b>{b}</b></td><td>{c}</td></tr>)}</tbody>
      </table>
    </div>
  )
}

function Figure({ show }: { show: string; cycle: boolean }) {
  switch (show) {
    case "roles": return <Roles />
    case "authorize": return <Authorize />
    case "code": return <Code />
    case "token": return <Token />
    case "api": return <Api />
    case "state": return <State />
    case "pkce": return <Pkce />
    default: return <Grants />
  }
}

export function OauthScrolly({ children }: { children: ReactNode }) {
  return <Scrolly Figure={Figure}>{children}</Scrolly>
}
