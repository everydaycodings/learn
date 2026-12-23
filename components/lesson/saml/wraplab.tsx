"use client"
// Level 2 lab: the same two forged documents, read three ways. The question is always which assertion the app reads.
import { useMemo, useState } from "react"
import { ATTACKS, MALLORY_ID, attackVerdict, type Ctx } from "@/lib/saml"
import { Checklist, DocView } from "./parts"
import "./saml.css"

const READERS: { id: string; label: string; opt: Partial<Ctx> }[] = [
  { id: "first", label: "Checks the signature of the ID it finds, then reads the first assertion in the document", opt: { skip: ["ids", "shape"], lenient: true, read: "first" } },
  { id: "covered", label: "Reads only the assertion the signature covers, with no shape check", opt: { skip: ["shape"], read: "covered" } },
  { id: "safe", label: "Reads only the covered assertion, and refuses documents with two assertions or repeated IDs", opt: {} },
]
const DOCS = ["wrap", "dup"].map((id) => ATTACKS.find((a) => a.id === id)!)

export function WrapLab() {
  const [doc, setDoc] = useState("wrap")
  const [reader, setReader] = useState("first")
  const a = DOCS.find((d) => d.id === doc)!
  const r = READERS.find((x) => x.id === reader)!
  const v = useMemo(() => attackVerdict(a, r.opt), [a, r])
  return (
    <div className="sm-lab u-panel" role="group" aria-label="Which assertion does the app read?">
      <div className="sm-cols">
        <div className="sm-form">
          <fieldset className="sm-radios">
            <legend>The forged document</legend>
            <button type="button" className="u-btn-quiet" aria-pressed={doc === "wrap"} onClick={() => setDoc("wrap")}>Made-up assertion first, genuine one hidden</button>
            <button type="button" className="u-btn-quiet" aria-pressed={doc === "dup"} onClick={() => setDoc("dup")}>The same, with the made-up one copying the genuine ID</button>
          </fieldset>
          <fieldset className="sm-radios">
            <legend>How the app reads it</legend>
            {READERS.map((x) => <button key={x.id} type="button" className="u-btn-quiet" aria-pressed={reader === x.id} onClick={() => setReader(x.id)}>{x.label}</button>)}
          </fieldset>
        </div>
        <div className="sm-fig">
          <DocView text={a.doc()} label="The forged response" tags={{ _evil01: "made up, unsigned", [MALLORY_ID]: "genuine, signed for Mallory" }} />
          <Checklist verdict={v} label="Checks on the forged response" />
          <p className="u-verdict" role="status">
            {v.accepted ? `The app signs in ${v.nameId} with role ${v.role}.${v.nameId === "alice@example.com" ? " That is alice, and Mallory never knew her password." : " That is Mallory himself, and nothing he was not allowed."}` : `Refused. ${v.reason}.`}
          </p>
        </div>
      </div>
    </div>
  )
}
