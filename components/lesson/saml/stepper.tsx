"use client"
// The saml-verify listing on the generic step player, with a name you can change after the assertion was signed.
import { useMemo, useState } from "react"
import type { CodeListing } from "@/lib/lesson-types"
import { StepPlayer, type PlayerStep } from "../step-player"
import { ARRIVES, ASSERTION, canon, digestOf, issue, newCtx, parse, sign, signedInfo, verify } from "@/lib/saml"
import { Box, Checklist, DocView, cut } from "./parts"
import "./saml.css"

const NAME = "alice@example.com"

export function SamlStepper({ listings }: { listings: CodeListing[] }) {
  const [name, setName] = useState(NAME)
  const steps: PlayerStep[] = useMemo(() => {
    const clean = name.replace(/[\s=]/g, "") || "x"
    const sent = issue()
    const doc = sent.replace(`NameID=${NAME}`, `NameID=${clean}`)
    const els = parse(sent)!
    const text = canon(els, 1)
    const digest = digestOf(text)
    const v = verify(doc, newCtx({ now: ARRIVES }))
    const sigRow = v.rows.find((r) => r.id === "signature")!
    return [
      { title: "Parse", region: "parse", figure: <div className="sm-fig"><DocView text={doc} label="The document that arrived" /></div>, text: <p>One element per line, two spaces per level. A line that does not fit the format makes the whole document invalid. Nothing read here is trusted yet: {els.length} elements, and anyone can write any of them.</p> },
      { title: "Canonical text", region: "canon", figure: <div className="sm-fig"><Box title="What the signature covers: the assertion, without its Signature line">{text}</Box></div>, text: <p>The signature covers exact text, so both sides must write the same text. The element&apos;s indent is counted from the element itself, which is why moving it deeper changes nothing. A signature inside an element never covers itself.</p> },
      { title: "Digest and signature value", region: "sign", figure: <div className="sm-fig"><Box title="Digest of the canonical text">{digest}</Box><Box title="Signature value over Reference and Digest" key_>{cut(sign("idp-signing-key-4f9a2c", signedInfo(ASSERTION, digest)), 64)}</Box></div>, text: <p>Hash the text, then sign a small note that holds the element&apos;s ID and the hash. This is what the identity provider did before sending. The app does the same sums and compares.</p> },
      { title: "Issue", region: "issue", figure: <div className="sm-fig"><DocView text={sent} label="What the identity provider sent" /></div>, text: <p>The identity provider builds the assertion, hashes it without a signature, signs, and puts the signature inside as its first child. Change the name below: the document that arrives is no longer the one that was signed.</p> },
      { title: "Verify", region: "verify", figure: <div className="sm-fig"><Checklist verdict={v} label="Checks on the document that arrived" /></div>, text: <p>The checks run in a fixed order and stop at the first failure. The signature check is {sigRow.status === "pass" ? "passing: the document is exactly what was signed" : `failing: ${sigRow.note}`}. Only after it passes does the app read the issuer, times, audience, recipient, request and ID.</p> },
      { title: "Run it", region: "run", figure: <div className="sm-fig"><p className="u-verdict" role="status">{v.accepted ? `accepted ${v.nameId} role=${v.role}` : `refused ${v.reason}`}</p></div>, text: <p>The listing prints each check and the result. With the name unchanged it prints accepted alice@example.com role=editor.</p> },
    ]
  }, [name])
  return (
    <StepPlayer
      label="A SAML response, from canonical text to the checks"
      listings={listings}
      steps={steps}
      checkedLabel="Run in five languages: SHA-256 and HMAC-SHA-256 against NIST and RFC 4231 values in the library check, and the same 14 lines from every language."
      header={
        <div className="u-field">
          <label htmlFor="sm-name">Change the name after it was signed</label>
          <input id="sm-name" value={name} onChange={(e) => setName(e.target.value)} spellCheck={false} />
        </div>
      }
    />
  )
}
