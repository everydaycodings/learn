"use client"
// Level 3: the listing on the step player, with two controls that change what the pc's request meets.
import { useMemo, useState } from "react"
import type { CodeListing } from "@/lib/lesson-types"
import { CHECKS, PLAY_WINDOW, SESSION_TIMEOUT, T0, scene, span, trace } from "@/lib/licserver"
import { StepPlayer, type PlayerStep } from "../step-player"
import { CheckList, Ticket } from "./parts"
import "./licserver.css"

const SINCE: [string, number | null][] = [["not started", null], ["1 hour ago", 3600], ["47 h 59 min 59 s ago", PLAY_WINDOW - 1], ["exactly 48 hours ago", PLAY_WINDOW]]
const AGES: [string, number][] = [["5 s ago", 5], ["119 s ago", SESSION_TIMEOUT - 1], ["120 s ago", SESSION_TIMEOUT]]

export function LicserverStepper({ listings }: { listings: CodeListing[] }) {
  const [si, setSi] = useState(0)
  const [ai, setAi] = useState(1)
  const steps: PlayerStep[] = useMemo(() => {
    const since = SINCE[si][1], age = AGES[ai][1]
    const r = scene({ device: "alice-pc", since, ages: { "alice-phone": age, "alice-tv": 20, "alice-tablet": 10, "alice-laptop": 5 } })
    const marks = trace(r.d)
    const dot = r.token.lastIndexOf(".")
    return [
      {
        title: "Check the token",
        region: "token",
        figure: (
          <ul className="ls-rows">
            <li><span className="ls-l">claims</span><span className="mono">{r.token.slice(0, dot)}</span></li>
            <li><span className="ls-l">tag</span><span className="mono ls-secret">{r.token.slice(dot + 1)}</span></li>
            <li><span className="ls-l">at second {T0}</span><span>{marks[0] === "pass" && marks[1] === "pass" ? "signature matches, token not expired" : "refused"}</span></li>
          </ul>
        ),
        text: <p>The tag is HMAC-SHA-256 of the claims, so the server works it out again from the text and compares the two in constant time. Then it reads <span className="mono">exp</span>: a token is good for the seconds before it, and at that second it is over.</p>,
      },
      {
        title: "Is the rental window open?",
        region: "rental",
        figure: (
          <ul className="ls-rows">
            <li><span className="ls-l">first play</span><span>{SINCE[si][0]}</span></li>
            <li><span className="ls-l">clock</span><span>{since === null ? "30 days from renting" : "48 hours from the first play"}</span></li>
            <li><span className="ls-l">window</span><span>{marks[7] === "pass" ? "open" : marks[7] === "fail" ? "over" : "not reached"}</span></li>
          </ul>
        ),
        text: <p>Before the first play the viewer has 30 days from renting. After it, 48 hours from the first play, whatever day it is. Change when she started and watch the window flip at exactly 48 hours.</p>,
      },
      {
        title: "Count the other screens",
        region: "streams",
        figure: (
          <ul className="ls-rows">
            <li><span className="ls-l">phone heartbeat</span><span>{AGES[ai][0]}</span></li>
            <li><span className="ls-l">tv, tablet, laptop</span><span>20 s, 10 s and 5 s ago</span></li>
            <li><span className="ls-l">slot for the pc</span><span>{marks[8] === "pass" ? "free" : marks[8] === "fail" ? "none free" : "not reached"}</span></li>
          </ul>
        ),
        text: <p>A screen counts while its last heartbeat is under 120 seconds old, so a phone that went quiet 120 seconds ago has already let go of its slot. The device that is asking never counts against itself.</p>,
      },
      {
        title: "All nine checks in order",
        region: "decide",
        figure: <CheckList marks={marks} title={`The pc asks (${CHECKS.length} checks)`} />,
        text: <p>The first failing check ends the request, and the server changes nothing when it refuses. The pc is a software-only machine, so the last lines also drop the hd key from what it may have.</p>,
      },
      {
        title: "Write the policy",
        region: "policy",
        figure: <Ticket d={r.d} />,
        text: <p>The license is the shorter of six hours and the rental left, so a stream renews every few hours and never outlives the rental. Only now does the server remember this stream, and start the 48 hours if this was the first play.{r.d.ok ? ` The license lasts ${span(r.d.policy.license)}.` : ""}</p>,
      },
    ]
  }, [si, ai])
  return (
    <StepPlayer
      label="Alice's pc asks for a license"
      listings={listings}
      steps={steps}
      checkedLabel="Output of all five listings compared against each other, and HMAC-SHA-256 against RFC 4231 test case 2."
      header={
        <div className="ls-ctl">
          <div className="u-field"><label htmlFor="ls-since">Alice first pressed play</label>
            <select id="ls-since" value={si} onChange={(e) => setSi(Number(e.target.value))}>{SINCE.map(([l], i) => <option key={l} value={i}>{l}</option>)}</select></div>
          <div className="u-field"><label htmlFor="ls-age">Her phone last sent a heartbeat</label>
            <select id="ls-age" value={ai} onChange={(e) => setAi(Number(e.target.value))}>{AGES.map(([l], i) => <option key={l} value={i}>{l}</option>)}</select></div>
        </div>
      }
    />
  )
}
