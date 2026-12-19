"use client"
// ECB, CBC and CTR on the generic step player: type a message, then walk each mode block by block with real AES bytes.
import { useId, useMemo, useState, type ReactNode } from "react"
import { ArrowCounterClockwise, ArrowRight } from "@phosphor-icons/react"
import type { CodeListing } from "@/lib/lesson-types"
import { DEMO, blocks, cbc, counterBlock, ctr, ecb, pad, xor, type Bytes } from "@/lib/modes"
import { StepPlayer, type PlayerStep } from "../step-player"
import { StateGrid, type Tone } from "../state-grid"
import "./modes.css"

const hx = (b: Bytes) => b.map((x) => x.toString(16).padStart(2, "0")).join("")
const enc = (s: string) => Array.from(new TextEncoder().encode(s)).slice(0, 48)

const Item = ({ b, tone, cap, dim }: { b: Bytes; tone: Tone; cap: string; dim?: number[] }) => (
  <div className="sp-item">
    <StateGrid bytes={b} label={cap} tone={tone} compact dim={dim} />
    <span className="u-cap">{cap}</span>
  </div>
)
const Op = ({ children }: { children?: ReactNode }) => <span className="sp-op" aria-hidden>{children ?? <ArrowRight />}</span>
const Rows = ({ children }: { children: ReactNode }) => <div className="md-stack">{children}</div>
const Out = ({ label, b }: { label: string; b: Bytes }) => <p className="sp-extra md-all mono">{label} {hx(b)}</p>

function build(msg: Bytes) {
  // ponytail: PKCS#7 only when the length is not already whole blocks, so the default 48 bytes match the listing's output exactly.
  const padded = msg.length % 16 ? pad(msg) : msg
  const P = blocks(padded), M = blocks(msg), pn = padded.length - msg.length
  const E = blocks(ecb(padded, DEMO.key)), C = blocks(cbc(padded, DEMO.key, DEMO.iv)), T = blocks(ctr(msg, DEMO.key, DEMO.nonce))
  const same = (i: number) => P.findIndex((p, k) => k < i && hx(p) === hx(P[i]))
  const steps: PlayerStep[] = []

  P.forEach((p, i) => {
    const k = same(i)
    steps.push({
      title: `ECB, block ${i + 1} of ${P.length}`,
      region: "ecb",
      figure: (
        <div className="sp-row md-one">
          <Item b={p} tone="data" cap={`Plaintext ${i + 1}`} /><Op />
          <Item b={E[i]} tone="lock" cap={`Ciphertext ${i + 1}`} />
        </div>
      ),
      text: (
        <>
          <p>Block {i + 1} goes into AES by itself: <b>C{i + 1} = AES(P{i + 1})</b>. No other block is involved.</p>
          <p>{k >= 0 ? <>This block is identical to block {k + 1}, so its ciphertext is identical too. Anyone can see the repeat without the key.</> : i === P.length - 1 && pn ? <>The last block is the end of your message plus {pn} padding bytes of value {pn.toString(16).padStart(2, "0")}.</> : <>No earlier block matches this one, so nothing repeats here.</>}</p>
        </>
      ),
      extra: i === P.length - 1 ? <Out label="ecb" b={E.flat()} /> : undefined,
    })
  })

  P.forEach((p, i) => {
    const prev = i ? C[i - 1] : DEMO.iv, x = xor(p, prev), k = same(i)
    steps.push({
      title: `CBC, block ${i + 1} of ${P.length}`,
      region: "cbc",
      figure: (
        <Rows>
          <div className="sp-row">
            <Item b={p} tone="data" cap={`Plaintext ${i + 1}`} /><Op>⊕</Op>
            <Item b={prev} tone={i ? "lock" : "data"} cap={i ? `Ciphertext ${i}` : "IV"} /><Op>=</Op>
            <Item b={x} tone="data" cap="Mixed" />
          </div>
          <div className="sp-row">
            <Item b={x} tone="data" cap="Mixed" /><Op />
            <Item b={C[i]} tone="lock" cap={`Ciphertext ${i + 1}`} />
          </div>
        </Rows>
      ),
      text: (
        <>
          <p>First XOR the plaintext block with {i ? `ciphertext ${i}` : "the IV"}, then encrypt: <b>C{i + 1} = AES(P{i + 1} ⊕ {i ? `C${i}` : "IV"})</b>.</p>
          <p>{k >= 0 ? <>Block {k + 1} has the same plaintext, but it was mixed with a different block first, so the ciphertext differs: {hx(C[k].slice(0, 4))}… against {hx(C[i].slice(0, 4))}….</> : <>Each block now depends on everything before it. That chaining is why two equal blocks stop looking equal.</>}</p>
        </>
      ),
      extra: i === P.length - 1 ? <Out label="cbc" b={C.flat()} /> : undefined,
    })
  })

  M.forEach((m, i) => {
    const cb = counterBlock(DEMO.nonce, i + 1), k = ecb(cb, DEMO.key) // AES of one block
    const dim = m.length < 16 ? Array.from({ length: 16 - m.length }, (_, n) => m.length + n) : undefined
    steps.push({
      title: `CTR, block ${i + 1} of ${M.length}`,
      region: "ctr",
      figure: (
        <Rows>
          <div className="sp-row">
            <Item b={cb} tone="data" cap={`Counter ${i + 1}`} /><Op />
            <Item b={k} tone="key" cap="Keystream" dim={dim} />
          </div>
          <div className="sp-row">
            <Item b={k} tone="key" cap="Keystream" dim={dim} /><Op>⊕</Op>
            <Item b={m} tone="data" cap={`Plaintext ${i + 1}`} /><Op>=</Op>
            <Item b={T[i]} tone="lock" cap={`Ciphertext ${i + 1}`} />
          </div>
        </Rows>
      ),
      text: (
        <>
          <p>AES encrypts the counter (the 12-byte nonce, then {i + 1} as a 32-bit number), not your data. The result is XORed into the plaintext: <b>C{i + 1} = P{i + 1} ⊕ AES(nonce ‖ {i + 1})</b>.</p>
          <p>{m.length < 16 ? <>The last block has only {m.length} bytes, so only {m.length} keystream bytes are used. CTR needs no padding.</> : <>No padding here, and no inverse of AES: decrypting is the same call. Each counter differs, so equal blocks give different ciphertext.</>}</p>
        </>
      ),
      extra: i === M.length - 1 ? <Out label="ctr" b={T.flat()} /> : undefined,
    })
  })

  return { steps, nE: P.length, nC: P.length, padded: pn }
}

