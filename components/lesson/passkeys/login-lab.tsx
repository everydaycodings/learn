"use client"
// The signature interaction: play a login, change one thing, see which server check refuses it, beside what a password login would have done.
import { useId, useMemo, useState } from "react"
import { CheckCircle, XCircle } from "@phosphor-icons/react"
import { RP_ID, REASON, rpIdHash, SCENARIOS, STORED_COUNTER, b64url, CHALLENGE, play, readCounter, toHex, type CheckId } from "@/lib/passkeys"
import "./passkeys.css"

const LABEL: Record<CheckId, string> = {
  format: "Format: 37 bytes or more, and client data is JSON",
  type: "Type is webauthn.get",
  challenge: "Challenge is the one we issued",
  origin: "Origin is one we expect",
  crossOrigin: "Not used from a frame on another site",
  rpIdHash: "rpIdHash is the hash of our site ID",
  up: "User present (UP)",
  uv: "User verified (UV), which this site requires",
  backup: "Backup flags make sense",
  signature: "Signature fits the stored public key",
  counter: "Counter went up",
}
const PLAIN: Record<CheckId, string> = {
  format: "The message is complete",
  type: "It says this is a login",
  challenge: "It answers today's challenge, not an old one",
  origin: "It came from the page address we expect",
  crossOrigin: "It was not made inside another site's frame",
  rpIdHash: "It was signed for our site's name",
  up: "Someone touched the device",
  uv: "A fingerprint, face or PIN was checked",
  backup: "The backup markings make sense",
  signature: "The signature matches Alice's stored public key",
  counter: "The use counter went up",
}
const FIELD: Record<string, string> = { origin: "origin", edit: "origin", rpid: "rpIdHash", challenge: "challenge", up: "flags", uv: "flags", key: "signature", counter: "counter" }
const SIMPLE: Record<string, [string, string]> = {
  none: ["Nothing changed", "The real login: Alice's device signs today's challenge for shop.example."],
  origin: ["She is on the lookalike, sh0p.example", "The page that asked is the lookalike, so the browser writes the lookalike's address into what is signed. A real device would not even sign here. This shows the server's own check."],
  edit: ["The address is rewritten after signing", "The lookalike takes the signed message and swaps its address back to shop.example. The address now looks right."],
  rpid: ["It was signed for another site's name", "The device signed for a different site name than ours."],
  challenge: ["An old challenge is replayed", "A recording of an earlier login, signed over last time's challenge."],
  up: ["Nobody touched the device", "The device says nobody was there for this signature."],
  uv: ["Touched, but no fingerprint or PIN", "The device was touched but did not check a fingerprint, face or PIN. This site requires one."],
  key: ["Signed with another key", "The signature was made with a key that is not the one stored for Alice."],
  counter: ["The counter did not go up", "The use counter is the same as last time, as if an old login were sent again."],
}
const WHO: Record<string, string> = {
  none: "Nobody stops it, because nothing is wrong.",
  origin: "The browser wrote sh0p.example into the signed data. The server compares it with its own list. (The browser would also refuse to let sh0p.example ask for shop.example, and the device has no key for sh0p.example, so in real life the device would never sign this.)",
  edit: "The origin text now looks right, but the signature covered the old text. Changing it breaks the signature. This is why the browser's word is written into the signed bytes.",
  rpid: "The device only finds keys for the site name it is given, and the browser only passes a name that fits the page. The server compares it again.",
  challenge: "Only the server knows which challenges are current. It stores each one for one login, and the old one is gone.",
  up: "The device sets this bit itself. The server only reads it.",
  uv: "The device sets this bit after a fingerprint, face or PIN check. The server decides whether it requires it.",
  key: "Only the real private key makes a signature that fits the stored public key.",
  counter: "The server keeps the last counter. A copy of an old assertion, or of the key, shows up as a number that did not go up.",
}

