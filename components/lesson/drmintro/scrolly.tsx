"use client"
// Level 2: the loop in five steps, with the real values from the toy next to the diagram.
import type { ReactNode } from "react"
import { CONTENT_KEY, DEVICES, FILM, FILM_CT, IV, KEY_ID, RENTAL_ENDS, issue } from "@/lib/drmintro"
import { Scrolly } from "../scrolly"
import { LoopFigure, ORDER, loopState } from "./loop"
import "./drmintro.css"

const lic = issue({ user: "alice", device: "alice-phone", keyId: KEY_ID })
const wrapped = lic.ok ? lic.license.wrapped : ""

function Row({ l, children, secret }: { l: string; children: ReactNode; secret?: boolean }) {
  return <li><span className="di-l">{l}</span><span className={`mono${secret ? " di-secret" : ""}`}>{children}</span></li>
}

function Figure({ show }: { show: string; cycle: boolean }) {
  if (show === "file") {
    return (
      <div className="di-fig u-panel">
        <ul className="di-rows">
          <Row l="Film, in clear">{FILM}</Row>
          <Row l="Content key (secret)" secret>{CONTENT_KEY}</Row>
          <Row l="IV, 8 bytes">{IV}</Row>
          <Row l="Locked film">{FILM_CT}</Row>
          <Row l="Key ID (a label)">{KEY_ID}</Row>
        </ul>
        <p className="u-cap">The file on the CDN holds the last three rows. The key stays with the service. The key ID is only a name, so it can be public.</p>
      </div>
    )
  }
  const stage = show === "ask" ? "ask" : show === "license" ? "wrap" : show === "unwrap" ? "unwrap" : "show"
  const state = show === "play" ? { done: ORDER, current: null, failed: null } : loopState(stage)
  return (
    <div className="di-fig u-panel">
      <LoopFigure state={state} label={`The loop up to the step "${show}"`} />
      <div className="di-detail">
        {show === "ask" && <p className="u-cap">The request carries the key ID <span className="mono">{KEY_ID.slice(0, 8)}…</span>, who is asking (alice) and which device. The server checks the first two against its list of paid-for films and the third against its list of known devices.</p>}
        {show === "license" && (
          <ul className="di-rows">
            <Row l="Wrapped, 32 bytes" secret>{wrapped}</Row>
            <Row l="Inside it">content key (16 bytes) + last day {RENTAL_ENDS} (8 bytes) + an 8-byte check value</Row>
            <Row l="Locked with">alice-phone&apos;s device key, which the server keeps in its table and the phone keeps inside its CDM</Row>
          </ul>
        )}
        {show === "unwrap" && (
          <ul className="di-rows">
            <Row l="CDM unwraps" secret>{CONTENT_KEY}</Row>
            <Row l="Check">the 8-byte check value came out right, so the key and the end day are untouched; day 3 is before day {RENTAL_ENDS}</Row>
            <Row l="Other keys">bob-tv&apos;s key {DEVICES["bob-tv"].slice(0, 8)}… would fail the check</Row>
          </ul>
        )}
        {show === "play" && <p className="u-cap">The CDM decrypts the locked bytes with the content key. The screen shows <span className="mono">{FILM}</span>.</p>}
      </div>
    </div>
  )
}
export function DrmScrolly({ children }: { children: ReactNode }) { return <Scrolly Figure={Figure}>{children}</Scrolly> }
