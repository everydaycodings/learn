"use client"
// Break-it lab: forge a message against sha256(key + message), then try the same trick against HMAC.
import { useId, useMemo, useState } from "react"
import { CheckCircle, XCircle } from "@phosphor-icons/react"
import { EXAMPLE_KEY, EXAMPLE_MESSAGE, FORGED_SUFFIX_TEXT, MESSAGE_TEXT, extend, fromText, gluePad, hmacSha256, naiveTag, sameTag, toHex } from "@/lib/hmac"
import "./hm.css"

const OLD_NAIVE = naiveTag(EXAMPLE_KEY, EXAMPLE_MESSAGE)
const OLD_HMAC = hmacSha256(EXAMPLE_KEY, EXAMPLE_MESSAGE)
const short = (b: number[]) => toHex(b).slice(0, 16) + "…"

const Res = ({ ok }: { ok: boolean }) => (
  <p className="hm-res" role="status" aria-live="polite">
    {ok ? <CheckCircle size={20} weight="fill" aria-hidden /> : <XCircle size={20} weight="fill" aria-hidden />}
    <span>{ok ? "Server accepts the forgery" : "Server rejects it"}</span>
  </p>
)

export function ForgeLab() {
  const uid = useId()
  const [extra, setExtra] = useState(FORGED_SUFFIX_TEXT)
  const [guess, setGuess] = useState(EXAMPLE_KEY.length)

  const r = useMemo(() => {
    const add = fromText(extra)
    const a = extend(OLD_NAIVE, guess, EXAMPLE_MESSAGE, add) // the attacker knows the tag, the message and a guess of the key length
    const b = extend(OLD_HMAC, guess, EXAMPLE_MESSAGE, add)
    return {
      glue: gluePad(guess + EXAMPLE_MESSAGE.length),
      naive: a,
      naiveOk: sameTag(naiveTag(EXAMPLE_KEY, a.message), a.tag), // the server recomputes sha256(key + message)
      hmac: b,
      hmacOk: sameTag(hmacSha256(EXAMPLE_KEY, b.message), b.tag), // the server recomputes the HMAC
    }
  }, [extra, guess])

  return (
    <section className="hm-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Forge a message</p>
      <div className="hm-ctl is-two">
        <div className="u-field">
          <label htmlFor={`${uid}-x`}>Text the attacker adds</label>
          <input id={`${uid}-x`} className="mono" value={extra} maxLength={40} spellCheck={false} autoComplete="off" onChange={(e) => setExtra(e.target.value)} />
        </div>
        <div className="u-field">
          <label htmlFor={`${uid}-g`}>Attacker&apos;s guess of the key length (bytes)</label>
          <input id={`${uid}-g`} type="number" min={0} max={64} step={1} value={guess} onChange={(e) => setGuess(Math.max(0, Math.min(64, Math.floor(+e.target.value || 0))))} />
        </div>
      </div>

      <div className="hm-out">
        <p className="hm-line"><b>The attacker has</b> the message <span className="mono">{MESSAGE_TEXT}</span>, its seal and a guess of the key length. They do not have the key.</p>
        <p className="hm-seg hm-t-data" aria-label={`Forged message: the original ${EXAMPLE_MESSAGE.length} bytes, then ${r.glue.length} bytes of padding, then ${fromText(extra).length} added bytes`}>
          <span>{MESSAGE_TEXT}</span>
          <span className="is-glue">padding, {r.glue.length} bytes</span>
          <span>{extra || "(nothing yet)"}</span>
        </p>
        <p className="u-cap">The forged message is {r.naive.message.length} bytes: the original, then the padding SHA-256 would have added after the key and message, then the new text.</p>
      </div>

      <div className="hm-cols">
        <div className="hm-col">
          <h3>Seal = SHA-256(key + message)</h3>
          <p className="hm-line"><b>Forged seal</b> <span className="mono">{short(r.naive.tag)}</span></p>
          <p className="hm-line">The server hashes key + forged message and gets <span className="mono">{short(naiveTag(EXAMPLE_KEY, r.naive.message))}</span></p>
          <Res ok={r.naiveOk && extra.length > 0} />
        </div>
        <div className="hm-col">
          <h3>Seal = HMAC</h3>
          <p className="hm-line"><b>Same trick</b> <span className="mono">{short(r.hmac.tag)}</span></p>
          <p className="hm-line">The server computes the HMAC of the forged message and gets <span className="mono">{short(hmacSha256(EXAMPLE_KEY, r.hmac.message))}</span></p>
          <Res ok={r.hmacOk} />
        </div>
      </div>
      <p className="u-verdict" aria-live="polite">
        {extra.length === 0
          ? "Type something for the attacker to add."
          : r.naiveOk
            ? "The forgery works against SHA-256(key + message): the server accepts a message the key holder never sealed. Against HMAC the same trick fails. Now try a key length that is not 10."
            : "With the wrong key length the padding is wrong, so the forged seal does not fit. The attacker can simply try every length from 0 up, so this only slows them down. Put the length back to 10."}
      </p>
    </section>
  )
}
