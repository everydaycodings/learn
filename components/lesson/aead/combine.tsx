"use client"
// Level 2: the three ways to join a cipher and a MAC, what travels, what the receiver must do first, and the measured flaw.
import { useId, useMemo, useState } from "react"
import { ENC_KEY, MESSAGE, NONCE, ctr, mteOracle, open, seal, text, toHex } from "@/lib/aead"
import { Run } from "./bytes"
import "./ae.css"

type Way = "eam" | "mte" | "etm"
const NAMES: Record<Way, string> = { eam: "Encrypt-and-MAC", mte: "MAC-then-encrypt", etm: "Encrypt-then-MAC" }

export function Combine() {
  const uid = useId()
  const [way, setWay] = useState<Way>("eam")
  const d = useMemo(() => {
    const n2 = NONCE.map((v, i) => (i === 11 ? v ^ 1 : v))
    const eam = seal("eam")
    const mte = seal("mte")
    const o = mteOracle(mte)
    return {
      eam, mte, etm: seal("etm"),
      second: ctr(MESSAGE, ENC_KEY, n2),
      oracle: o,
      padErr: open("mte", { ...mte, ct: mte.ct.slice(0, 16), iv: mte.iv.map((v, i) => (i === 15 ? v ^ 5 : v)) }).reason,
    }
  }, [])

  const steps: Record<Way, string[]> = {
    eam: ["Encrypt the message.", "Separately, compute a tag from the message itself.", "Send the ciphertext and the tag, side by side."],
    mte: ["Compute a tag from the message.", "Add the tag to the message and encrypt both together.", "Send the one ciphertext."],
    etm: ["Encrypt the message.", "Compute a tag from the ciphertext.", "Send the ciphertext and the tag, side by side."],
  }
  const receiver: Record<Way, string> = {
    eam: "Decrypt first, then compute the tag of the plaintext and compare.",
    mte: "Decrypt first, remove the padding, split off the tag, then compare.",
    etm: "Compute the tag of what arrived and compare. Decrypt only if it fits.",
  }

  return (
    <section className="ae-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Three ways to combine a cipher and a MAC</p>
      <div role="group" aria-label="Way to combine" className="ae-pick">
        {(Object.keys(NAMES) as Way[]).map((w) => (
          <button key={w} type="button" className="u-btn-quiet" aria-pressed={way === w} onClick={() => setWay(w)}>{NAMES[w]}</button>
        ))}
      </div>

      <div className="ae-cols">
        <div className="ae-card">
          <h3>The sender</h3>
          <ol className="ae-flow">
            {steps[way].map((s, i) => <li key={s} className={i === 2 ? "is-sent" : undefined}><b>{i + 1}</b><span>{s}</span></li>)}
          </ol>
          <p className="ae-line"><b>On the wire</b>
            {way === "mte"
              ? <Run bytes={d.mte.ct} tone="lock" label="One ciphertext holding message, tag and padding" limit={24} />
              : <Run bytes={d[way].ct} tone="lock" label="Ciphertext" />}
          </p>
          {way !== "mte" && <p className="ae-line"><b>Tag, in the open</b> <Run bytes={d[way].tag} tone="key" label="Tag" limit={12} /></p>}
          <p className="ae-note">The receiver&apos;s job: {receiver[way]}</p>
        </div>

        <div className="ae-card" aria-live="polite">
          <h3>What goes wrong</h3>
          {way === "eam" && (
            <>
              <p>The same message is sent twice with two different nonces. The ciphertexts differ, but the tags are the same, because the tag is computed from the message alone.</p>
              <p className="ae-line"><b>Ciphertext, nonce 1</b> <span className="mono">{toHex(d.eam.ct).slice(0, 16)}…</span></p>
              <p className="ae-line"><b>Ciphertext, nonce 2</b> <span className="mono">{toHex(d.second).slice(0, 16)}…</span></p>
              <p className="ae-line"><b>Tag, both</b> <span className="mono">{toHex(d.eam.tag).slice(0, 16)}…</span></p>
              <p className="u-verdict">A listener learns that two messages are equal, which the cipher was meant to hide. And the receiver decrypted before it could check anything.</p>
            </>
          )}
          {way === "mte" && (
            <>
              <p>A listener alters the IV, the starting value of CBC, and sends only the first 16 bytes. The receiver decrypts, then checks the padding, then the tag. Each check has its own error message.</p>
              <p className="ae-line"><b>Bad padding</b> <span className="num">{d.oracle.badPadding} of 256 guesses</span></p>
              <p className="ae-line"><b>Any other reply</b> <span className="num">{d.oracle.other} of 256 guesses</span></p>
              <p className="u-verdict">The one different reply is the guess that made the padding valid. That reveals a plaintext byte: {text([d.oracle.recovered])} (hex {d.oracle.recovered.toString(16)}), the last letter of our message. Repeated, it reads the whole message.</p>
            </>
          )}
          {way === "etm" && (
            <>
              <p>The receiver never decrypts anything that failed the check, and there is nothing inside the ciphertext to learn from. A changed byte gives one answer, whatever the byte was.</p>
              <p className="ae-line"><b>Tag</b> <span className="mono">{toHex(d.etm.tag).slice(0, 16)}…</span></p>
              <p className="u-verdict">Safe by construction, with one condition: the tag must cover everything the receiver acts on. The next level shows what happens when it does not.</p>
            </>
          )}
        </div>
      </div>
    </section>
  )
}
