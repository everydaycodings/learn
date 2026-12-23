"use client"
// Level 4 lab: send a request to the toy Clear Key server, then let the answer be damaged before it reaches update().
import { useId, useState } from "react"
import { CheckCircle, XCircle } from "@phosphor-icons/react"
import { ERROR_TEXT, KEY_B64, KID_B64, LAB_REQUESTS, b64urlEncode, hexToBytes, KEY_HEX, makeLicense, readLicense } from "@/lib/emeapi"
import "./ea.css"

const DAMAGE: { id: string; label: string; apply: (l: string) => string }[] = [
  { id: "none", label: "The license as sent", apply: (l) => l },
  { id: "short", label: "The key is 15 bytes, not 16", apply: (l) => l.replace(KEY_B64, b64urlEncode(hexToBytes(KEY_HEX).slice(0, 15))) },
  { id: "pad", label: "The key has = padding", apply: (l) => l.replace(KEY_B64, KEY_B64 + "==") },
  { id: "kty", label: 'kty is "RSA", not "oct"', apply: (l) => l.replace('"oct"', '"RSA"') },
  { id: "cut", label: "The answer is cut short", apply: (l) => l.slice(0, Math.floor(l.length / 2)) },
  { id: "empty", label: "An empty list of keys", apply: () => '{"keys":[]}' },
]

export function ServerLab() {
  const uid = useId()
  const [req, setReq] = useState("good")
  const [dmg, setDmg] = useState("none")
  const r = LAB_REQUESTS.find((x) => x.id === req)!
  const server = makeLicense(r.text)
  const sent = server.ok ? DAMAGE.find((d) => d.id === dmg)!.apply(server.body) : null
  const accepted = sent === null ? null : readLicense(sent)
  const verdict = !server.ok
    ? `The server refuses: ${server.error}, because ${ERROR_TEXT[server.error]}. The page never calls update(), and the video keeps waiting for a key.`
    : accepted && accepted.ok
      ? `update() resolves. keyStatuses lists ${accepted.kids.map((k) => k.slice(0, 8) + "...").join(", ")} as usable and the video plays.`
      : "update() rejects with a TypeError. No key reaches the CDM and the video keeps waiting."
  const good = server.ok && accepted?.ok
  const note = req === "persistent" ? " A persistent-license session also needs persistentState to be granted, and Chromium 148 refused that for Clear Key, so this shows what the spec allows, not what every browser does." : ""
  return (
    <section className="u-panel ea-demo" aria-labelledby={`${uid}-h`}>
      <p className="ea-h" id={`${uid}-h`}>Break the request, then break the answer</p>
      <div className="ea-hdr">
        <label>The request the page forwards
          <select className="ea-sel" value={req} onChange={(e) => setReq(e.target.value)}>
            {LAB_REQUESTS.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
          </select>
        </label>
        <label>What happens to the answer on the way
          <select className="ea-sel" value={dmg} onChange={(e) => setDmg(e.target.value)} disabled={!server.ok}>
            {DAMAGE.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
          </select>
        </label>
      </div>
      <div className="ea-grid2">
        <div className="ea-payload"><p className="ea-h">Request (from the message event)</p><pre className="ea-pre mono" tabIndex={0}>{r.text}</pre></div>
        <div className="ea-payload"><p className="ea-h">{server.ok ? "License reaching update()" : "Server answer"}</p><pre className="ea-pre mono is-key" tabIndex={0}>{server.ok ? sent : `refused: ${server.error}`}</pre></div>
      </div>
      <p className="u-verdict ea-res" role="status">
        {good ? <CheckCircle size={20} weight="fill" aria-hidden /> : <XCircle size={20} weight="fill" aria-hidden />}
        <span>{verdict}{note}</span>
      </p>
      <p className="u-cap">The key ID in the good request is {KID_B64}. The server holds one key.</p>
    </section>
  )
}
