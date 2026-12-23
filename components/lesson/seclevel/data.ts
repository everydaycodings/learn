// Numbers for the figures. The check (lib/__checks__/seclevel.check.ts) compares each `honest` line with the real toy server's output.
import { HDCP_NAME, tracksFor } from "./policy.ts"

export type Scenario = {
  id: string
  label: string
  certLevel: "L1" | "L3" // the level written in the certificate as it arrives
  claim: "L1" | null // a level the page writes beside the request
  edited: boolean // the certificate's level character was changed after the vendor signed it
  revoked: boolean
  hdcp: number
  honest: string // what the signature-checking server answers
  line: number // index in the listing's output
}

export const SCENARIOS: Scenario[] = [
  { id: "plain", label: "Laptop, honest request", certLevel: "L3", claim: null, edited: false, revoked: false, hdcp: 3, honest: "ok: level=L3 hdcp=2.3 tracks=sd", line: 4 },
  { id: "claim", label: "Laptop, the page claims level=L1", certLevel: "L3", claim: "L1", edited: false, revoked: false, hdcp: 3, honest: "ok: level=L3 hdcp=2.3 tracks=sd", line: 5 },
  { id: "edit", label: "Laptop certificate, level edited from 3 to 1", certLevel: "L1", claim: null, edited: true, revoked: false, hdcp: 3, honest: "refused: certificate not signed by the vendor", line: 6 },
  { id: "model", label: "TV of a revoked model", certLevel: "L1", claim: null, edited: false, revoked: true, hdcp: 2, honest: "refused: model revoked", line: 9 },
]

// A server that believes what arrives: the page's claim if there is one, else the level written in the certificate, with no signature check.
export function naive(s: Scenario): string {
  if (s.revoked) return "refused: model revoked"
  const level = s.claim ?? s.certLevel
  return `ok: level=${level} hdcp=${HDCP_NAME[s.hdcp]} tracks=${tracksFor(level, s.hdcp).join(",")}`
}