export function ModesStepper({ listings }: { listings: CodeListing[] }) {
  const id = useId()
  const [text, setText] = useState(DEMO.text)
  const msg = enc(text)
  const { steps, nE, nC, padded } = useMemo(() => build(msg.length ? msg : enc(DEMO.text)), [text]) // eslint-disable-line react-hooks/exhaustive-deps
  const ticks = [{ at: 0, label: "ECB" }, { at: nE, label: "CBC" }, { at: nE + nC, label: "CTR" }]

  return (
    <StepPlayer
      label="ECB, CBC and CTR, block by block"
      checkedLabel="Run here: matches the default message"
      listings={listings}
      steps={steps}
      ticks={ticks}
      header={
        <>
          <div className="u-field">
            <label htmlFor={id}>Message, up to 48 bytes ({msg.length} now)</label>
            <input id={id} className="mono" value={text} maxLength={48} spellCheck={false} onChange={(e) => setText(e.target.value)} />
          </div>
          <p className="u-cap">
            {msg.length === 0
              ? "Nothing typed, so the default message is used."
              : padded
                ? `ECB and CBC need whole 16-byte blocks, so PKCS#7 padding adds ${padded} bytes of value ${padded.toString(16).padStart(2, "0")}. CTR works on the bytes as typed.`
                : "This is whole blocks already, so nothing is padded here. Real PKCS#7 would still add one extra block of 10s."}
          </p>
          <button type="button" className="u-link sp-reset" onClick={() => setText(DEMO.text)} disabled={text === DEMO.text}>
            <ArrowCounterClockwise size={14} aria-hidden /> Reset to the default message
          </button>
        </>
      }
    />
  )
}
