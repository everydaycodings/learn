"use client"
// The key wrapping listing on the generic step player: pick a customer and watch the bytes each step produces.
import { useId, useMemo, useState } from "react"
import { CUSTOMERS, DEK, KEK_V1, KEK_V2, RING_V1, WRAPPED_LEN, addKey, asText, canRetire, chooseKey, contextOf, demoStore, keyIdOf, nonceFor, open, parseRecord, rewrap, setPrimary, toHex, wrapAad, wrapKey, type Customer } from "@/lib/keymgmt"
import { gcm } from "@/lib/modes"
import type { CodeListing } from "@/lib/lesson-types"
import { StepPlayer, type PlayerStep } from "../step-player"
import { KmRun } from "./run"
import "./km.css"

const NAME: Record<Customer, string> = { ana: "Ana", ben: "Ben", cy: "Cy" }
const BOTH = setPrimary(addKey(RING_V1, 2, KEK_V2), 2)
const STORE = demoStore()

export function KeymgmtStepper({ listings }: { listings: CodeListing[] }) {
  const uid = useId()
  const [who, setWho] = useState<Customer>("ana")
  const i = CUSTOMERS.indexOf(who)

  const steps: PlayerStep[] = useMemo(() => {
    const ctx = contextOf(who), rec = STORE[who], p = parseRecord(rec)!
    const dek = DEK[who], wn = nonceFor("wrap", i + 1), aad = wrapAad(1, ctx)
    const wrapped = wrapKey(KEK_V1, dek, wn, aad)
    const next = rewrap(BOTH, rec, ctx, nonceFor("wrap", 11 + i)) as number[]
    const q = parseRecord(next)!
    const fig = (rows: [string, React.ReactNode][]) => (
      <div className="km-fig">
        {rows.map(([name, node]) => <div key={name} className="km-row"><span>{name}</span>{node}</div>)}
      </div>
    )
    const lockedKey = gcm(dek, KEK_V1, wn, aad)
    const bar = (parts: [string, number, string][]) => (
      <ul className="km-bar" aria-label="Parts of the record">
        {parts.map(([name, n, tone]) => <li key={name} className={`km-t-${tone}`} style={{ ["--n" as string]: n }}><b aria-hidden /><span>{name}, {n}</span></li>)}
      </ul>
    )
    const usedNow = CUSTOMERS.map((c, k) => (k === i ? keyIdOf(next) : keyIdOf(STORE[c])))
    return [
      { title: "AES-GCM, supplied by the library", region: "aead", figure: fig([["Key: main key version 1", <KmRun key="k" bytes={KEK_V1} tone="key" label="Main key" limit={16} />], ["Nonce (public, used once)", <KmRun key="n" bytes={wn} tone="data" label="Nonce" limit={16} />], ["Associated data: key id 1, then the context", <KmRun key="a" bytes={aad} tone="data" label="Associated data" limit={16} />], [`Data to lock: ${NAME[who]}'s data key`, <KmRun key="d" bytes={dek} tone="key" label="Data key" limit={16} />], ["Locked bytes, then the 16-byte tag", <KmRun key="o" bytes={[...lockedKey.ct, ...lockedKey.tag]} tone="lock" label="Locked data key and tag" limit={16} />]]), text: <p>The library does the locking and the tag check, and everything else in this listing is ours. A wrong key, nonce or associated data, or one changed byte, makes the open call return nothing.</p> },
      { title: "Wrap: the nonce goes in front", region: "wrap", figure: fig([["Associated data = key id + context", <KmRun key="a" bytes={aad} tone="data" label="Associated data" limit={16} />], ["Wrapped key, 44 bytes = nonce, locked key, tag", <KmRun key="w" bytes={wrapped} tone="lock" label="Wrapped key" limit={16} />]]), text: <p>The wrapped key is {WRAPPED_LEN} bytes: the 12-byte nonce, the 16 bytes of locked key and the 16-byte tag. The file is bound to its context only, and the key id stays out of it, so rewrapping can change the id without touching the file.</p> },
      { title: "The ring: who is primary, what can be retired", region: "ring", figure: fig([["Ring: versions 1 and 2, primary 2", <span key="r" className="km-text">write uses version {chooseKey(BOTH, "write")}</span>], ["A record that names version 1", <span key="r1" className="km-text">read uses version {chooseKey(BOTH, "read", 1)}</span>], ["A record that names version 3", <span key="r3" className="km-text">read uses {chooseKey(BOTH, "read", 3)}: there is none</span>], ["Retire version 1, records name [1, 2, 2]", <span key="c1" className="km-text">{canRetire(BOTH, 1, [1, 2, 2]) ? "yes" : "no"}</span>], ["Retire version 1, records name [2, 2, 2]", <span key="c2" className="km-text">{canRetire(BOTH, 1, [2, 2, 2]) ? "yes" : "no"}</span>], ["Retire version 2, the primary", <span key="c3" className="km-text">{canRetire(BOTH, 2, [1, 1, 1]) ? "yes" : "no"}</span>]]), text: <p>Writing always uses the primary. Reading uses the version the record names. A version may be retired only if the ring holds it, it is not the primary, and no record names it.</p> },
      { title: "The record: key id, wrapped key, nonce, locked file, tag", region: "record", figure: <div className="km-fig"><div className="km-row"><span>{`${NAME[who]}'s record, ${rec.length} bytes`}</span>{bar([["key id", 1, "data"], ["wrapped key", WRAPPED_LEN, "lock"], ["file nonce", 12, "data"], ["locked file", p.ct.length, "lock"], ["tag", 16, "lock"]])}</div><div className="km-row"><span>Opens as</span><span className="km-text">{(() => { const o = open(RING_V1, rec, contextOf(who)); return o.ok ? `"${asText(o.plaintext)}"` : o.why })()}</span></div></div>, text: <p>The key id is the first byte, so a reader knows which main key to fetch before it unwraps anything. Opening checks the wrapped key first, then the file.</p> },
      { title: "Rewrap: only the small key changes", region: "rewrap", figure: fig([["Before: wrapped under version 1", <KmRun key="o" bytes={p.wrapped} tone="lock" label="Old wrapped key" limit={12} />], ["After: wrapped under version 2, new nonce", <KmRun key="n" bytes={q.wrapped} tone="lock" label="New wrapped key" limit={12} />], ["Locked file, before and after", <span key="f" className="km-text">{toHex(p.ct) === toHex(q.ct) && toHex(p.tag) === toHex(q.tag) ? "the same bytes" : "changed"}</span>]]), text: <p>The data key is unwrapped with version 1 and wrapped again under version 2 with a new nonce. The record now starts with a 2. The locked file, its nonce and its tag are copied as they were.</p> },
      { title: "Is it safe to retire version 1?", region: "demo", figure: fig([["Records after rewrapping " + NAME[who] + " only", <span key="u" className="km-text">name versions [{usedNow.join(", ")}]</span>], ["Retire version 1?", <span key="c" className="km-text">{canRetire(BOTH, 1, usedNow) ? "yes" : `no, ${usedNow.filter((u) => u === 1).length} records still name it`}</span>], ["After all three are rewrapped", <span key="a" className="km-text">{canRetire(BOTH, 1, [2, 2, 2]) ? "yes, no record names it" : "no"}</span>]]), text: <p>The program prints the answers for our three files. After one rewrap the check says no, because two records still name version 1. After all three it says yes.</p> },
    ]
  }, [who, i])

  const header = (
    <div className="u-field">
      <label htmlFor={`${uid}-who`}>Customer</label>
      <select id={`${uid}-who`} value={who} onChange={(e) => setWho(e.target.value as Customer)}>
        {CUSTOMERS.map((c) => <option key={c} value={c}>{NAME[c]}</option>)}
      </select>
    </div>
  )
  return <StepPlayer label="Build the key ring step by step" listings={listings} steps={steps} header={header} checkedLabel="Run here: every record matches the lesson's own code, a moved record is rejected, version 1 is retired only when no record names it" />
}
