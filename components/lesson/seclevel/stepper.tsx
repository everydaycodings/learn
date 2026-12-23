"use client"
// Level 3: the listing on the step player, with one control for what the cable reports.
import { useMemo, useState } from "react"
import type { CodeListing } from "@/lib/lesson-types"
import { StepPlayer, type PlayerStep } from "../step-player"
import { HDCP_NAME, tracksFor } from "./policy"
import "./seclevel.css"

export function SeclevelStepper({ listings }: { listings: CodeListing[] }) {
  const [cable, setCable] = useState(2)
  const steps: PlayerStep[] = useMemo(() => {
    const got = tracksFor("L1", cable)
    return [
      {
        title: "The vendor signs a certificate",
        region: "certificate",
        figure: (
          <ul className="sl-rows">
            <li><span className="sl-l">model</span><span className="mono">phone-a1</span></li>
            <li><span className="sl-l">device ID</span><span className="mono">alice-01</span></li>
            <li><span className="sl-l">level</span><span className="mono">1</span></li>
            <li><span className="sl-l">vendor signature</span><span>over those 49 bytes with the device key, 64 more bytes</span></li>
          </ul>
        ),
        text: <p>The level character sits inside the bytes the vendor signs. Change it and the signature no longer matches. The certificate is 113 bytes.</p>,
      },
      {
        title: "The device signs a request",
        region: "request",
        figure: (
          <ul className="sl-rows">
            <li><span className="sl-l">key ID</span><span className="mono">7c745cac…a84e</span></li>
            <li><span className="sl-l">cable reports</span><span className="mono">{cable} (HDCP {HDCP_NAME[cable]})</span></li>
            <li><span className="sl-l">certificate</span><span>113 bytes</span></li>
            <li><span className="sl-l">device signature</span><span>64 bytes, 194 in all</span></li>
          </ul>
        ),
        text: <p>The request holds the key ID, one character for the cable, and the certificate. The device&apos;s own key signs all of it.</p>,
      },
      {
        title: "The server decides",
        region: "decide",
        figure: (
          <ul className="sl-rows">
            <li><span className="sl-l">level read from</span><span>the certificate, after the vendor check</span></li>
            <li><span className="sl-l">cable</span><span className="mono">HDCP {HDCP_NAME[cable]}</span></li>
            <li><span className="sl-l">tracks</span><span className="mono">{got.join(",")}</span></li>
          </ul>
        ),
        text: <p>Both signatures hold, nothing is revoked, so the server grants the tracks for level L1 on an HDCP {HDCP_NAME[cable]} cable: {got.join(", ")}.</p>,
      },
    ]
  }, [cable])
  return (
    <StepPlayer
      label="Level policy: certificate, request, decision"
      listings={listings}
      steps={steps}
      checkedLabel="Run in all five languages: the sixteen printed cases match, and a flipped byte anywhere in a request is refused (lib check)"
      header={
        <fieldset className="sl-opts">
          <legend>HDCP the cable reports (the phone is L1)</legend>
          <div className="sl-btns">
            {HDCP_NAME.map((n, i) => (
              <button key={n} type="button" className="u-btn-quiet" aria-pressed={cable === i} onClick={() => setCable(i)}>{i === 0 ? "None" : `HDCP ${n}`}</button>
            ))}
          </div>
        </fieldset>
      }
    />
  )
}
