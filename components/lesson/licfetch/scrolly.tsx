"use client"
// Level 2: the exchange in six steps, with the real bytes of Alice's request and response.
import type { ReactNode } from "react"
import { Scrolly } from "../scrolly"
import { data } from "./data"
import { FlowFigure } from "./flow"
import { CDM_CHECKS, CheckRows, FieldList, SERVER_CHECKS } from "./parts"
import "./licfetch.css"

const short = (h: string) => h.slice(0, 16) + "…"

function Panel({ children, note }: { children: ReactNode; note: ReactNode }) {
  return <div className="lf-fig">{children}<p className="u-cap">{note}</p></div>
}

function Figure({ show }: { show: string; cycle: boolean }) {
  if (show === "request") {
    return (
      <Panel note="Alice's request, field by field. All of it can be read by the license server. None of it is secret: the nonce is only fresh, and the signature only proves who wrote the request.">
        <FieldList kind="request" />
      </Panel>
    )
  }
  if (show === "chain") {
    return (
      <Panel note="Two signatures link the request to a name the server trusts. The vendor signs the certificate, and the device signs the request with the key inside that certificate.">
        <ol className="lf-chain">
          <li><b>The vendor&apos;s public key</b><span className="mono">{short(data.vendorKey)}</span><span className="u-cap">Built into the license server. Everything else is checked against it.</span></li>
          <li className="lf-link" aria-hidden>vendor signs ↓</li>
          <li><b>Certificate of {data.deviceId}</b><span className="mono">signing key {short(data.signKey)}</span><span className="mono">encryption key {short(data.encKey)}</span><span className="u-cap">Sent with every request. 136 bytes.</span></li>
          <li className="lf-link" aria-hidden>device signs ↓</li>
          <li><b>The request</b><span className="mono">key ID, nonce, certificate</span><span className="u-cap">The signature at its end, 64 bytes, is checked with the signing key above.</span></li>
        </ol>
      </Panel>
    )
  }
  if (show === "checks") {
    return (
      <Panel note="The server runs these in this order and stops at the first failure. A check that passes tells the next one nothing, so each stops a different thing.">
        <CheckRows rows={SERVER_CHECKS} />
      </Panel>
    )
  }
  if (show === "response") {
    return (
      <Panel note="The response repeats the request's nonce, carries a one-time public key, and holds the license sealed inside 52 bytes: 36 bytes of license and a 16-byte tag. The server signs all of it.">
        <FieldList kind="response" />
        <ol className="lf-sealed" aria-label="Inside the sealed license">
          <li><span>key ID</span><span className="num">16 bytes</span></li>
          <li><span>content key</span><span className="num">16 bytes</span></li>
          <li><span>policy: last day</span><span className="num">4 bytes</span></li>
          <li><span>tag that proves nothing was changed</span><span className="num">16 bytes</span></li>
        </ol>
      </Panel>
    )
  }
  if (show === "open") {
    return (
      <Panel note="Four checks inside the CDM, in this order. Only after all of them does the key exist anywhere, and it exists only inside the CDM.">
        <CheckRows rows={CDM_CHECKS} />
      </Panel>
    )
  }
  return (
    <Panel note="The whole path. The page and the backend only ever carry sealed bytes. The vendor and the license server are the parties that need to be trusted, and the page is not one of them.">
      <FlowFigure stage={7} />
    </Panel>
  )
}

export function LicfetchScrolly({ children }: { children: ReactNode }) {
  return <Scrolly Figure={Figure}>{children}</Scrolly>
}
