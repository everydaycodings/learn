"use client"
// The `jwt` listing on the generic step player: change the payload or the key and watch every value after it change.
import { useMemo, useState } from "react"
import { ArrowCounterClockwise } from "@phosphor-icons/react"
import { CAREFUL, HEADER_TEXT, KEY_TEXT, NOW, PAYLOAD_TEXT, TOKEN, b64urlEncode, b64urlToText, fromText, hmacSha256, listingCases, signHs256, split, toHex, verifyToken } from "@/lib/jwt"
import type { CodeListing } from "@/lib/lesson-types"
import { StepPlayer, type PlayerStep } from "../step-player"
import { TokenView, pretty } from "./parts"
import "./jw.css"

const bits = (n: number) => n.toString(2).padStart(8, "0")
const Row = ({ label, children }: { label: string; children: React.ReactNode }) => <div className="jw-row"><span>{label}</span>{children}</div>
const Cells = ({ items, t, label }: { items: string[]; t: "data" | "key" | "plain"; label: string }) => (
  <span className="jw-cells" role="img" aria-label={`${label}: ${items.join(" ")}`}>{items.map((x, i) => <i key={i} data-t={t} aria-hidden>{x}</i>)}</span>
)
const short = (s: string, n = 24) => (s.length > n ? s.slice(0, n) + "…" : s)

