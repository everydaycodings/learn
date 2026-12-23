"use client"
// Level 4 lab: a key committed to a public repository. A scanner that knows the prefix and checksum, one that does not, and a database leak. Verdicts come from lib/apikey.ts.
import { useId, useState } from "react"
import { KeyStore, SCOPE, ALICE, hex, scan, scanBare, forgeFromRow } from "@/lib/apikey"
import { DEMO, DEMO_ID, demoKey } from "./parts"
import "./ak.css"

const KEY = demoKey()
const BARE = hex(DEMO.secret)
const TYPO = KEY.slice(0, -1) + (KEY.endsWith("0") ? "1" : "0")
const COMMIT = "9fceb02d0ae598e95dc970b74767f19372d61af8"
type Pick = "prefixed" | "bare" | "typo"
const LABEL: Record<Pick, string> = {
  prefixed: "Her key as made: exa_live_ ... with its checksum",
  bare: "A key with no prefix: only the 40 hex characters of the secret",
  typo: "A copy from a tutorial, one character off, so the checksum fails",
}

export function LeakLab() {
  const uid = useId()
  const [pick, setPick] = useState<Pick>("prefixed")
  const [revoked, setRevoked] = useState(false)
  const [plain, setPlain] = useState(false)
  const value = pick === "prefixed" ? KEY : pick === "bare" ? BARE : TYPO
  const file = `API_URL = "https://api.example.com"\nAPI_KEY = "${value}"\n# built from commit ${COMMIT}\n`
  const lines = file.split("\n").slice(0, 3)
  const hits = scan(file)
  const bare = scanBare(file)
  const store = new KeyStore()
  store.issue(ALICE, "live", DEMO.id, DEMO.secret, [SCOPE], 0)
  if (revoked) store.revoke(DEMO_ID)
  const row = store.rows.get(DEMO_ID)!
  const found = pick === "prefixed" && hits.some((h) => h.valid)
  const used = pick === "prefixed" ? store.verify(KEY, 9, SCOPE) : null
  // the database leak
  const forged = forgeFromRow(row)
  const fromHash = store.verify(forged, 9, SCOPE)
  return (
    <section className="ak-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>A key committed to a public repository</p>
      <fieldset className="ak-opts">
        <legend>Alice pushes config.py to a public repository. What is on line 2?</legend>
        {(Object.keys(LABEL) as Pick[]).map((k) => (
          <label key={k} className="u-toggle"><input type="radio" name={`${uid}-p`} checked={pick === k} onChange={() => { setPick(k); setRevoked(false) }} /> {LABEL[k]}</label>
        ))}
      </fieldset>
      <pre className="ak-file mono" aria-label="The file as pushed">
        {lines.map((l, i) => <span key={i} className={hits.some((h) => h.line === i + 1) || bare.some((h) => h.line === i + 1) ? "is-hit" : ""}>{i + 1}  {l}</span>)}
      </pre>
      <p className="ak-note">Lines in bold were matched by one of the two scanners below. Line 3 is an ordinary git commit id: 40 hex characters.</p>
      <div className="ak-two">
        <div className="ak-box">
          <b>Scanner that knows exa_ and the checksum</b>
          <span role="status">{hits.length === 0 ? "Found nothing." : hits.map((h) => `Line ${h.line}: looks like an example.com key, checksum ${h.valid ? "fits, so it is reported" : "fails, so it is skipped as a typo or a fake"}.`).join(" ")}</span>
        </div>
        <div className="ak-box">
          <b>Scanner for any 40 hex characters</b>
          <span role="status">{bare.length === 0 ? "Found nothing." : `Matched ${bare.length} ${bare.length === 1 ? "line" : "lines"}: ${bare.map((h) => h.line).join(" and ")}. ${bare.length > 1 ? "It cannot tell the key from the commit id." : "That is the commit id, not a key."}`}</span>
        </div>
      </div>
      {found && (
        <div className="ak-btns">
          <button type="button" className="u-btn" onClick={() => setRevoked(!revoked)}>{revoked ? "Put the key back (undo the revoke)" : "example.com revokes the key"}</button>
        </div>
      )}
      <p className="u-verdict" role="status">
        {pick === "prefixed" && (revoked
          ? `The key is revoked first. A request with the leaked key now gets: ${used?.why}. The text is still in the repository's history, but it opens nothing.`
          : "The scanner reported the key, so a provider can be told and can revoke it. Until it does, anyone who reads the repository can use the key.")}
        {pick === "bare" && "No scanner could be sure which line was the key, so nobody was told, and the key still works for whoever finds it."}
        {pick === "typo" && "The prefix matched and the checksum failed, so the scanner skipped it. Nothing real leaked, and nobody got a false alarm."}
      </p>
      <h4 className="u-cap">Separately: the database is stolen</h4>
      <label className="u-toggle"><input type="checkbox" checked={plain} onChange={(e) => setPlain(e.target.checked)} /> The table stores the secret itself, not a hash</label>
      <div className="ak-box">
        <b>{plain ? "What the thief sees in the row" : "What the thief sees in the row (this lesson)"}</b>
        <span className="mono">id {row.id}</span>
        <span className="mono">{plain ? `secret ${hex(DEMO.secret)}` : `hash ${row.hash.slice(0, 24)}…`}</span>
      </div>
      <p className="u-verdict" role="status">
        {plain
          ? `With a plain secret the thief builds the key and ${revoked ? "it is refused only because this one key was revoked, and every other key in the table is open" : "it is accepted"}. Every key in the table is lost at once.`
          : `The thief builds a key from the id and the hash, with a checksum that fits (the checksum is public) and gets: ${fromHash.why}. To use a key they would need a secret whose hash is ${row.hash.slice(0, 8)}…, and no known way finds one.`}
      </p>
    </section>
  )
}
