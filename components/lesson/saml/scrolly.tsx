"use client"
// Level 2 figures: the two flows, the assertion, metadata, the signature, wrapping, replay and the checks. Every value comes from lib/saml.ts.
import type { ReactNode } from "react"
import { Scrolly } from "../scrolly"
import { ACS, ARRIVES, ASSERTION, IDP, MALLORY_ID, REQ, SP, canon, digestOf, issue, newCtx, parse, sign, signedInfo, verify, wrapped } from "@/lib/saml"
import { Box, Checklist, DocView, cut } from "./parts"
import "./saml.css"

const SSO = "https://login.example.com/idp/sso"

function SpFlow() {
  return (
    <ol className="sm-seq" aria-label="Service-provider-initiated login">
      <li><b>1. Browser to app</b><span>Alice opens https://app.example.com/reports. No session.</span></li>
      <li><b>2. App to browser: redirect to the IdP</b><span className="mono">GET {SSO}?SAMLRequest=…&amp;RelayState=/reports</span><span>The request says: ID {REQ}, from {SP}, answer to {ACS}. It is compressed and base64 encoded into the URL (the HTTP-Redirect binding). The app remembers {REQ} for this browser.</span></li>
      <li><b>3. Alice and the IdP</b><span>She signs in at login.example.com. The app never sees her password.</span></li>
      <li><b>4. IdP to browser: a form that posts itself</b><span className="mono">POST {ACS}  SAMLResponse=…  RelayState=/reports</span><span>The response, base64 encoded, travels in a form the browser submits (the HTTP-POST binding). It reaches the app through Alice&apos;s browser, not directly.</span></li>
      <li><b>5. App</b><span>Runs the checks, starts its own session, and sends Alice to /reports. RelayState is only a hint: use it only if it is a path on your own site.</span></li>
    </ol>
  )
}

function IdpFlow() {
  const rows: [string, string, string][] = [
    ["Where it starts", "At the app. Alice opens the app first.", "At the IdP portal. Alice clicks the app's tile."],
    ["A request", `Yes: AuthnRequest ${REQ}, remembered by the app`, "None"],
    ["InResponseTo in the assertion", `${REQ}`, "absent (the standard says it must be absent)"],
    ["Can the app tie it to this browser?", "Yes, by the request it saved", "No: nothing was asked"],
    ["Main risk", "Wrapping, replay, wrong audience", "The same, plus login CSRF: an attacker pushes a genuine assertion for his own account into Alice's browser"],
    ["How to limit it", "Do all the checks", "Leave it off. If it must be on: allow-list one IdP, keep assertions short, keep the replay list, land on a fixed page"],
  ]
  return (
    <div className="sm-scroll">
      <table className="sm-tbl">
        <caption>Two ways a SAML login starts</caption>
        <thead><tr><th scope="col"></th><th scope="col">SP-initiated</th><th scope="col">IdP-initiated</th></tr></thead>
        <tbody>{rows.map(([a, b, c]) => <tr key={a}><th scope="row">{a}</th><td>{b}</td><td>{c}</td></tr>)}</tbody>
      </table>
    </div>
  )
}

function AssertionMap() {
  const rows: [string, string, string][] = [
    ["Issuer", IDP.replace("https://", ""), "is our identity provider, as its metadata says"],
    ["Subject, NameID", "alice@example.com", "who this is about: the key for her account"],
    ["SubjectConfirmationData: Recipient", ACS.replace("https://", ""), "equals the address the response was posted to"],
    ["SubjectConfirmationData: NotOnOrAfter", "1700000240", "the delivery window has not closed"],
    ["SubjectConfirmationData: InResponseTo", REQ, "is a request this browser's session made"],
    ["Conditions: NotBefore, NotOnOrAfter", "1699999940 to 1700000240", "now is inside, give or take 30 seconds"],
    ["AudienceRestriction, Audience", SP.replace("https://", ""), "is us"],
    ["AuthnStatement: AuthnInstant", "1699999990", "when Alice signed in at the IdP, if the app needs a recent login"],
    ["Attribute: role", "editor", "what the app uses to set her rights, only after all checks"],
  ]
  return (
    <div className="sm-scroll">
      <table className="sm-tbl">
        <caption>The assertion, field by field</caption>
        <thead><tr><th scope="col">Element</th><th scope="col">Alice&apos;s value</th><th scope="col">The app checks that it</th></tr></thead>
        <tbody>{rows.map(([a, b, c]) => <tr key={a}><th scope="row">{a}</th><td className="mono">{b}</td><td>{c}</td></tr>)}</tbody>
      </table>
    </div>
  )
}