export function JwtStepper({ listings }: { listings: CodeListing[] }) {
  const [payload, setPayload] = useState(PAYLOAD_TEXT)
  const [keyText, setKey] = useState(KEY_TEXT)
  const changed = payload !== PAYLOAD_TEXT || keyText !== KEY_TEXT

  const steps: PlayerStep[] = useMemo(() => {
    const key = fromText(keyText)
    const token = signHs256(HEADER_TEXT, payload, key)
    const [h, p, s] = split(token)
    const input = `${h}.${p}`
    const mac = hmacSha256(key, fromText(input))
    const verdict = verifyToken(token, CAREFUL, NOW, key)
    const st = (id: string) => verdict.steps.find((x) => x.id === id)!
    const first3 = fromText(HEADER_TEXT).slice(0, 3)
    const n24 = first3.map(bits).join("")
    const sixes = n24.match(/.{6}/g)!.map((g) => parseInt(g, 2))
    const demo = listingCases()
    return [
      {
        title: "Text becomes base64url", region: "encoding",
        figure: (
          <div className="jw-fig">
            <Row label="The first 3 characters of the header text, as bytes"><Cells items={first3.map((b) => b.toString(16).padStart(2, "0"))} t="data" label="First bytes" /></Row>
            <Row label="Their 24 bits, cut into four groups of 6"><Cells items={n24.match(/.{6}/g)!} t="data" label="Six-bit groups" /></Row>
            <Row label="Each group is a number 0 to 63, and picks one character"><Cells items={sixes.map(String)} t="plain" label="Numbers" /></Row>
            <Row label="Characters"><Cells items={b64urlEncode(first3).split("")} t="data" label="Characters" /></Row>
          </div>
        ),
        text: <p>Three bytes make 24 bits. Cut them into four groups of 6 bits, and each group is a number from 0 to 63 that picks a character from 64 safe ones. The header&apos;s first three bytes give <code>{b64urlEncode(first3)}</code>, which is how every JWT begins. The last two characters of the alphabet are <code>-</code> and <code>_</code>, and there is no <code>=</code> at the end.</p>,
      },
      {
        title: "Sign the two parts", region: "sign",
        figure: (
          <div className="jw-fig">
            <Row label="The signing input: both parts, joined by a dot"><span className="jw-pre">{short(input, 60)}</span></Row>
            <Row label="HMAC-SHA-256 with the key (32 bytes, shown as hex)"><span className="jw-pre">{short(toHex(mac), 40)}</span></Row>
            <Row label="The same 32 bytes as base64url: the signature part"><span className="jw-pre">{s}</span></Row>
          </div>
        ),
        text: <p>The signature covers the text of the first two parts, exactly as they will travel, with the dot between them. The HMAC gives 32 bytes, and base64url turns them into {s.length} characters. Join the three parts with dots and the token is done: {token.length} characters in all.</p>,
      },
      {
        title: "Check the shape", region: "shape",
        figure: (
          <div className="jw-fig">
            <TokenView token={token} label="The token split at its dots" />
            <p className="jw-note">{st("shape").status === "pass" ? "Three parts. Each one is real base64url, and the header is a JSON object." : st("shape").note}</p>
          </div>
        ),
        text: <p>The server starts by looking at what arrived. Exactly three parts, each made only of the 64 allowed characters, each decoding to what it should. Some decoders skip characters they do not know, and that is not what we want: a token with a stray character must be refused, not repaired.</p>,
      },
      {
        title: "The server picks the algorithm", region: "algorithm",
        figure: (
          <div className="jw-fig">
            <Row label="Header, read from the first part"><pre className="jw-pre">{pretty(b64urlToText(h))}</pre></Row>
            <p className="jw-note">{st("alg").note}.</p>
          </div>
        ),
        text: <p>The header says which algorithm the issuer used. The server reads it only to compare with the one thing it is willing to accept, <code>HS256</code>. It never switches to whatever the token asks for. A token that names &quot;none&quot;, &quot;hs256&quot; or &quot;HS512&quot; is refused here, before any key is touched.</p>,
      },
      {
        title: "Check the signature", region: "signature",
        figure: (
          <div className="jw-fig">
            <Row label="Signature in the token"><span className="jw-pre">{s}</span></Row>
            <Row label="Signature the server makes from the first two parts"><span className="jw-pre">{b64urlEncode(mac)}</span></Row>
            <p className="jw-note">{st("signature").status === "pass" ? "Equal, so only a holder of the key could have made this token." : st("signature").note}</p>
          </div>
        ),
        text: <p>The server makes the signature again from the characters it received, and compares it with the one in the token. The comparison looks at every byte and takes the same time wherever they differ. A different payload gives a completely different signature, so an edited token fails here.</p>,
      },
      {
        title: "Only now read the claims", region: "claims",
        figure: (
          <div className="jw-fig">
            <Row label="Payload, read from the second part"><pre className="jw-pre">{pretty(b64urlToText(p))}</pre></Row>
            <ul className="jw-simple">
              {(["exp", "iss", "aud"] as const).map((id) => <li key={id}><b>{id}</b>: {st(id).status === "pass" ? "passed" : st(id).status === "fail" ? `failed. ${st(id).note}` : "not reached"}{st(id).status === "pass" ? `. ${st(id).note}` : ""}</li>)}
            </ul>
            <p className="jw-note">The server&apos;s clock here is {NOW}, which is 300 seconds after the token was made.</p>
          </div>
        ),
        text: <p>After the signature is good, the payload can be believed to come from the issuer. Even so it has to be right for this moment and this service: <code>exp</code> must be a whole number that has not passed, <code>iss</code> must be the issuer we trust, and <code>aud</code> must name us. A signed token for another service is still refused.</p>,
      },
      {
        title: "Run the cases", region: "demo",
        figure: (
          <div className="jw-fig">
            <ul className="jw-simple">{demo.map(([name, reason]) => <li key={name}><b>{name}</b>: {reason}</li>)}</ul>
            <p className="jw-note">These are the lines the program prints for our token and its variations. They do not change when you edit the payload or key above.</p>
          </div>
        ),
        text: <p>The program signs our token, checks the signature against the RFC 7515 Appendix A.1 example, and then sends the careful verifier a genuine token and eight that are wrong in different ways. Each wrong one is refused for its own reason, and the genuine one is accepted. Our own token begins <code>{TOKEN.slice(0, 20)}…</code>.</p>,
      },
    ]
  }, [payload, keyText])

  const header = (
    <>
      <div className="u-field">
        <label htmlFor="jw-st-payload">Payload (JSON text)</label>
        <input id="jw-st-payload" className="mono" value={payload} maxLength={300} spellCheck={false} autoComplete="off" onChange={(e) => setPayload(e.target.value)} />
      </div>
      <div className="u-field">
        <label htmlFor="jw-st-key">Key (text, 32 bytes for HS256)</label>
        <input id="jw-st-key" className="mono" value={keyText} maxLength={64} spellCheck={false} autoComplete="off" onChange={(e) => setKey(e.target.value)} />
      </div>
      <div className="sp-wide">
        <button type="button" className="u-link" onClick={() => { setPayload(PAYLOAD_TEXT); setKey(KEY_TEXT) }} disabled={!changed}><ArrowCounterClockwise size={14} aria-hidden /> Reset to our example</button>
      </div>
    </>
  )
  return <StepPlayer label="Make and check a token step by step" listings={listings} steps={steps} header={header} checkedLabel="Run here: matches RFC 7515 A.1, accepts the real token, rejects eight wrong ones" />
}
