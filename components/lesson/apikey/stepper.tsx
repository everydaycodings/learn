"use client"
// The listing on the generic step player: make, parse, store and verify, with a key you can edit. Every value comes from lib/apikey.ts.
import { useId, useMemo, useState } from "react"
import type { CodeListing } from "@/lib/lesson-types"
import { StepPlayer, type PlayerStep } from "../step-player"
import { KeyStore, SCOPE, ALICE, parseKey } from "@/lib/apikey"
import { DEMO, DEMO_ID, KeyParts, demoKey, partsOf, short } from "./parts"
import "./ak.css"

const DEFAULT = demoKey()

export function ApikeyStepper({ listings }: { listings: CodeListing[] }) {
  const uid = useId()
  const [typed, setTyped] = useState(DEFAULT)
  const steps: PlayerStep[] = useMemo(() => {
    const store = new KeyStore()
    store.issue(ALICE, "live", DEMO.id, DEMO.secret, [SCOPE], 0)
    const p = parseKey(typed)
    const row = store.rows.get(DEMO_ID)!
    const v = store.verify(typed, 5, SCOPE)
    return [
      {
        title: "Make a key", region: "make",
        figure: <div className="ak-fig"><KeyParts parts={partsOf()} /><p className="ak-joined mono">{DEFAULT}</p></div>,
        text: <p>The id and the secret come from a secure random generator. This listing prints the same text every run by using a counter that looks random, and it also makes one real key to show the length. The checksum is the last thing computed, over everything before it.</p>,
      },
      {
        title: "Read it back", region: "parse",
        figure: (
          <div className="ak-fig">
            <p className="ak-box"><b>The key you typed</b><span className="mono">{typed === "" ? "(empty)" : typed}</span></p>
            <p className="u-verdict" role="status">{p.ok ? `Readable: environment ${p.env}, id ${p.id}, checksum ${p.check} fits.` : `Refused: ${p.why === "empty" ? "nothing was sent" : p.why === "shape" ? "the shape is wrong (length, characters or pieces)" : "the shape is right but the checksum does not fit"}.`}</p>
          </div>
        ),
        text: <p>Parsing only reads the text. It needs no table and no secret, so a wrong key is turned away before any real work. Edit the key above to see each way it can fail.</p>,
      },
      {
        title: "Keep a hash", region: "store",
        figure: (
          <table className="ak-tbl">
            <caption>The row after issuing</caption>
            <tbody>
              <tr><th scope="row">id</th><td className="mono">{row.id}</td></tr>
              <tr><th scope="row">hash</th><td className="mono">{short(row.hash, 24)}</td></tr>
              <tr><th scope="row">scopes</th><td>{row.scopes.join(", ")}</td></tr>
              <tr><th scope="row">revoked</th><td>no</td></tr>
            </tbody>
          </table>
        ),
        text: <p>The secret is hashed with SHA-256 and the hash is stored. The caller gets the full key once and the server forgets it.</p>,
      },
      {
        title: "Check a request", region: "verify",
        figure: <p className="u-verdict" role="status">{v.ok ? `Accepted for ${v.label}.` : `Refused: ${v.why}.`} The table was asked {store.lookups} {store.lookups === 1 ? "time" : "times"}.</p>,
        text: <p>Look the row up by id, hash the secret that arrived, and compare the two hashes without stopping at the first difference. Then the checks on the row: revoked, then scope. The key typed above is checked for the scope <code>{SCOPE}</code>.</p>,
      },
    ]
  }, [typed])
  return (
    <StepPlayer
      label="The API key listing, step by step"
      listings={listings}
      steps={steps}
      checkedLabel="Output compared across all five languages, and the checksum code against the CRC-32 value for 123456789"
      header={
        <div className="ak-ctl">
          <div className="u-field">
            <label htmlFor={`${uid}-k`}>The key to check (try changing a character)</label>
            <input id={`${uid}-k`} className="mono" value={typed} spellCheck={false} autoComplete="off" onChange={(e) => setTyped(e.target.value)} />
          </div>
          <button type="button" className="u-btn-quiet" onClick={() => setTyped(DEFAULT)}>Reset to Alice&apos;s key</button>
        </div>
      }
    />
  )
}
