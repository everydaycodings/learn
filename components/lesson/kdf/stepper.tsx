"use client"
// HKDF on the generic step player: a secret, a salt, a label and a length you can change, and the values each step produces.
import { useMemo, useState } from "react"
import { ArrowCounterClockwise } from "@phosphor-icons/react"
import { LABELS, MAX_LEN, SALT_TEXT, SECRET, SECRET_HEX, expandTrace, extract, fromHex, fromText, hkdf, toHex } from "@/lib/kdf"
import type { CodeListing } from "@/lib/lesson-types"
import { StepPlayer, type PlayerStep } from "../step-player"
import { KdRun } from "./run"
import "./kd.css"

const Field = ({ id, label, value, onChange, invalid, hint }: { id: string; label: string; value: string; onChange: (v: string) => void; invalid?: boolean; hint?: string }) => (
  <div className="u-field">
    <label htmlFor={id}>{label}</label>
    <input id={id} className="mono" value={value} maxLength={80} onChange={(e) => onChange(e.target.value)} spellCheck={false} autoComplete="off" aria-invalid={invalid || undefined} aria-describedby={hint ? `${id}-e` : undefined} />
    {hint && <p className="u-err" id={`${id}-e`}>{hint}</p>}
  </div>
)

const RFC1 = { ikm: new Array<number>(22).fill(0x0b), salt: fromHex("000102030405060708090a0b0c"), info: fromHex("f0f1f2f3f4f5f6f7f8f9") }
const RFC1_OKM = "3cb25f25faacd57a90434f64d0362f2a2d2d0a90cf1a5a4c5db02d56ecc4c5bf34007208d5b887185865"

