"use client"
// Try to break it: pick an attack, see what it does to a password login and to a passkey login, and what helps.
// The leaked-database row also runs the attacker's best try through the real server check.
import { useId, useState } from "react"
import { CheckCircle, MinusCircle, XCircle } from "@phosphor-icons/react"
import { RECORD, SCENARIOS, play, toHex, verdict } from "@/lib/passkeys"
import "./passkeys.css"

type Result = "stopped" | "partly" | "open"
type Attack = { id: string; label: string; password: string; passkey: string; result: Result; help: string }
const ATTACKS: Attack[] = [
  { id: "phish", label: "A lookalike site collects the login", password: "Alice types it in. The lookalike has the password and can use it at the real site. A code typed into the fake page can be passed on too.", passkey: "The device has no key for the lookalike's name, and the browser will not let it ask for the real site's name. Nothing is typed and nothing can be passed on.", result: "stopped", help: "This is what passkeys are built for." },
  { id: "db", label: "The website's database is copied", password: "The attacker has the password hashes. Weak passwords fall to offline guessing, and reused ones open other sites.", passkey: "The attacker has public keys, credential IDs, counters and user handles. None of it can sign a login (see the result below).", result: "stopped", help: "Store as little as you need, and keep the user handle free of personal data." },
  { id: "replay", label: "A whole login is recorded and sent again", password: "If the password was captured, the recording works every time.", passkey: "The recording is one signature over one challenge. The challenge is used up, so a second try is refused.", result: "stopped", help: "Make challenges random, single use, tied to the session and short-lived." },
  { id: "cookie", label: "The session cookie is stolen after login", password: "The cookie is the login now, whichever way Alice logged in.", passkey: "Not stopped. A passkey protects the moment of login, not the session that follows.", result: "open", help: "Short sessions, cookies bound to the device where the platform offers it, and asking for the passkey again before big actions." },
  { id: "malware", label: "Malware runs on Alice's device", password: "A keylogger reads the password as it is typed.", passkey: "The private key is not readable by ordinary programs, and on many devices it sits in protected hardware. But malware that controls the browser can ask for a login while Alice is there to approve, and can take the session afterwards.", result: "partly", help: "Keep the device updated, and ask for the passkey again for sensitive actions." },
  { id: "sync", label: "An attacker takes over the account that syncs passkeys", password: "A password manager account has the same weakness for the passwords it holds.", passkey: "A synced passkey's key can be restored on another device through that account. Whoever controls it may sign in as Alice everywhere. A device-bound key on a security key is not in the sync.", result: "open", help: "Protect the sync account with its own passkey or security key, and use a security key for the most important accounts." },
  { id: "recovery", label: "The attacker uses \"I lost my login\" recovery", password: "The same recovery path works for a password.", passkey: "If recovery needs only an SMS code or an email link, then the passkey is no stronger than that code or link. The weakest way in decides.", result: "open", help: "Make recovery as strong as login: a second passkey, recovery codes kept safe, or a slow, checked process." },
  { id: "lost", label: "Alice loses her phone", password: "No effect on a password she remembers.", passkey: "A synced passkey is also on her other devices and in her sync account, so she logs in there. A device-bound passkey on her only device is gone until recovery.", result: "partly", help: "Register more than one passkey: a phone and a laptop, or a phone and a security key." },
  { id: "pin", label: "Someone steals the phone and knows its screen-lock PIN", password: "Not directly affected.", passkey: "On many phones the screen-lock PIN is the user verification. With the phone and the PIN, the thief can approve a login. A fingerprint or face check is harder to copy than a PIN someone watched.", result: "open", help: "Keep the PIN private, and use a biometric where you can." },
]
const BADGE: Record<Result, { text: string; Icon: typeof CheckCircle }> = { stopped: { text: "Stopped", Icon: CheckCircle }, partly: { text: "Partly stopped", Icon: MinusCircle }, open: { text: "Not stopped", Icon: XCircle } }

export function AttackLab() {
  const uid = useId()
  const [id, setId] = useState("phish")
  const at = ATTACKS.find((a) => a.id === id)!
  const B = BADGE[at.result]
  const tryKey = play("key")
  return (
    <section className="pk-fig u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Attack a password login and a passkey login</p>
      <div className="u-field">
        <label htmlFor={`${uid}-s`}>The attack</label>
        <select id={`${uid}-s`} className="pk-select" value={id} onChange={(e) => setId(e.target.value)}>
          {ATTACKS.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
        </select>
      </div>
      <div className="pk-grid is-2">
        <div className="pk-card"><h3>Password login</h3><p className="pk-note">{at.password}</p></div>
        <div className="pk-card"><h3>Passkey login</h3><p className="pk-note">{at.passkey}</p></div>
      </div>
      <p className="pk-verdict" role="status" aria-live="polite"><B.Icon size={20} weight="fill" aria-hidden /> <span>{B.text} for the passkey. What helps: {at.help}</span></p>
      {id === "db" && (
        <div className="pk-card">
          <h3>What a copy of one passkey record contains</h3>
          <dl className="pk-kv">
            <div><dt>credential ID</dt><dd className="mono">{toHex(RECORD.credentialId)}</dd></div>
            <div><dt>public key (65 bytes, first 24 shown)</dt><dd className="mono pk-pub">{toHex(RECORD.publicKey).slice(0, 48)}…</dd></div>
            <div><dt>counter</dt><dd className="mono">{RECORD.counter}</dd></div>
            <div><dt>user handle</dt><dd className="mono">{toHex(RECORD.userHandle)}</dd></div>
          </dl>
          <p className="pk-note">The attacker&apos;s best try with this: sign the challenge with a key of their own. The real server check says: <b>{verdict(tryKey.checks)}</b> ({SCENARIOS.find((s) => s.id === "key")!.label.toLowerCase()}).</p>
        </div>
      )}
    </section>
  )
}
