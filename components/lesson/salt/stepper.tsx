"use client"
// The from-scratch listing on the generic step player: a password field, then hash, record, verify and attack with live values.
import { useMemo, useState } from "react"
import { ArrowCounterClockwise } from "@phosphor-icons/react"
import { DICTIONARY, GUESSES, USERS, fromHex, fromText, record, saltedHash, toHex, verify } from "@/lib/salt"
import type { CodeListing } from "@/lib/lesson-types"
import { StepPlayer, type PlayerStep } from "../step-player"
import "./salt.css"

const ALICE = USERS[0]
const SALT = fromHex(ALICE.salt)
const fmt = (n: number) => n.toLocaleString("en-US")

export function SaltStepper({ listings }: { listings: CodeListing[] }) {
  const [pw, setPw] = useState("hunter2")
  const [typed, setTyped] = useState("hunter3")

  const steps: PlayerStep[] = useMemo(() => {
    const rec = record(SALT, pw)
    const [, name, salt, hash] = rec.split("$")
    return [
      {
        title: "Hash the salt and the password together",
        region: "hash",
        figure: (
          <div className="sa-stp">
            <p className="sa-stp-line"><span className="sa-stp-label">salt</span><span className="mono sa-salt">{toHex(SALT)}</span></p>
            <p className="sa-stp-line"><span className="sa-stp-label">password</span><span className="mono">{toHex(fromText(pw))}</span><span className="u-cap">({pw})</span></p>
            <p className="sa-stp-line"><span className="sa-stp-label">SHA-256</span><span className="mono sa-hash">{hash}</span></p>
          </div>
        ),
        text: <p>The 16 salt bytes go in front, the password bytes follow, and SHA-256 hashes the lot. The salt is blue because it is public data.</p>,
      },
      {
        title: "Write a record that carries its salt",
        region: "record",
        figure: <p className="sa-rec mono">$<span>{name}</span>$<span className="sa-salt">{salt}</span>$<span className="sa-hash">{hash}</span></p>,
        text: <p>The record names the scheme, then the salt, then the hash, separated by dollar signs. Anyone who reads the record can check a password, and nobody gains a shortcut, because the salt was never a secret.</p>,
      },
      {
        title: "Verify a typed password",
        region: "verify",
        figure: (
          <div className="sa-stp">
            <p className="sa-stp-line"><span className="sa-stp-label">typed</span><span className="mono">{typed}</span></p>
            <p className="sa-stp-line"><span className="sa-stp-label">recomputed</span><span className="mono sa-hash">{saltedHash(fromHex(salt), typed)}</span></p>
            <p className="sa-stp-line"><span className="sa-stp-label">stored</span><span className="mono sa-hash">{hash}</span></p>
            <p className="u-verdict" role="status">{verify(rec, typed) ? "Equal: the password is accepted." : "Different: the password is refused."}</p>
          </div>
        ),
        text: <p>Split the record, hash the typed password with the salt found in the record, and compare. The typed password is the second box above the stepper.</p>,
      },
      {
        title: "The attack, with and without the salt",
        region: "attack",
        figure: (
          <div className="u-stats" role="group" aria-label="The attack in numbers">
            <p><b className="num">{fmt(GUESSES.length)}</b><span>hashes to build the table, once</span></p>
            <p><b className="num">4 of 4</b><span>cracked from that table without salt</span></p>
            <p><b className="num">{fmt(GUESSES.length * USERS.length)}</b><span>hashes once each user has a salt, and the table cracks 0</span></p>
          </div>
        ),
        text: <p>Without salt, one table of {DICTIONARY.length} common passwords and every four-digit PIN is built once and answers every user. With salt the table is useless, and the attacker pays the whole guess list again for each user.</p>,
      },
    ]
  }, [pw, typed])

  const header = (
    <>
      <div className="u-field">
        <label htmlFor="sa-pw">Password to store</label>
        <input id="sa-pw" className="mono" value={pw} onChange={(e) => setPw(e.target.value)} spellCheck={false} autoComplete="off" />
      </div>
      <div className="u-field">
        <label htmlFor="sa-typed">Password typed at login</label>
        <input id="sa-typed" className="mono" value={typed} onChange={(e) => setTyped(e.target.value)} spellCheck={false} autoComplete="off" />
      </div>
      <div className="sp-wide">
        <button type="button" className="u-link" onClick={() => { setPw("hunter2"); setTyped("hunter3") }} disabled={pw === "hunter2" && typed === "hunter3"}>
          <ArrowCounterClockwise size={14} aria-hidden /> Reset to the lesson example
        </button>
      </div>
    </>
  )

  return <StepPlayer label="Salted hashing step by step" listings={listings} steps={steps} header={header} checkedLabel="Run here: salted hashes, records, verify and the attack" />
}
