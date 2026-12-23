"use client"
import { useMemo, useState } from "react"
import type { CodeListing } from "@/lib/lesson-types"
import { StepPlayer, type PlayerStep } from "../step-player"
import { ALL, AUTH_URL, Client, EVIL_REDIRECT, NOW, REDIRECT, RFC_BYTES, World, b64url, challengeS256, pct } from "@/lib/oauth"
import { toHex, sha256, fromText } from "@/lib/sha256"
import { Chip, Kv } from "./parts"
import "./oa.css"

const VERIFIERS = [
  { id: "right", label: "the right verifier" },
  { id: "flipped", label: "the right one with one bit changed" },
  { id: "empty", label: "no verifier" },
  { id: "short", label: "the right one without its first character" },
]
const REDIRECTS = [{ id: "ok", label: "the registered one" }, { id: "evil", label: "an attacker's address" }]

export function OauthStepper({ listings }: { listings: CodeListing[] }) {
  const [v, setV] = useState("right")
  const [r, setR] = useState("ok")
  const steps: PlayerStep[] = useMemo(() => {
    const c = new Client(ALL)
    const verifier = c.verifier
    const challenge = challengeS256(verifier)
    const digest = sha256(fromText(verifier))
    const w = new World(ALL)
    const a = w.authorize(c.request(), NOW)
    const sent = v === "right" ? verifier : v === "flipped" ? b64url(RFC_BYTES.map((x, i) => (i === 0 ? x ^ 1 : x))) : v === "empty" ? "" : verifier.slice(1)
    const redirect = r === "ok" ? REDIRECT : EVIL_REDIRECT
    const got = w.token({ grant_type: "authorization_code", code: a.code, client_id: "printshop", redirect_uri: redirect, code_verifier: sent }, NOW + 2)
    const second = w.token({ grant_type: "authorization_code", code: a.code, client_id: "printshop", redirect_uri: REDIRECT, code_verifier: verifier }, NOW + 3)
    const raw = ["photos:read photos:write", REDIRECT, "a b&c"]
    return [
      { title: "32 bytes become the verifier", region: "verifier", figure: <div className="oa-fig"><p className="oa-lab">32 random bytes, as numbers</p><p className="oa-bytes mono">{RFC_BYTES.join(" ")}</p><p className="oa-lab">The same bytes as base64url text</p><p className="oa-line mono"><Chip kind="key">{b64url(RFC_BYTES)}</Chip></p></div>, text: <p>Three bytes become four characters, so 32 bytes become 43 (the last byte makes 2 characters, with no padding). The bytes are the RFC 7636 example. A real client draws new ones from a secure random generator for every sign-in.</p> },
      { title: "Hash the text, write it as base64url", region: "verifier", figure: <div className="oa-fig"><p className="oa-lab">SHA-256 of the 43 characters (as text), first 8 bytes in hex</p><p className="oa-line mono">{toHex(digest.slice(0, 8))}…</p><p className="oa-lab">All 32 bytes as base64url: the challenge</p><p className="oa-line mono"><Chip>{challenge}</Chip></p></div>, text: <p>The 43 characters are hashed as text, not decoded back to bytes first. The result is another 43 characters: the code_challenge. It goes into the authorization URL. The verifier does not.</p> },
      { title: "Percent-encode each value", region: "url", figure: <div className="oa-fig"><Kv label="Raw and encoded values" rows={raw.map((x) => [x, pct(x)] as [string, string])} /><p className="oa-note">Full URL: <span className="mono">{AUTH_URL}?…</span></p></div>, text: <p>Characters that mean something in a URL are written as a percent sign and two hex digits: a space is %20, a colon is %3A, a slash is %2F. Letters, digits and the four characters - . _ ~ stay as they are.</p> },
      { title: "The server stores what the code is tied to", region: "server", figure: <div className="oa-fig"><Kv label="The record behind one code" rows={[["code", a.code], ["client", "printshop"], ["redirect", REDIRECT], ["challenge", challenge], ["used", "no"]]} /></div>, text: <p>One record per code. The code is tied to the client, the redirect URI and the challenge, and it can be used once.</p> },
      { title: "Present a verifier", region: "run", figure: <div className="oa-fig"><Kv label="The attempt" rows={[["verifier", sent || "(none)"], ["redirect_uri", redirect]]} /><p className="u-verdict" role="status" aria-live="polite">{got.access ? "Token issued." : `${got.error}: ${got.why}.`} A second try with everything right then gets: {second.access ? "a token" : `${second.error} (${second.by})`}.</p></div>, text: <p>Choose what the caller presents with the two lists above the code. Only the right verifier with the registered redirect passes. The listing prints the same cases with the words invalid_grant and ok.</p> },
    ]
  }, [v, r])
  return (
    <StepPlayer
      label="PKCE and the code, step by step"
      listings={listings}
      steps={steps}
      checkedLabel="Output checked in all five languages, and the challenge against the RFC 7636 Appendix B example"
      header={
        <div className="oa-ctl">
          <div className="u-field">
            <label htmlFor="oa-v">Verifier presented at the token endpoint</label>
            <select id="oa-v" value={v} onChange={(e) => setV(e.target.value)}>{VERIFIERS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select>
          </div>
          <div className="u-field">
            <label htmlFor="oa-r">Redirect URI presented</label>
            <select id="oa-r" value={r} onChange={(e) => setR(e.target.value)}>{REDIRECTS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select>
          </div>
        </div>
      }
    />
  )
}