export function KdfStepper({ listings }: { listings: CodeListing[] }) {
  const [secretHex, setSecret] = useState(SECRET_HEX)
  const [saltText, setSalt] = useState(SALT_TEXT)
  const [label, setLabel] = useState(LABELS.c2s)
  const [len, setLen] = useState("32")
  const validHex = /^([0-9a-fA-F]{2})+$/.test(secretHex)
  const secret = useMemo(() => (validHex ? fromHex(secretHex.toLowerCase()) : SECRET), [secretHex, validHex])
  const salt = useMemo(() => fromText(saltText), [saltText])
  const info = useMemo(() => fromText(label), [label])
  const L = Math.min(MAX_LEN, Math.max(1, Math.floor(+len) || 32))
  const prk = useMemo(() => extract(salt, secret), [salt, secret])
  const t = useMemo(() => expandTrace(prk, info, L), [prk, info, L])

  const steps: PlayerStep[] = useMemo(() => {
    const fig = (rows: [string, React.ReactNode][]) => (
      <div className="kd-fig">
        {rows.map(([name, node]) => <div key={name} className="kd-row"><span>{name}</span>{node}</div>)}
      </div>
    )
    const shownBlocks = t.blocks.slice(0, 3)
    const rfcOk = toHex(hkdf(RFC1.ikm, RFC1.salt, RFC1.info, 42)) === RFC1_OKM
    return [
      { title: "Start from a secret, a salt and a label", region: "demo", figure: fig([["Secret", <KdRun key="s" bytes={secret} tone="key" label="Secret" limit={16} />], ["Salt", <KdRun key="a" bytes={salt} tone="data" label="Salt" limit={16} />], ["Label", <KdRun key="l" bytes={info} tone="data" label="Label" limit={16} />]]), text: <p>The secret is {secret.length} bytes. The salt is {salt.length} bytes and the label is {info.length} bytes, both text turned into bytes. Only the secret is secret: the salt and the label can be public.</p> },
      { title: "Extract: one HMAC", region: "extract", figure: fig([["Salt, used as the HMAC key", <KdRun key="a" bytes={salt} tone="data" label="Salt" limit={12} />], ["Secret, used as the message", <KdRun key="s" bytes={secret} tone="key" label="Secret" limit={12} />], ["PRK", <KdRun key="p" bytes={prk} tone="key" label="PRK" />]]), text: <p>The HMAC key is the salt and the message is the secret. The 32 bytes that come out are the PRK. {salt.length === 0 ? "With no salt, the key would be 32 zero bytes." : "The salt does not have to be secret."}</p> },
      { title: "Expand: one block at a time", region: "expand", figure: fig(shownBlocks.map((b) => [`Block ${b.counter} = HMAC(PRK, ${b.counter === 1 ? "" : "block " + (b.counter - 1) + " + "}label + ${b.counter.toString(16).padStart(2, "0")})`, <KdRun key={b.counter} bytes={b.out} tone="key" label={`Block ${b.counter}`} limit={12} />] as [string, React.ReactNode])), text: <p>{L} bytes need {t.blocks.length} block{t.blocks.length === 1 ? "" : "s"} of 32 bytes. Each block is an HMAC with the PRK as the key, over the previous block, the label and a counter that starts at 1.{t.blocks.length > 3 ? " Only the first three are drawn." : ""}</p> },
      { title: "Cut to the length asked for", region: "expand", figure: fig([[`Output, ${L} bytes`, <KdRun key="o" bytes={t.okm} tone="key" label="Output" limit={32} />]]), text: <p>The blocks are joined and the first {L} bytes are kept. {L % 32 === 0 ? "This length fills whole blocks, so nothing is thrown away." : `${t.blocks.length * 32 - L} bytes of the last block are not used.`}</p> },
      { title: "Put together: HKDF", region: "hkdf", figure: fig([["hkdf(secret, salt, label, length)", <KdRun key="o" bytes={hkdf(secret, salt, info, L)} tone="key" label="HKDF output" limit={32} />]]), text: <p>Extract, then expand: the whole function is one line. Change the secret by a single character, or the salt, or the label, and nothing in the output stays the same.</p> },
      { title: "Check it against the standard", region: "check", figure: fig([["RFC 5869 case 1, 42 bytes", <KdRun key="r" bytes={hkdf(RFC1.ikm, RFC1.salt, RFC1.info, 42)} tone="key" label="RFC 5869 case 1 output" limit={21} />]]), text: <p>RFC 5869 publishes inputs and answers. Running case 1 here {rfcOk ? "gives exactly the published 42 bytes, starting 3cb25f25." : "does not match the published answer."} Your own code should print ok for it before you trust it with anything else.</p> },
    ]
  }, [secret, salt, info, prk, t, L])

  const reset = () => { setSecret(SECRET_HEX); setSalt(SALT_TEXT); setLabel(LABELS.c2s); setLen("32") }
  const pristine = secretHex === SECRET_HEX && saltText === SALT_TEXT && label === LABELS.c2s && len === "32"
  const header = (
    <>
      <Field id="kd-st-secret" label="Secret (hex)" value={secretHex} onChange={setSecret} invalid={!validHex} hint={validHex ? undefined : "Hex only: pairs of 0 to 9 and a to f. Using our secret until this is fixed."} />
      <Field id="kd-st-salt" label="Salt (text)" value={saltText} onChange={setSalt} />
      <Field id="kd-st-label" label="Label (text)" value={label} onChange={setLabel} />
      <Field id="kd-st-len" label={`Length in bytes (1 to ${MAX_LEN})`} value={len} onChange={setLen} />
      <div className="kd-result sp-wide">
        <span className="u-cap">Output</span>
        <output className="mono num" aria-label="Output in hex">{toHex(t.okm.slice(0, 32))}{L > 32 ? "…" : ""}</output>
        <button type="button" className="u-link" onClick={reset} disabled={pristine}><ArrowCounterClockwise size={14} aria-hidden /> Reset to our example</button>
      </div>
    </>
  )
  return <StepPlayer label="Build HKDF step by step" listings={listings} steps={steps} header={header} checkedLabel="Run here: matches RFC 5869 cases 1 and 3" />
}
