"use client"
// The figure for the ceremony scrolly. `show` is reg-0 to reg-3 (registration) or log-0 to log-3 (login). Each step adds items to the three lanes.
import type { ReactNode } from "react"
import { Scrolly } from "../scrolly"
import { CHALLENGE, CREDENTIAL_ID, NEW_COUNTER, ORIGIN, RP_ID, STORED_COUNTER, USER_HANDLE, b64url, play, toHex } from "@/lib/passkeys"
import "./passkeys.css"

type Item = { lane: 0 | 1 | 2; text: string; at: number; secret?: boolean }
const chal = b64url(CHALLENGE).slice(0, 12) + "…"
const sig = () => toHex(play("none").a.signature).slice(0, 12) + "…"
const items = (): Record<string, Item[]> => ({
  reg: [
    { lane: 0, at: 0, text: `challenge ${chal}, kept with this session` },
    { lane: 0, at: 0, text: `site ID ${RP_ID}, user handle ${toHex(USER_HANDLE).slice(0, 8)}…` },
    { lane: 1, at: 1, text: `page origin ${ORIGIN}: ${RP_ID} fits it` },
    { lane: 1, at: 1, text: "client data: type webauthn.create, challenge, origin" },
    { lane: 2, at: 2, text: `new key pair for ${RP_ID}, after a fingerprint, face or PIN check` },
    { lane: 2, at: 2, text: "private key, stays inside the device", secret: true },
    { lane: 1, at: 2, text: `credential ID ${toHex(CREDENTIAL_ID).slice(0, 8)}… and the public key go back` },
    { lane: 0, at: 3, text: `stored: credential ID, public key, counter ${0}, user handle` },
  ],
  log: [
    { lane: 0, at: 0, text: `new challenge ${chal}, single use, 2 minutes` },
    { lane: 1, at: 1, text: `origin ${ORIGIN}, site ID ${RP_ID}` },
    { lane: 1, at: 1, text: "client data: type webauthn.get, challenge, origin" },
    { lane: 2, at: 2, text: `finds the key for ${RP_ID} only; checks fingerprint, face or PIN` },
    { lane: 2, at: 2, text: `signs authenticator data + SHA-256(client data) → ${sig()}` },
    { lane: 2, at: 2, text: "private key, never sent", secret: true },
    { lane: 0, at: 3, text: `checks origin, challenge, site hash, flags, signature, counter ${NEW_COUNTER} > ${STORED_COUNTER}` },
  ],
})
const TITLES: Record<string, string> = { "reg-0": "Registration 1: the server asks", "reg-1": "Registration 2: the browser checks the name", "reg-2": "Registration 3: the device makes a key", "reg-3": "Registration 4: the server keeps the public half", "log-0": "Login 1: a fresh challenge", "log-1": "Login 2: the browser adds the real origin", "log-2": "Login 3: the device signs", "log-3": "Login 4: the server checks" }
const LANES = ["Server (relying party)", "Browser (client)", "Device (authenticator)"]

function CeremonyFigure({ show }: { show: string; cycle: boolean }): ReactNode {
  const [kind, n] = show.split("-")
  const step = +n
  const all = items()[kind].filter((i) => i.at <= step)
  return (
    <figure className="scr-f" role="group" aria-label={TITLES[show]}>
      <figcaption>{TITLES[show]}</figcaption>
      <div className="pk-lanes">
        {LANES.map((name, l) => {
          const mine = all.filter((i) => i.lane === l)
          return (
            <div key={name} className="pk-lane">
              <h4>{name}</h4>
              <ul>
                {mine.length ? mine.map((i) => <li key={i.text} className={`${i.at === step ? "is-new" : "is-old"}${i.secret ? " is-secret" : ""}`}>{i.text}</li>) : <li className="is-none">nothing yet</li>}
              </ul>
            </div>
          )
        })}
      </div>
    </figure>
  )
}

export function CeremonyScrolly({ children }: { children: ReactNode }) {
  return <Scrolly Figure={CeremonyFigure}>{children}</Scrolly>
}
