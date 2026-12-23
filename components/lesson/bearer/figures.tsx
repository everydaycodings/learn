"use client"
// Small static figures for the scroll in level 2, and the backend-for-frontend picture in level 4. Every number comes from lib/bearer.ts.
import { ACCESS_TTL, NOW, OPAQUE_TOKEN, REFRESH_TTL, TOKEN, mint, opaqueCheck, verifyAccess, handle } from "@/lib/bearer"
import "./br.css"

const short = (s: string, n = 22) => (s.length > n ? `${s.slice(0, n)}…` : s)
const Row = ({ mark, label, children, kind }: { mark: string; label: string; children: React.ReactNode; kind?: "no" | "on" }) => (
  <li className={kind ? `is-${kind}` : undefined}><b>{mark} {label}</b><span>{children}</span></li>
)

export function RequestFig() {
  const ok = verifyAccess(TOKEN, NOW)
  return (
    <div className="br-fig" role="group" aria-label="One request and the checks the server makes">
      <p className="br-hdr mono">GET /photos<br />Authorization: <b>Bearer {short(TOKEN, 30)}</b></p>
      <ul className="br-list">
        <Row mark="1" label="Scheme">the word is Bearer, then spaces, then token characters</Row>
        <Row mark="2" label="Algorithm">the header says HS256, the only one this server allows</Row>
        <Row mark="3" label="Signature">recomputed with the server&apos;s key: it matches</Row>
        <Row mark="4" label="Expiry">{ACCESS_TTL / 60} minutes after it was made: still good</Row>
        <Row mark="5" label="Audience">names api.example.com, this server</Row>
      </ul>
      <p className="u-cap">Answer: <code>{handle(`Bearer ${TOKEN}`, NOW)}</code> ({ok.reason})</p>
    </div>
  )
}

export function LookupFig() {
  const row = { exp: NOW + ACCESS_TTL, revoked: false }
  return (
    <div className="br-fig" role="group" aria-label="An opaque token and a self-contained token, before and after alice signs out">
      <div className="br-two">
        <div className="br-box">
          <h4>Opaque: looked up</h4>
          <p className="mono">{short(OPAQUE_TOKEN, 16)}</p>
          <p>The server keeps a table: token, who, scope, expiry, revoked or not.</p>
          <p>Now: <b>{opaqueCheck(row, NOW)}</b></p>
          <p>After sign-out: <b>{opaqueCheck({ ...row, revoked: true }, NOW + 60)}</b>, at once.</p>
        </div>
        <div className="br-box">
          <h4>Self-contained: verified</h4>
          <p className="mono">{short(TOKEN, 16)}</p>
          <p>The token carries who, scope and expiry, and a signature. The server keeps nothing.</p>
          <p>Now: <b>{verifyAccess(TOKEN, NOW).ok ? "active" : "refused"}</b></p>
          <p>After sign-out: <b>{verifyAccess(TOKEN, NOW + 60).ok ? "still active" : "refused"}</b>, until the expiry.</p>
        </div>
      </div>
    </div>
  )
}

export function PairFig() {
  const steps: [string, string][] = [
    ["Sign in", `alice proves who she is once. She gets an access token (${ACCESS_TTL / 60} minutes) and a refresh token (${REFRESH_TTL / 86400} days).`],
    ["Call the API", "Every request carries the access token in the Authorization header."],
    ["It runs out", "After 15 minutes the API answers 401 and the app knows it needs a new one."],
    ["Refresh", "The app sends the refresh token to the sign-in server only. It gets a new access token and a new refresh token."],
    ["Carry on", "alice noticed nothing. The refresh token never goes to the API."],
  ]
  return (
    <div className="br-fig" role="group" aria-label="The access and refresh token pattern in five steps">
      <ol className="br-list">{steps.map(([t, d], i) => <Row key={t} mark={`${i + 1}.`} label={t}>{d}</Row>)}</ol>
    </div>
  )
}

export function FamilyFig({ show }: { show: "chain" | "reuse" }) {
  const t = [1, 2, 3].map((n) => short(mint(n), 11))
  const dead = show === "reuse"
  return (
    <div className="br-fig" role="group" aria-label={dead ? "Family of refresh tokens after a reused token revoked it" : "A family of refresh tokens, each retired when traded in"}>
      <ul className="br-chain">
        <li className="is-used"><b>Token 1</b><span className="mono">{t[0]}</span><span>traded in, retired</span></li>
        <li className={dead ? "is-dead" : "is-used"}><b>Token 2</b><span className="mono">{t[1]}</span><span>{dead ? "revoked with the family" : "traded in, retired"}</span></li>
        <li className={dead ? "is-dead" : undefined}><b>Token 3</b><span className="mono">{t[2]}</span><span>{dead ? "revoked with the family" : "the only one that works"}</span></li>
      </ul>
      <p className="u-cap">{dead ? "Someone shows token 1 again. Only a copy could do that. The server cannot tell alice from the thief, so it revokes all three." : "Each use retires the token and hands out the next. One family per sign-in."}</p>
    </div>
  )
}

export function BffFig() {
  return (
    <div className="br-fig" role="group" aria-label="Backend for frontend: tokens stay on the server">
      <div className="br-two">
        <div className="br-box"><h4>Browser</h4><p>Holds only a session cookie: HttpOnly, Secure, SameSite. Page scripts cannot read it. No access token and no refresh token are here.</p></div>
        <div className="br-box"><h4>Backend for frontend (BFF)</h4><p>Your own server. It holds the tokens, adds <code>Authorization: Bearer</code> to calls it makes for the page, and does the refreshing.</p></div>
      </div>
      <p className="u-cap">The page calls the BFF with its cookie. The BFF calls the API with the bearer token. A script injected into the page can still ask the BFF to act while the page is open, but it cannot carry a token away.</p>
    </div>
  )
}
