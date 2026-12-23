"use client"
// Level 3: the listing on the step player, with a day you can change to see the CDM refuse.
import { useMemo, useState } from "react"
import type { CodeListing } from "@/lib/lesson-types"
import { CONTENT_KEY, DEVICES, FILM, FILM_CT, IV, KEY_ID, RENTAL_ENDS, cdmOpen, issue, printable, decryptFilm, payload, toHex } from "@/lib/drmintro"
import { StepPlayer, type PlayerStep } from "../step-player"
import "./drmintro.css"

const lic = issue({ user: "alice", device: "alice-phone", keyId: KEY_ID })
const license = lic.ok ? lic.license : { keyId: KEY_ID, wrapped: "" }

export function DrmStepper({ listings }: { listings: CodeListing[] }) {
  const [day, setDay] = useState(3)
  const steps: PlayerStep[] = useMemo(() => {
    const opened = cdmOpen(DEVICES["alice-phone"], license, day)
    return [
      {
        title: "Lock the film once",
        region: "film",
        figure: (
          <ul className="di-rows">
            <li><span className="di-l">film</span><span className="mono">{FILM}</span></li>
            <li><span className="di-l">key</span><span className="mono di-secret">{CONTENT_KEY}</span></li>
            <li><span className="di-l">counter block 0</span><span className="mono">{IV + "0000000000000000"}</span></li>
            <li><span className="di-l">locked</span><span className="mono">{FILM_CT}</span></li>
          </ul>
        ),
        text: <p>Counter mode turns each counter block into 16 bytes of stream with the content key, and XORs the film with that stream. The IV is 8 bytes written next to the file, then an 8-byte counter that starts at 0. Everyone who gets the file gets the same locked bytes.</p>,
      },
      {
        title: "The server checks, then wraps",
        region: "server",
        figure: (
          <ul className="di-rows">
            <li><span className="di-l">payload</span><span className="mono di-secret">{toHex(payload(CONTENT_KEY, RENTAL_ENDS))}</span></li>
            <li><span className="di-l">device key</span><span className="mono di-secret">{DEVICES["alice-phone"]}</span></li>
            <li><span className="di-l">license, 32 bytes</span><span className="mono">{license.wrapped}</span></li>
          </ul>
        ),
        text: <p>Alice has paid and her phone is in the table, so the server builds a 24-byte payload (the content key and the last day, {RENTAL_ENDS}) and wraps it with her phone&apos;s key. Two different devices get two different licenses for the same film. The server answers a stranger or an unknown device with a refusal and no bytes at all.</p>,
      },
      {
        title: "The CDM unwraps and checks the day",
        region: "cdm",
        figure: (
          <ul className="di-rows">
            <li><span className="di-l">today</span><span className="num">day {day}</span></li>
            <li><span className="di-l">license ends</span><span className="num">day {RENTAL_ENDS}</span></li>
            <li><span className="di-l">CDM says</span><span className="mono">{opened.ok ? "key released inside the CDM" : opened.reason}</span></li>
          </ul>
        ),
        text: <p>Unwrapping works out the 8-byte check value first, and fails if it is wrong. Then the CDM compares today with the last day. Move the day on this page: from day {RENTAL_ENDS + 1} on, it refuses.</p>,
      },
      {
        title: "Play",
        region: "play",
        figure: (
          <ul className="di-rows">
            <li><span className="di-l">screen</span><span className="mono">{opened.ok ? printable(decryptFilm(FILM_CT, opened.key)) : "(nothing)"}</span></li>
          </ul>
        ),
        text: <p>The loop is: ask, check, wrap, unwrap, check the rule, decrypt. {opened.ok ? "On this day the film plays." : "On this day the CDM refuses, so the screen stays empty."}</p>,
      },
      {
        title: "The limit: the device key is the whole secret",
        region: "limit",
        figure: (
          <ul className="di-rows">
            <li><span className="di-l">same call</span><span className="mono">unwrap(alice-phone key, license)</span></li>
            <li><span className="di-l">gives</span><span className="mono di-secret">{CONTENT_KEY}</span></li>
          </ul>
        ),
        text: <p>Anyone who holds the device key does exactly what the CDM does. The toy cannot stop that, because everything runs in one program. Real systems spend their effort on making that key hard to reach.</p>,
      },
    ]
  }, [day])
  return (
    <StepPlayer
      label="The toy DRM loop"
      listings={listings}
      steps={steps}
      checkedLabel="Run here in all five languages: the RFC 3394 test vector, the encrypted film, one license, a played film, four refusals, and the device-key limit"
      header={
        <div className="di-hdr">
          <label>Today is day {day}
            <input type="range" className="u-range" min={1} max={10} value={day} onChange={(e) => setDay(Number(e.target.value))} aria-label="Today, as a day number from 1 to 10" />
          </label>
          <button type="button" className="u-btn-quiet" onClick={() => setDay(3)}>Reset to day 3</button>
        </div>
      }
    />
  )
}
