"use client"
// Break-it lab: six habits that make two keys equal (or give a secret away), each with the fix beside it.
import { useId, useMemo, useState } from "react"
import { LABELS, SALT, SALT_TEXT, SECRET, SECRET_HEX, expand, extract, fromText, hkdf, joinLen, joinPlain, toHex, type Bytes } from "@/lib/kdf"
import { KdRun } from "./run"
import "./kd.css"

type Mode = "label" | "length" | "slice" | "join" | "extract" | "zeros" | "secret"
const MODES: [Mode, string][] = [
  ["label", "Same label for two keys"],
  ["length", "Same label, two lengths"],
  ["slice", "Overlapping slices"],
  ["join", "Joined without lengths"],
  ["extract", "Skipping Extract"],
  ["zeros", "Salt ending in zero bytes"],
  ["secret", "Secret in the label"],
]
const PRK = extract(SALT, SECRET)
const Key = ({ name, bytes, limit = 8 }: { name: string; bytes: Bytes; limit?: number }) => (
  <div className="kd-row"><span>{name}</span><KdRun bytes={bytes} tone="key" label={name} limit={limit} /></div>
)
const eq = (a: Bytes, b: Bytes) => toHex(a) === toHex(b)

export function BreakLab() {
  const uid = useId()
  const [mode, setMode] = useState<Mode>("label")
  const [fixed, setFixed] = useState(false) // show the repaired version
  const [labelA, setLabelA] = useState("example v1 key")
  const [labelB, setLabelB] = useState("example v1 key")
  const [lenB, setLenB] = useState(16)
  const [start2, setStart2] = useState(16)
  const [saltA, setSaltA] = useState(SALT_TEXT)
  const [saltB, setSaltB] = useState("salt-other")
  const [zero, setZero] = useState(true)
  const [leak, setLeak] = useState(true)

  const body = useMemo(() => {
    switch (mode) {
      case "label": {
        const a = hkdf(SECRET, SALT, fromText(labelA), 32)
        const b = hkdf(SECRET, SALT, fromText(fixed ? labelB + " (receive)" : labelB), 32)
        return {
          panel: (<>
            <div className="kd-ctl is-two">
              <div className="u-field"><label htmlFor={`${uid}-la`}>Label for the sending key</label><input id={`${uid}-la`} className="mono" value={labelA} maxLength={40} onChange={(e) => setLabelA(e.target.value)} spellCheck={false} autoComplete="off" /></div>
              <div className="u-field"><label htmlFor={`${uid}-lb`}>Label for the receiving key</label><input id={`${uid}-lb`} className="mono" value={labelB} maxLength={40} onChange={(e) => setLabelB(e.target.value)} spellCheck={false} autoComplete="off" /></div>
            </div>
            <Key name="Sending key" bytes={a} /><Key name={fixed ? "Receiving key (the repair adds a direction to its label)" : "Receiving key"} bytes={b} />
          </>),
          equal: eq(a, b),
          yes: "Both jobs have the same key. A message sealed for sending also passes as received, and a nonce counter that starts at 0 in both directions repeats under one key.",
          no: "Different labels, different keys.",
        }
      }
      case "length": {
        const a = expand(PRK, fromText(LABELS.c2s), 32)
        const b = expand(PRK, fromText(fixed ? LABELS.s2c : LABELS.c2s), lenB)
        const shared = fixed ? 0 : Math.min(32, lenB)
        return {
          panel: (<>
            <div className="u-field"><label htmlFor={`${uid}-len`}>Length of the second key: {lenB} bytes</label><input id={`${uid}-len`} className="u-range" type="range" min={4} max={32} value={lenB} onChange={(e) => setLenB(+e.target.value)} aria-valuetext={`${lenB} bytes`} /></div>
            <Key name="First key, 32 bytes" bytes={a} limit={16} /><Key name={`Second key, ${lenB} bytes${fixed ? ", with its own label" : ", same label"}`} bytes={b} limit={16} />
          </>),
          equal: shared > 0 && eq(a.slice(0, shared), b.slice(0, shared)),
          yes: `The second key is the first ${shared} bytes of the first key. Anyone who learns one key knows part or all of the other.`,
          no: "The two keys share nothing: each label gives its own stream of bytes.",
        }
      }
      case "slice": {
        const okm = expand(PRK, fromText("example v1 both keys"), 64)
        const s2 = fixed ? 32 : start2
        const k1 = okm.slice(0, 32), k2 = okm.slice(s2, s2 + 32)
        const overlap = Math.max(0, 32 - s2)
        return {
          panel: (<>
            <div className="u-field"><label htmlFor={`${uid}-st`}>Second key starts at byte {s2}{fixed ? " (the repair: start where the first one ends)" : ""}</label><input id={`${uid}-st`} className="u-range" type="range" min={0} max={32} value={s2} disabled={fixed} onChange={(e) => setStart2(+e.target.value)} aria-valuetext={`byte ${s2}`} /></div>
            <Key name="First key: bytes 0 to 31 of a 64-byte output" bytes={k1} limit={16} /><Key name={`Second key: bytes ${s2} to ${s2 + 31}`} bytes={k2} limit={16} />
          </>),
          equal: overlap > 0,
          yes: `The two keys share ${overlap} byte${overlap === 1 ? "" : "s"}${overlap === 32 ? ": they are the same key" : ""}. Cut one output into keys that do not overlap, or better, use one label for each key.`,
          no: "The slices do not overlap. Better still is one label for each key, so adding a key later cannot shift the others.",
        }
      }
      case "join": {
        const join = fixed ? joinLen : joinPlain
        const a = hkdf(SECRET, SALT, join("mail", "box7"), 32), b = hkdf(SECRET, SALT, join("mailbox", "7"), 32)
        return {
          panel: (<>
            <p className="u-cap">Pair one: label &quot;mail&quot;, data &quot;box7&quot;. Pair two: label &quot;mailbox&quot;, data &quot;7&quot;. {fixed ? "Each part has its length in front." : "Written one after the other."}</p>
            <Key name="Key for pair one" bytes={a} /><Key name="Key for pair two" bytes={b} />
          </>),
          equal: eq(a, b),
          yes: "Two different purposes, one key. The joined bytes are 6d61696c626f7837 either way.",
          no: "Different keys. The length in front of each part marks where the label stops.",
        }
      }
      case "extract": {
        const sA = fromText(saltA), sB = fromText(saltB)
        const make = (salt: Bytes) => (fixed ? hkdf(SECRET, salt, fromText(LABELS.c2s), 32) : expand(SECRET, fromText(LABELS.c2s), 32))
        const a = make(sA), b = make(sB)
        return {
          panel: (<>
            <div className="kd-ctl is-two">
              <div className="u-field"><label htmlFor={`${uid}-sa`}>Salt of session one</label><input id={`${uid}-sa`} className="mono" value={saltA} maxLength={30} onChange={(e) => setSaltA(e.target.value)} spellCheck={false} autoComplete="off" /></div>
              <div className="u-field"><label htmlFor={`${uid}-sb`}>Salt of session two</label><input id={`${uid}-sb`} className="mono" value={saltB} maxLength={30} onChange={(e) => setSaltB(e.target.value)} spellCheck={false} autoComplete="off" /></div>
            </div>
            <Key name="Key of session one" bytes={a} /><Key name="Key of session two" bytes={b} />
          </>),
          equal: saltA !== saltB && eq(a, b),
          yes: "Different salts, the same key. Without Extract the salt is never used, so two sessions with the same secret get the same keys.",
          no: saltA === saltB ? "The salts are the same, so the keys are the same. Change one of them." : "Different salts, different keys.",
        }
      }
      case "zeros": {
        const sA = fromText(SALT_TEXT)
        const sB = fixed ? [...sA.slice(0, -1), 0] : zero ? [...sA, 0] : [...sA, 1]
        const a = extract(sA, SECRET), b = extract(sB, SECRET)
        return {
          panel: (<>
            <label className="u-toggle"><input type="checkbox" checked={zero} onChange={(e) => setZero(e.target.checked)} disabled={fixed} /> End the second salt with a zero byte (otherwise with a 01)</label>
            <p className="u-cap">First salt: our text. Second salt: the same bytes{fixed ? " with its last byte replaced by 00: with salts of one fixed length a zero byte is just another value" : zero ? " and one 00 at the end" : " and one 01 at the end"}.</p>
            <Key name="PRK from the first salt" bytes={a} /><Key name="PRK from the second salt" bytes={b} />
          </>),
          equal: eq(a, b),
          yes: "Two different salts, the same PRK. HMAC fills a short key up to 64 bytes with zeros, so a salt and the same salt with zeros added cannot be told apart.",
          no: "Different PRKs. A salt that differs in a non-zero byte, or in front, is a different salt.",
        }
      }
      case "secret": {
        const info = leak ? `${LABELS.c2s} ${SECRET_HEX}` : LABELS.c2s
        return {
          panel: (<>
            <label className="u-toggle"><input type="checkbox" checked={leak} onChange={(e) => setLeak(e.target.checked)} /> Add the secret to the label</label>
            <div className="kd-row"><span>The label, as a watcher of the handshake would read it</span><span className="kd-text">{info}</span></div>
            <Key name="Key made with that label" bytes={hkdf(SECRET, SALT, fromText(info), 32)} />
          </>),
          equal: false,
          yes: "",
          no: leak ? "The key looks fine, and it does not matter: the label is public, so everyone who sees it has the secret. The key was never needed." : "The label only says what the key is for. It is public by design, and holds nothing secret.",
          note: leak ? "A secret in the label is a leaked secret. The key looks fine, and it does not matter: the label is public, so everyone who sees it has the secret." : "Nothing leaks. The label only says what the key is for. It is public by design, and holds nothing secret.",
        }
      }
    }
  }, [mode, fixed, labelA, labelB, lenB, start2, saltA, saltB, zero, leak, uid])

  const verdict = "note" in body ? body.note : body.equal ? `Equal: ${body.yes}` : `Not equal: ${body.no}`
  return (
    <section className="kd-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Break key derivation</p>
      <fieldset className="kd-ctl">
        <legend>The mistake</legend>
        <div className="kd-modes">
          {MODES.map(([m, name]) => <button key={m} type="button" className="u-btn-quiet" aria-pressed={mode === m} onClick={() => setMode(m)}>{name}</button>)}
        </div>
      </fieldset>
      <label className="u-toggle"><input type="checkbox" checked={fixed} onChange={(e) => setFixed(e.target.checked)} disabled={mode === "secret"} /> Show the repaired version</label>
      {body.panel}
      <p className="u-verdict" role="status" aria-live="polite">{verdict}</p>
    </section>
  )
}
