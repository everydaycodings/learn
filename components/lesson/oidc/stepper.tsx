"use client"
// The idtoken listing on the generic step player: encoding, signing, decoding, the signature checks, the claims and the nonce, with a nonce you can change.
import { useMemo, useState } from "react"
import type { CodeListing } from "@/lib/lesson-types"
import { StepPlayer, type PlayerStep } from "../step-player"
import { CLIENT, EXPECT, ISS, K1, MALLORY, NONCE, NOW, b64urlDecode, claimsText, headerText, jwksOf, mint, signingInput, split, validate } from "@/lib/oidc"
import { Box, Checklist, TokenStrip, cut, textOf } from "./parts"
import "./oidc.css"

export function OidcStepper({ listings }: { listings: CodeListing[] }) {
  const [stored, setStored] = useState(NONCE)
  const steps: PlayerStep[] = useMemo(() => {
    const header = headerText("k1"), payload = claimsText()
    const token = mint(payload, K1)
    const [h, p, s] = split(token)
    const sigBytes = b64urlDecode(s)!
    const mallory = mint(payload, MALLORY)
    const v = validate(token, jwksOf(K1), { ...EXPECT, nonce: stored === "" ? null : stored }, NOW)
    const vm = validate(mallory, jwksOf(K1), EXPECT, NOW)
    const sigRow = v.steps.find((x) => x.id === "signature")!
    return [
      {
        title: "Base64url", region: "encoding",
        figure: <div className="oi-fig"><Box title="Header, as text">{header}</Box><Box title="Header, base64url">{h}</Box><Box title="Claims, base64url (cut)">{cut(p, 40)}</Box></div>,
        text: <p>JSON has spaces and quotes that do not travel well in a URL or a header, so each part is turned into base64url: 64 safe characters, with - and _ and no = padding. The decoder is strict and refuses anything the encoder could not have written.</p>,
      },
      {
        title: "Sign", region: "sign",
        figure: <div className="oi-fig"><Box title="Signing input (cut)">{cut(signingInput(header, payload), 60)}</Box><Box title={`Signature: ${sigBytes.length} bytes, r then s`} key_>{cut(s, 40)}</Box></div>,
        text: <p>The provider signs the two parts as they will be sent, joined by a dot, with its private key k1. The result is two 32-byte numbers, r and s, side by side: {sigBytes.length} bytes, {s.length} characters.</p>,
      },
      {
        title: "Decode", region: "decode",
        figure: <div className="oi-fig"><TokenStrip token={token} /><Box title="Header">{textOf(h)}</Box><Box title="Claims">{textOf(p)}</Box></div>,
        text: <p>Three parts, split on the dots. Both JSON parts must be objects. Nothing decoded here is trusted yet: anyone can write any header and claims.</p>,
      },
      {
        title: "Key and signature", region: "signature",
        figure: (
          <div className="oi-fig">
            <Box title="Header says">alg ES256, kid k1</Box>
            <Box title="Key found in the provider&apos;s key set" key_>kid k1</Box>
            <p className="u-verdict" role="status">Genuine token: {sigRow.status}. Mallory&apos;s token with kid k1 written in: {vm.steps.find((x) => x.id === "signature")!.status}.</p>
          </div>
        ),
        text: <p>The relying party insists on ES256 and picks the key by kid from the keys it fetched itself. The signature is verified over the characters that arrived. A token signed by anyone else, even with kid k1 in the header, fails here.</p>,
      },
      {
        title: "iss, aud, exp", region: "claims",
        figure: (
          <table className="oi-tbl"><thead><tr><th scope="col">claim</th><th scope="col">token says</th><th scope="col">we expect</th></tr></thead>
            <tbody>
              <tr><td className="mono">iss</td><td className="mono">{ISS.replace("https://", "")}</td><td className="mono">{ISS.replace("https://", "")}</td></tr>
              <tr><td className="mono">aud</td><td className="mono">{CLIENT}</td><td className="mono">{CLIENT}</td></tr>
              <tr><td className="mono">exp</td><td className="num">1700000600</td><td>after now ({NOW}) minus 30 s</td></tr>
            </tbody></table>
        ),
        text: <p>Only now are the claims believed. The issuer must be exactly the one asked, the audience must be only our client id, and the current time must be before exp (30 seconds of leeway for clocks that disagree).</p>,
      },
      {
        title: "Nonce", region: "nonce",
        figure: <div className="oi-fig"><Checklist verdict={v} label="All checks for the genuine token" /></div>,
        text: <p>The last check compares the token&apos;s nonce with the one stored in alice&apos;s session: {v.accepted ? "they match, so printshop accepts the token." : `printshop refuses: ${v.reason}.`} Change the stored nonce below and watch this step.</p>,
      },
    ]
  }, [stored])
  return (
    <StepPlayer
      label="An ID token, from signing to the nonce check"
      listings={listings}
      steps={steps}
      checkedLabel="Run in five languages: RFC 7515 appendix A.3 verified, and each of 11 token cases gives the same answer in every language."
      header={
        <div className="u-field">
          <label htmlFor="oi-stored">Nonce stored in alice&apos;s session</label>
          <input id="oi-stored" value={stored} onChange={(e) => setStored(e.target.value)} spellCheck={false} />
        </div>
      }
    />
  )
}