export function LoginLab({ simple = false }: { simple?: boolean }) {
  const uid = useId()
  const [id, setId] = useState("none")
  const sc = SCENARIOS.find((s) => s.id === id)!
  const { a, checks } = useMemo(() => play(id), [id])
  const cd = useMemo(() => JSON.parse(a.clientDataJSON) as { origin: string; challenge: string }, [a])
  const fail = checks.find((c) => !c.ok)
  const flags = a.authData[32]
  const rows: [string, string, string, boolean][] = [
    [simple ? "page address" : "origin", "origin", cd.origin, false],
    ["challenge", "challenge", cd.challenge === b64url(CHALLENGE) ? "today's, " + cd.challenge.slice(0, 10) + "…" : "last time's, " + cd.challenge.slice(0, 10) + "…", false],
    ...(simple
      ? ([
          ["signed for site", "rpIdHash", a.authData.slice(0, 32).every((b, i) => b === rpIdHash(RP_ID)[i]) ? RP_ID : "another site", false],
          ["touched, and verified", "flags", `${flags & 1 ? "touched" : "not touched"}, ${flags & 4 ? "verified" : "not verified"}`, false],
          ["use counter", "counter", `${readCounter(a.authData)} (last time ${STORED_COUNTER})`, false],
          ["signature", "signature", `a ${a.signature.length}-byte number, new for every login`, false],
        ] as [string, string, string, boolean][])
      : ([
          ["rpIdHash", "rpIdHash", toHex(a.authData.slice(0, 8)) + "…", true],
          ["flags", "flags", `0x${flags.toString(16).padStart(2, "0")} (UP ${flags & 1}, UV ${(flags >> 2) & 1}, BE ${(flags >> 3) & 1}, BS ${(flags >> 4) & 1})`, true],
          ["counter", "counter", `${readCounter(a.authData)} (stored ${STORED_COUNTER})`, false],
          ["signature", "signature", toHex(a.signature).slice(0, 16) + "…", true],
        ] as [string, string, string, boolean][])),
  ]
  return (
    <section className="pk-fig u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Play a login and change one thing</p>
      <div className="u-field">
        <label htmlFor={`${uid}-s`}>Change one thing in the login</label>
        <select id={`${uid}-s`} className="pk-select" value={id} onChange={(e) => setId(e.target.value)}>
          {SCENARIOS.map((s) => <option key={s.id} value={s.id}>{simple ? SIMPLE[s.id][0] : s.label}</option>)}
        </select>
        <p className="pk-note">{simple ? SIMPLE[id][1] : sc.what}</p>
      </div>
      <div className="pk-grid is-2">
        <div className="pk-card">
          <h3>{simple ? "What Alice's device sends" : "What the device sends"}</h3>
          <dl className="pk-kv">
            {rows.map(([k, f, v, mono]) => (
              <div key={k} className={FIELD[id] === f ? "is-changed" : undefined}><dt>{k}</dt><dd className={mono ? "mono" : undefined}>{v}</dd></div>
            ))}
          </dl>
          {!simple && <p className="pk-note">Signed bytes: the {a.authData.length} bytes of authenticator data (hash, flags, counter), then the SHA-256 hash of the client data (origin, challenge, type).</p>}
        </div>
        <div className="pk-card">
          <h3>What the server checks</h3>
          <ul className="pk-checks">
            {checks.filter((c) => !simple || (c.id !== "crossOrigin" && c.id !== "backup")).map((c) => (
              <li key={c.id} className={c.ok ? undefined : "is-fail"}>
                {c.ok ? <CheckCircle size={18} weight="fill" aria-hidden /> : <XCircle size={18} weight="fill" aria-hidden />}
                <span><span className="sr-only">{c.ok ? "Passes: " : "Fails: "}</span>{simple ? PLAIN[c.id] : LABEL[c.id]}{!simple && <><br /><span>{c.detail}</span></>}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <p className="pk-verdict" role="status" aria-live="polite">
        {fail ? <XCircle size={20} weight="fill" aria-hidden /> : <CheckCircle size={20} weight="fill" aria-hidden />}
        <span>{fail ? (simple ? `Refused. This check failed: ${PLAIN[fail.id]}.` : `Rejected by the ${fail.id} check: ${REASON[fail.id]}.`) : "Accepted: every check passes."} {WHO[id]}</span>
      </p>
      <div className="pk-card">
        <h3>A password login in the same situation</h3>
        <p className="pk-note">{sc.password}</p>
      </div>
      {!simple && <p className="pk-note">Signing here is real ECDSA on the P-256 curve (the signing method WebAuthn uses most), made in your browser from the RFC 6979 test key.</p>}
    </section>
  )
}
