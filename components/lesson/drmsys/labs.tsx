"use client"
// Level 1 lab: pick a packaging plan and see which of four devices can play it. Level 4 lab: write the PlayReady KID with and without the byte swap.
import { useId, useState } from "react"
import { CheckCircle, WarningCircle, XCircle } from "@phosphor-icons/react"
import { DEVICES, KID, PLANS, base64, checkKid, fromHex, guidSwap, plays, setMegabytes, toHex, unbase64 } from "@/lib/drmsys"
import "./drmsys.css"

const LINES: Record<string, string> = {
  widevine: "a pssh box for Widevine",
  playready: "a pssh box for PlayReady",
  fairplay: "a skd:// key line for FairPlay",
}

export function PlanLab() {
  const uid = useId()
  const [pid, setPid] = useState("cbcs-wp")
  const plan = PLANS.find((p) => p.id === pid)!
  const results = DEVICES.map((d) => ({ d, v: plays(d, plan) }))
  const n = results.filter((r) => r.v.ok).length
  return (
    <section className="ds-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Choose how Lighthouse is packaged and see which devices play it</p>
      <fieldset className="ds-plans">
        <legend>How the service packages Lighthouse</legend>
        {PLANS.map((p) => (
          <label key={p.id} className="ds-plan">
            <input type="radio" name={`${uid}-plan`} value={p.id} checked={pid === p.id} onChange={() => setPid(p.id)} />
            {p.name}
          </label>
        ))}
      </fieldset>
      <p className="u-cap">Labels next to the segments: {plan.systems.map((s) => LINES[s]).join(", ")}. Stored: {plan.schemes.length} {plan.schemes.length === 1 ? "set" : "sets"} of segments, about {setMegabytes(plan)} MB.</p>
      <ul className="ds-devs" aria-label="Devices and whether they play">
        {results.map(({ d, v }) => (
          <li key={d.id} className={`ds-dev ${v.ok ? "is-ok" : "is-no"}`}>
            {v.ok ? <CheckCircle size={20} weight="fill" aria-hidden /> : <XCircle size={20} aria-hidden />}
            <b>{d.name}: {v.ok ? "plays" : "does not play"}</b>
            <span>{v.ok ? `It uses ${v.why}.` : `It ${v.why}.`}</span>
          </li>
        ))}
      </ul>
      <p className="ds-res" role="status">
        {plan.name}: <b>{n} of {results.length}</b> devices play. {n === results.length ? `It costs ${plan.schemes.length} ${plan.schemes.length === 1 ? "set" : "sets"} of storage.` : `Left out: ${results.filter((r) => !r.v.ok).map((r) => r.d.name.split(",")[0]).join(", ")}.`}
      </p>
    </section>
  )
}

/** What the license server finds when the PlayReady KID is written, and read back, with or without the swap. */
export function SwapLab() {
  const uid = useId()
  const [text, setText] = useState(KID)
  const [write, setWrite] = useState(true)
  const [read, setRead] = useState(true)
  let problem: string | null = null
  try { checkKid(text) } catch (e) { problem = (e as Error).message }
  const kid = problem ? KID : text
  const written = write ? guidSwap(kid) : kid // the bytes the packager puts in the header
  const value = base64(fromHex(written))
  const decoded = toHex(unbase64(value)) // what the server decodes from VALUE
  const looked = read ? guidSwap(decoded) : decoded // the key ID the server looks up
  const found = looked === kid
  return (
    <section className="ds-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Write a PlayReady key ID with or without the byte swap and see what the license server finds</p>
      <div className="u-field">
        <label htmlFor={`${uid}-k`}>Key ID in the key store (32 hex digits)</label>
        <input id={`${uid}-k`} className="mono" value={text} onChange={(e) => setText(e.target.value.trim())} aria-invalid={problem ? true : undefined} aria-describedby={problem ? `${uid}-e` : undefined} spellCheck={false} autoComplete="off" />
        {problem && <p className="u-err" id={`${uid}-e`} role="alert"><WarningCircle size={16} aria-hidden /> {problem}. Using Lighthouse&apos;s key ID instead.</p>}
      </div>
      <div className="ds-ctl">
        <label className="u-toggle"><input type="checkbox" checked={write} onChange={(e) => setWrite(e.target.checked)} /> The packager swaps the bytes when it writes the header</label>
        <label className="u-toggle"><input type="checkbox" checked={read} onChange={(e) => setRead(e.target.checked)} /> The license server swaps them back when it reads the header</label>
      </div>
      <div className="ds-stp">
        <p><span className="ds-stp-l">Bytes written</span><span className="mono">{written}</span></p>
        <p><span className="ds-stp-l">VALUE in the header</span><span className="mono">{value}</span></p>
        <p><span className="ds-stp-l">Server looks up</span><span className="mono">{looked}</span></p>
        <p><span className="ds-stp-l">Key store has</span><span className="mono">{kid}</span></p>
      </div>
      <p className="u-verdict" role="status">
        {found
          ? write && read
            ? "The server finds the key. Writer and reader both follow Microsoft's byte order, so this header also works with any other PlayReady tool."
            : "The server finds the key, but only because both sides made the same mistake. The header does not match Microsoft's examples: another packager or another license server will not find it."
          : `The server looks up ${looked}, which is not in its key store. The player gets no license, and the error says nothing about byte order.`}
      </p>
    </section>
  )
}
