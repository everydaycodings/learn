"use client"
// Level 2 figure: the sign-in flow, the ID token, its checks, discovery, key rotation and account linking. Every value comes from lib/oidc.ts.
import type { ReactNode } from "react"
import { Scrolly } from "../scrolly"
import {
  EMAIL, EXPECT, ISS, JWKS_URI, K1, K2, NONCE, NOW, OTHER_ISS, SUB, WELL_KNOWN,
  check, claimsText, discovery, jwkOf, link, mint, newRp, provider, rotate, split, validate, jwksOf,
} from "@/lib/oidc"
import { Box, Checklist, TokenStrip, cut, textOf } from "./parts"
import "./oidc.css"

const TOKEN = mint(claimsText({ email: EMAIL }), K1)
const CLAIMS = JSON.parse(claimsText()) as Record<string, string | number>
const MEANING: Record<string, string> = {
  iss: "who made the token: example.com",
  sub: "alice's id at example.com",
  aud: "which app it is for: printshop",
  exp: "the second it stops being good",
  iat: "when it was made",
  auth_time: "when alice last typed her password",
  nonce: "the value printshop stored before she left",
}

function Rotation() {
  const op = provider(ISS, K1)
  const rp = newRp(op)
  const first = check(rp, op, mint(claimsText(), K1), EXPECT)
  rotate(op, K2)
  const cached = rp.jwks.map((k) => k.kid).join(" ")
  const second = check(rp, op, mint(claimsText(), K2), EXPECT)
  const after = rp.jwks.map((k) => k.kid).join(" ")
  return (
    <div className="oi-scroll">
      <table className="oi-tbl">
        <caption>Printshop keeps a copy of example.com&apos;s keys</caption>
        <thead><tr><th scope="col">When</th><th scope="col">Token&apos;s kid</th><th scope="col">Printshop&apos;s copy</th><th scope="col">Result</th></tr></thead>
        <tbody>
          <tr><td>Before rotation</td><td className="mono">k1</td><td className="mono">k1</td><td>{first.verdict.accepted ? "accepted" : first.verdict.reason}</td></tr>
          <tr><td>Example.com adds k2 and signs with it</td><td className="mono">k2</td><td className="mono">{cached}</td><td>unknown key: fetch the key set again, once</td></tr>
          <tr><td>After that one fetch</td><td className="mono">k2</td><td className="mono">{after}</td><td>{second.verdict.accepted ? "accepted" : second.verdict.reason}</td></tr>
        </tbody>
      </table>
    </div>
  )
}

function Linking() {
  const evil = JSON.parse(claimsText({ iss: OTHER_ISS, sub: "m-77", email: EMAIL, email_verified: false })) as Record<string, unknown>
  const op = provider(ISS, K1)
  const byEmail = link(newRp(op), evil, "email")
  const byPair = link(newRp(op), evil, "iss+sub")
  return (
    <div className="oi-fig">
      <Box title="Alice already has account 1">{ISS.replace("https://", "")} | {SUB}  ·  email {EMAIL}</Box>
      <Box title={`Mallory signs in at ${OTHER_ISS.replace("https://", "")}, where he may write any email`}>sub m-77  ·  email {EMAIL}  ·  email_verified false</Box>
      <table className="oi-tbl">
        <thead><tr><th scope="col">Match on</th><th scope="col">Mallory opens</th></tr></thead>
        <tbody>
          <tr><td>the email</td><td className="is-bad">account {byEmail}, which is alice&apos;s</td></tr>
          <tr><td>iss + sub</td><td>account {byPair}, a new empty one</td></tr>
        </tbody>
      </table>
    </div>
  )
}

function Figure({ show }: { show: string; cycle: boolean }) {
  if (show === "why") {
    return (
      <div className="oi-fig">
        <div className="oi-two">
          <Box title="Access token (OAuth 2.0)">Printshop may read alice&apos;s photos. It says nothing about who is at the keyboard.</Box>
          <Box title="ID token (OpenID Connect)" key_>This sign-in was made by alice, at example.com, for printshop, a minute ago.</Box>
        </div>
        <p className="u-cap">Add the word openid to the scopes and the provider also returns an ID token.</p>
      </div>
    )
  }
  if (show === "flow") {
    return (
      <div className="oi-fig">
        <ol className="oi-checks" aria-label="The sign-in in six steps">
          {[
            ["Printshop stores", `state and nonce (${cut(NONCE, 8)}) in alice's session`],
            ["Browser goes to", `${ISS}/authorize?scope=openid&nonce=…&state=…&code_challenge=…`],
            ["Alice signs in", "at example.com only"],
            ["Browser returns", "to printshop with a one-use code and the same state"],
            ["Printshop asks", `${ISS}/token with the code and the PKCE verifier. It gets an ID token`],
            ["Printshop checks", "the token (next stops), then starts its own session cookie"],
          ].map(([a, b], i) => <li key={i} data-status="pass"><span className="oi-st">{i + 1}</span><span>{a}</span><span className="oi-note">{b}</span></li>)}
        </ol>
      </div>
    )
  }
  if (show === "token") {
    const [h, p] = split(TOKEN)
    return (
      <div className="oi-fig">
        <TokenStrip token={TOKEN} />
        <Box title="Header, decoded">{textOf(h)}</Box>
        <div className="oi-scroll">
          <table className="oi-tbl">
            <caption>Claims, decoded</caption>
            <tbody>{Object.entries(CLAIMS).map(([k, v]) => <tr key={k}><th scope="row" className="mono">{k}</th><td className="mono">{String(v)}</td><td>{MEANING[k]}</td></tr>)}</tbody>
          </table>
        </div>
        <p className="u-cap">Claims part is {p.length} characters, cut in the strip above.</p>
      </div>
    )
  }
  if (show === "check") {
    return (
      <div className="oi-fig">
        <Checklist verdict={validate(TOKEN, jwksOf(K1), EXPECT, NOW)} label="Validation of alice's token" />
        <p className="u-cap">The order matters: nothing in the token is believed until the signature has been checked.</p>
      </div>
    )
  }
  if (show === "discovery") {
    const doc = JSON.parse(discovery(provider(ISS, K1))) as Record<string, string>
    return (
      <div className="oi-fig">
        <Box title="Printshop asks">GET {WELL_KNOWN}</Box>
        <Box title="Example.com answers">{Object.entries(doc).map(([k, v]) => `${k}: ${v}`).join("\n")}</Box>
        <Box title={`Then printshop asks ${JWKS_URI.replace("https://", "")}`} key_>kid {jwkOf(K1).kid}, kty EC, crv P-256, x {cut(jwkOf(K1).x, 12)}, y {cut(jwkOf(K1).y, 12)}</Box>
        <p className="u-cap">Real discovery documents list more fields. The issuer in the document must equal the address it came from.</p>
      </div>
    )
  }
  if (show === "rotate") return <Rotation />
  return <Linking />
}

export function OidcScrolly({ children }: { children: ReactNode }) { return <Scrolly Figure={Figure}>{children}</Scrolly> }