function Metadata() {
  return (
    <div className="sm-two">
      <div className="sm-fig">
        <Box title="The IdP publishes (its metadata)">entityID {IDP}</Box>
        <Box title="Where to send requests">{SSO} (HTTP-Redirect)</Box>
        <Box title="Its signing certificate: a public key" key_>X.509 certificate, valid for some years</Box>
      </div>
      <div className="sm-fig">
        <Box title="The app publishes (its metadata)">entityID {SP}</Box>
        <Box title="Where to post responses (ACS)">{ACS} (HTTP-POST)</Box>
        <Box title="Rotation">The IdP publishes the new certificate next to the old one first, then switches</Box>
      </div>
    </div>
  )
}

function SigFig() {
  const els = parse(issue())!
  const text = canon(els, 1)
  const digest = digestOf(text)
  const info = signedInfo(ASSERTION, digest)
  return (
    <div className="sm-fig">
      <Box title="1. Canonical text of the assertion (the Signature inside it left out)">{text}</Box>
      <Box title="2. Its digest (SHA-256)">{digest}</Box>
      <Box title="3. SignedInfo: which element, and its digest">{info}</Box>
      <Box title="4. SignatureValue: the signature over SignedInfo" key_>{cut(sign("idp-signing-key-4f9a2c", info), 64)}</Box>
    </div>
  )
}

function WrapTree() {
  return (
    <div className="sm-fig">
      <DocView text={wrapped()} label="A wrapped response" tags={{ _evil01: "a careless app reads this one", [MALLORY_ID]: "the signature check finds this one" }} />
      <p className="sm-note">Mallory&apos;s own signed assertion (for mallory@example.com) is still intact, so its signature is valid. It has only been moved inside an Extensions element. The made-up assertion for alice, with role admin, sits where an app looks first and has no signature at all.</p>
    </div>
  )
}

function ReplayFig() {
  const doc = issue()
  const sp = newCtx()
  const a = verify(doc, sp), b = verify(doc, sp)
  const idp = issue({ inResponseTo: null })
  const ic = newCtx({ allowUnsolicited: true })
  const c = verify(idp, ic), d = verify(idp, ic)
  const word = (v: ReturnType<typeof verify>) => (v.accepted ? "accepted" : v.reason)
  return (
    <div className="sm-scroll">
      <table className="sm-tbl">
        <caption>The same response, posted twice</caption>
        <thead><tr><th scope="col">Kind</th><th scope="col">First post</th><th scope="col">Second post</th></tr></thead>
        <tbody>
          <tr><th scope="row">SP-initiated</th><td>{word(a)}</td><td>{word(b)}</td></tr>
          <tr><th scope="row">IdP-initiated, switched on</th><td>{word(c)}</td><td>{word(d)}</td></tr>
        </tbody>
      </table>
    </div>
  )
}

function Figure({ show }: { show: string; cycle: boolean }): ReactNode {
  if (show === "flow") return <SpFlow />
  if (show === "idp") return <IdpFlow />
  if (show === "assertion") return <AssertionMap />
  if (show === "meta") return <Metadata />
  if (show === "sig") return <SigFig />
  if (show === "wrap") return <WrapTree />
  if (show === "replay") return <ReplayFig />
  return <div className="sm-fig"><Checklist verdict={verify(issue(), newCtx({ now: ARRIVES }))} label="All eleven checks for alice's response" /></div>
}
export function SamlScrolly({ children }: { children: ReactNode }) { return <Scrolly Figure={Figure}>{children}</Scrolly> }
