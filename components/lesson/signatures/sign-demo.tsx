"use client"
// Sign a message, then change the message, the signature or the key on the receiving side and watch the check.
// `detail` adds the numbers (the challenge and both sides of the equation); level 1 shows the verdict and the reason in words.
import { useId, useMemo, useState } from "react"
import { CheckCircle, XCircle } from "@phosphor-icons/react"
import { MESSAGE, POINTS, keyOf, otherKey, show, sign, verify } from "./data"
import { luck } from "@/lib/signatures"
import "./sig.css"

type Edit = { msg?: string; s?: number; ri?: number; mallory?: boolean }

export function SignDemo({ detail = false }: { detail?: boolean }) {
  const uid = useId()
  const [text, setText] = useState(MESSAGE)
  const [d, setD] = useState(9)
  const [edit, setEdit] = useState<Edit>({})
  const signer = useMemo(() => sign(BigInt(d), text), [d, text])
  const Qa = keyOf(BigInt(d))
  const Qm = keyOf(otherKey(BigInt(d)))
  const ri = edit.ri ?? POINTS.findIndex((p) => p.x === signer.R.x && p.y === signer.R.y)
  const got = { msg: edit.msg ?? text, s: edit.s ?? Number(signer.s), R: POINTS[ri], Q: edit.mallory ? Qm : Qa }
  const res = verify(got.Q, got.msg, { R: got.R, s: BigInt(got.s) })
  const changed = got.msg !== text || got.s !== Number(signer.s) || ri !== POINTS.findIndex((p) => p.x === signer.R.x && p.y === signer.R.y) || !!edit.mallory
  const odds = useMemo(() => (detail ? luck(keyOf(BigInt(d)), text) : null), [detail, d, text])
  const reset = (e: Edit) => setEdit(e)

  let reason = res.why
  if (!res.ok && !detail) reason = "something the signature depends on is different"
  return (
    <section className="sg-fig u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Sign a message, then change it and check it</p>
      <div className="sg-grid is-2">
        <div className="sg-card">
          <h3>Alice signs</h3>
          <div className="u-field">
            <label htmlFor={`${uid}-m`}>Message</label>
            <input id={`${uid}-m`} value={text} onChange={(e) => { setText(e.target.value); reset({}) }} autoComplete="off" spellCheck={false} />
          </div>
          <div className="u-field">
            <label htmlFor={`${uid}-d`}>Alice&apos;s private key: {d}</label>
            <input id={`${uid}-d`} className="u-range" type="range" min={1} max={18} value={d} onChange={(e) => { setD(+e.target.value); reset({}) }} aria-valuetext={`private key ${d}`} />
          </div>
          <dl className="sg-kv">
            <div><dt>Public key</dt><dd className="mono sg-pub"><b>{show(Qa)}</b></dd></div>
            <div><dt>Signature, part 1 (R)</dt><dd className="mono">{show(signer.R)}</dd></div>
            <div><dt>Signature, part 2 (s)</dt><dd className="mono">{String(signer.s)}</dd></div>
            {detail && <div><dt>Nonce k, challenge e</dt><dd className="mono">{String(signer.k)}, {String(signer.e)}</dd></div>}
          </dl>
        </div>

        <div className="sg-card">
          <h3>Bob checks what arrived</h3>
          <div className="u-field">
            <label htmlFor={`${uid}-bm`}>Message Bob received</label>
            <input id={`${uid}-bm`} value={got.msg} onChange={(e) => setEdit({ ...edit, msg: e.target.value })} autoComplete="off" spellCheck={false} />
          </div>
          <div className="sg-row">
            <div className="u-field">
              <label htmlFor={`${uid}-r`}>Signature part 1 (R)</label>
              <select id={`${uid}-r`} className="sg-select mono" value={ri} onChange={(e) => setEdit({ ...edit, ri: +e.target.value })}>
                {POINTS.map((p, i) => <option key={i} value={i}>{show(p)}</option>)}
              </select>
            </div>
            <div className="u-field">
              <label htmlFor={`${uid}-s`}>Signature part 2 (s)</label>
              <select id={`${uid}-s`} className="sg-select mono" value={got.s} onChange={(e) => setEdit({ ...edit, s: +e.target.value })}>
                {Array.from({ length: 19 }, (_, i) => <option key={i} value={i}>{i}</option>)}
              </select>
            </div>
          </div>
          <label className="u-toggle"><input type="checkbox" checked={!!edit.mallory} onChange={(e) => setEdit({ ...edit, mallory: e.target.checked })} /> Check against Mallory&apos;s public key {show(Qm)}</label>
          <div className="sg-row">
            <button type="button" className="u-btn-quiet" onClick={() => setEdit({ ...edit, msg: got.msg + "0" })}>Add a character to the message</button>
            <button type="button" className="u-btn-quiet" onClick={() => setEdit({ ...edit, s: (got.s + 1) % 19 })}>Add 1 to s</button>
            <button type="button" className="u-link" onClick={() => reset({})} disabled={!changed}>Put it back</button>
          </div>
        </div>
      </div>

      <div role="status" aria-live="polite" className="sg-card">
        {res.ok ? (
          <p className="sg-verdict"><CheckCircle size={20} weight="fill" aria-hidden /> Signature accepted{changed ? ", even though something was changed. That is luck: with only 19 possible challenges, about 1 edit in 19 slips through." : ": the message is exactly what Alice signed, from her key."}</p>
        ) : (
          <p className="sg-verdict is-bad"><XCircle size={20} weight="fill" aria-hidden /> Signature rejected: {reason}.</p>
        )}
        {detail && (
          <>
            <p className="sg-eq mono">e = hash(R, Q, message) = {String(res.e)}</p>
            <p className="sg-eq mono">s·G = {show(res.left)}</p>
            <p className="sg-eq mono">R + e·Q = {show(res.right)}</p>
            {odds && <p className="sg-note">For this message and key, {odds.valid} of the {odds.total} possible (R, s) pairs pass. A blind guess works 1 time in 19.</p>}
          </>
        )}
      </div>
    </section>
  )
}
