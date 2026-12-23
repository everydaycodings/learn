// Push approval, and prompt bombing against it: prompts with and without number matching, a limit on prompts, expiry, single use and a report button.
// Time and random bytes are passed in, so every run prints the same lines. Node built-ins only.

const TTL = 60 // seconds a prompt can be answered
const GAP = 30 // the attacker logs in again every 30 seconds
const ALICE_GUESS = 42 // the number alice makes up when she has to type one
const BYTES = [37, 150, 88, 121, 9, 64, 173, 52, 110, 29, 143, 76] // one fixed random byte per prompt

// @step pick
const pickNumber = (b: number): number | null => (b < 180 ? 10 + (b % 90) : null) // @note 256 is not a multiple of 90, so bytes from 180 up are thrown away. Every number from 10 to 99 then has the same chance.
// @end

// @step server
type Prompt = { number: number; sentAt: number; status: "pending" | "approved" | "denied" | "reported" }
type Login = { sent: number; locked: boolean }

function sendPrompt(l: Login, now: number, byte: number, limit: number): { result: string; prompt?: Prompt } {
  if (l.locked) return { result: "locked" } // @note After alice reports a prompt, the server stops sending and asks for a password reset.
  if (limit > 0 && l.sent >= limit) return { result: "limited" } // @note The limit counts prompts since the last success. NIST SP 800-63B-4 says a verifier should have one.
  const number = pickNumber(byte)
  if (number === null) return { result: "need-another-byte" }
  l.sent++
  return { result: "sent", prompt: { number, sentAt: now, status: "pending" } }
}

function respond(l: Login, p: Prompt, action: "approve" | "deny" | "report", typed: number | null, now: number, matching: boolean): string {
  if (p.status !== "pending") return "used" // @note One answer per prompt.
  if (now - p.sentAt > TTL) { p.status = "denied"; return "expired" } // @note A prompt that sat for a minute is dead.
  if (action === "report") { p.status = "reported"; l.locked = true; return "reported" }
  if (action === "deny") { p.status = "denied"; return "denied" }
  if (matching && typed !== p.number) { p.status = "denied"; return "wrong-number" } // @note Without the number on the login screen, a tap proves nothing.
  p.status = "approved"
  l.sent = 0
  return "approved"
}
// @end

// @step demo
const show = (label: string, value: string) => console.log(`${label.padEnd(26)} : ${value}`)

function bombing(matching: boolean, limit: number, tapOn: number, relay: boolean): string {
  const l: Login = { sent: 0, locked: false }
  let refused = ""
  for (let n = 1; n <= BYTES.length; n++) {
    const now = (n - 1) * GAP
    const s = sendPrompt(l, now, BYTES[n - 1], limit)
    if (s.result !== "sent") return `blocked at prompt ${n}, alice's phone stayed quiet`
    if (n !== tapOn) continue // @note Alice ignores every prompt but one.
    const typed = matching ? (relay ? s.prompt!.number : ALICE_GUESS) : null // @note With a relay page the real number is shown to alice, so she can type it.
    const r = respond(l, s.prompt!, "approve", typed, now + 5, matching)
    if (r === "approved") return `signed in at prompt ${n} after ${now} s`
    refused = `; prompt ${n} ${r}: alice typed ${typed}, the number was ${s.prompt!.number}`
  }
  return `not signed in after ${BYTES.length} prompts${refused}`
}

show("no number matching", bombing(false, 0, 7, false))
show("number matching", bombing(true, 0, 7, false))
show("limit of 3 prompts", bombing(false, 3, 7, false))
show("limit of 8 prompts", bombing(false, 8, 7, false))
show("matching, fake page", bombing(true, 0, 7, true))

const l: Login = { sent: 0, locked: false }
const p = sendPrompt(l, 0, 37, 0).prompt!
show("approve after 90 s", respond(l, p, "approve", p.number, 90, true))
const q = sendPrompt(l, 100, 37, 0).prompt!
show("approve on time", respond(l, q, "approve", q.number, 110, true))
show("approve the same again", respond(l, q, "approve", q.number, 111, true))
show("byte 200", sendPrompt(l, 120, 200, 0).result)
const r = sendPrompt(l, 130, 150, 0).prompt!
show("alice reports it", respond(l, r, "report", null, 135, true))
show("next prompt", sendPrompt(l, 160, 88, 0).result)
// @end
