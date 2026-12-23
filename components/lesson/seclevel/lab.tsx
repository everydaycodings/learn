"use client"
// Two labs: what a device gets on each cable (the policy), and how a server that reads the level from the wrong place is fooled.
import { useId, useState } from "react"
import { HDCP_NAME, TRACKS, tracksFor } from "./policy"
import { SCENARIOS, naive } from "./data"
import "./seclevel.css"

const DEVICES: { id: string; name: string; level: "L1" | "L3" }[] = [
  { id: "phone", name: "Alice's phone (L1)", level: "L1" },
  { id: "tv", name: "Bob's TV (L1)", level: "L1" },
  { id: "laptop", name: "Software laptop (L3)", level: "L3" },
]
const WHAT: Record<string, string> = { sd: "standard definition", hd: "high definition", uhd: "4K" }

export function PolicyLab() {
  const uid = useId()
  const [dev, setDev] = useState(0)
  const [cable, setCable] = useState(2)
  const d = DEVICES[dev]
  const got = tracksFor(d.level, cable)
  const missing = TRACKS.filter((t) => !got.includes(t))
  return (
    <div className="u-panel">
      <div className="sl-ctl">
        <fieldset className="sl-opts">
          <legend>Device</legend>
          <div className="sl-btns">
            {DEVICES.map((x, i) => (
              <button key={x.id} type="button" className="u-btn-quiet" aria-pressed={dev === i} onClick={() => setDev(i)}>{x.name}</button>
            ))}
          </div>
        </fieldset>
        <fieldset className="sl-opts">
          <legend>HDCP the screen cable reports</legend>
          <div className="sl-btns">
            {HDCP_NAME.map((n, i) => (
              <button key={n} type="button" className="u-btn-quiet" aria-pressed={cable === i} onClick={() => setCable(i)}>{i === 0 ? "None" : `HDCP ${n}`}</button>
            ))}
          </div>
        </fieldset>
      </div>
      <div className="sl-scroll">
        <table className="sl-table" aria-labelledby={`${uid}-c`}>
          <caption id={`${uid}-c`} className="u-cap" style={{ textAlign: "left", marginBottom: "0.4rem" }}>Keys in the license</caption>
          <thead><tr><th scope="col">Track</th><th scope="col">Needs</th><th scope="col">In the license?</th></tr></thead>
          <tbody>
            <tr><th scope="row">sd, {WHAT.sd}</th><td>any level</td><td>{got.includes("sd") ? "Yes" : "No"}</td></tr>
            <tr><th scope="row">hd, {WHAT.hd}</th><td>L1 and HDCP 1.4 or newer</td><td>{got.includes("hd") ? "Yes" : "No"}</td></tr>
            <tr><th scope="row">uhd, {WHAT.uhd}</th><td>L1 and HDCP 2.2 or newer</td><td>{got.includes("uhd") ? "Yes" : "No"}</td></tr>
          </tbody>
        </table>
      </div>
      <p className="sl-res u-verdict" role="status">
        {d.name} with {cable === 0 ? "no HDCP" : `HDCP ${HDCP_NAME[cable]}`} gets: {got.join(", ")}.
        {missing.length ? ` Left out: ${missing.join(", ")}.` : " Nothing is left out."}
      </p>
      <p className="u-cap">This is one made-up service&apos;s rule. Real services and studios set their own, and they are not published.</p>
    </div>
  )
}

export function CertLab() {
  const uid = useId()
  const [i, setI] = useState(1)
  const [trusting, setTrusting] = useState(false)
  const s = SCENARIOS[i]
  const answer = trusting ? naive(s) : s.honest
  const fooled = trusting && (s.claim !== null || s.edited)
  return (
    <div className="u-panel">
      <div className="sl-ctl">
        <fieldset className="sl-opts">
          <legend>What arrives at the license server</legend>
          <div className="sl-btns">
            {SCENARIOS.map((x, k) => (
              <button key={x.id} type="button" className="u-btn-quiet" aria-pressed={i === k} onClick={() => setI(k)}>{x.label}</button>
            ))}
          </div>
        </fieldset>
        <label className="u-toggle" htmlFor={`${uid}-t`}>
          <input id={`${uid}-t`} type="checkbox" checked={trusting} onChange={(e) => setTrusting(e.target.checked)} /> Switch to a broken server that believes the level it is told and checks no signature
        </label>
      </div>
      <ul className="sl-rows">
        <li><span className="sl-l">Device</span><span>a software-only laptop (L3){s.id === "model" ? ", here a TV of a revoked model" : ""}</span></li>
        <li><span className="sl-l">Level in the certificate</span><span className="mono">{s.certLevel}{s.edited ? " (edited after signing)" : ""}</span></li>
        <li><span className="sl-l">Level the page writes</span><span className="mono">{s.claim ?? "nothing"}</span></li>
        <li><span className="sl-l">Server answer</span><span className="mono">{answer}</span></li>
      </ul>
      <p className="sl-res u-verdict" role="status">
        {fooled
          ? "The broken server hands the high-definition and 4K keys to a software device. It trusted a field that the device's owner controls."

          : trusting
            ? "The broken server happens to give the right answer here, because nothing was changed."
            : s.id === "claim"
              ? "The server never reads the page's claim. It reads the level from the certificate the vendor signed, so the claim changes nothing."
              : s.id === "edit"
                ? "Changing one character breaks the vendor's signature, so the whole request is refused."
                : s.id === "model"
                  ? "The vendor's signature is fine, but the model is on the revocation list, so it is refused."
                  : "An honest request: level L3, so only standard definition."}
      </p>
    </div>
  )
}
