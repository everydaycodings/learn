"use client"
// Level 2 figure: the playback one call at a time, with the real bytes each call carries.
import type { ReactNode } from "react"
import { FLOW } from "@/lib/emeapi"
import { Scrolly } from "../scrolly"
import { Ladder, Payload } from "./ladder"
import { PAYLOAD, MIME, CLIP_BYTES } from "./data"
import "./ea.css"

const idx = (id: string) => FLOW.findIndex((s) => s.id === id)

function Mse() {
  return (
    <div className="ea-fig">
      <p className="ea-h">Before any key: the page feeds the video</p>
      <ul className="ea-mse" aria-label="How the page gives the video its data">
        <li>The page fetches a segment from cdn.example.com with <code>fetch</code>. It is encrypted, so it is unreadable to the page.</li>
        <li className="is-lock">Segment bytes, still locked ({CLIP_BYTES} bytes in the demo clip)</li>
        <li>The page hands them over: <code>sourceBuffer.appendBuffer(bytes)</code></li>
        <li className="is-open">The video element decodes them, once the CDM has a key</li>
      </ul>
      <p className="u-cap">The sourceBuffer was made with <code>mediaSource.addSourceBuffer(&apos;{MIME}&apos;)</code>. This is Media Source Extensions, MSE.</p>
    </div>
  )
}

function Figure({ show }: { show: string; cycle: boolean }) {
  if (show === "mse") return <Mse />
  const i = idx(show)
  const p = PAYLOAD[FLOW[i].id]
  return (
    <div className="ea-fig">
      <Ladder at={i} compact />
      <Payload title={p.title} body={p.body} />
    </div>
  )
}

export function EmeapiScrolly({ children }: { children: ReactNode }) { return <Scrolly Figure={Figure}>{children}</Scrolly> }
