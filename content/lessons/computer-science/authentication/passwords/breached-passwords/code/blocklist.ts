import { createHash } from "node:crypto"

// The sample replies: made up for this lesson, except the hashes of the passwords. No network is used.
const REPLIES: Record<string, string[]> = {
  D8EEF: ["147C2AB7E84CAE79E55F640EBF03967CAEF:267", "14D78FED1F8A4DF7EF51ABBB23FBE05F71D:157", "6A1CF7FC98B6A3ACD88752500E445782DEE:101", "DAAFBF599660D547AAF18A1E63878F3F310:153", "FFED2FDCB289F5C47C23897FC4F3A2DAA88:305"],
  ABF7A: ["197791584EB54F129780E14BF11DC8FA498:190", "217671F6659229FB758736BB5BBD5B1CBB9:353", "AD6438836DBE526AA231ABDE2D0EEF74D42:4200", "BC73F31CD3A6872C4E515E3C89182E17579:219", "F5D2A055E67779D759EB56610B5BE612E69:289"],
  E7D32: ["062C6801B10BE28214812E8C6711D613C91:331", "206A4F29115ADAB6F9F26A934A9AD67DF85:267", "71C78C6F2795062AF5427EC61B2E0C53C75:310", "B5D5E17AE90FDC2D206259F87278A918251:249", "C262D183CCA230C4D2EA05F34D21923A792:133"],
}
const LOCAL = ["password", "123456", "qwerty", "letmein", "iloveyou", "admin", "welcome"]
const MIN_LEN = 15
const MAX_LEN = 128

type Fetch = (prefix: string) => string | null

const serviceUp: Fetch = (prefix) => (REPLIES[prefix] ?? []).join("\r\n")
const serviceDown: Fetch = () => null // a timeout, a 503, a dropped connection

const sha1Hex = (password: string) => createHash("sha1").update(password, "utf8").digest("hex").toUpperCase()

function countIn(body: string, suffix: string): number {
  for (const raw of body.split(/\r?\n/)) {
    const [s, c] = raw.trim().split(":")
    if (s.toUpperCase() === suffix && /^[0-9]+$/.test(c ?? "")) return Number(c)
  }
  return 0
}

const usable = (body: string | null): body is string => body !== null && body.split(/\r?\n/).some((l) => l.split(":")[0].trim().length === 35)

// @step normalise
function localKeys(password: string): string[] {
  const low = password.toLowerCase() // @note Real code normalises to Unicode NFC first. The listing uses ASCII, so only the case is folded.
  let stripped = low
  while (stripped.length > 0 && !(stripped.at(-1)! >= "a" && stripped.at(-1)! <= "z")) {
    stripped = stripped.slice(0, -1) // @note Password123! meets "password": the digits and symbols at the end are dropped for this list only.
  }
  return [low, stripped]
}
// @end

// @step local
function localHit(password: string, context: string[]): string {
  for (const key of localKeys(password)) {
    if (key && (LOCAL.includes(key) || context.includes(key))) return "local list: " + key
  }
  return ""
}
// @end

// @step remote
function breachCount(password: string, fetch: Fetch): number | null {
  const h = sha1Hex(password)
  const body = fetch(h.slice(0, 5))
  if (!usable(body)) return null // @note A timeout, an error, or a 200 with nothing in it is "unknown", never "not breached".
  return countIn(body, h.slice(5))
}
// @end

// @step decide
function decide(event: "signup" | "login", count: number | null, privileged = false): string {
  if (count === null) {
    if (event === "login") return "sign in"
    return privileged ? "refuse for now: check unavailable" : "accept, check again later"
  }
  if (count > 0) return event === "signup" ? "refuse: choose another" : "sign in, then ask for a new password"
  return event === "signup" ? "accept" : "sign in"
}

function screen(password: string, context: string[], fetch: Fetch, privileged = false): [string, string] {
  const n = password.length
  if (n < MIN_LEN) return ["refuse", `too short: ${n} of at least ${MIN_LEN}`]
  if (n > MAX_LEN) return ["refuse", `too long: ${n} of at most ${MAX_LEN}`]
  const hit = localHit(password, context)
  if (hit) return ["refuse", hit]
  const count = breachCount(password, fetch)
  const why = count === null ? "range check unavailable" : count > 0 ? `seen ${count} times in breaches` : "not in the reply"
  return [decide("signup", count, privileged), why]
}
// @end

const CTX = ["alice", "example", "alice@example"]
function show(label: string, password: string, fetch: Fetch, privileged = false) {
  const [verdict, why] = screen(password, CTX, fetch, privileged)
  console.log(`  ${label.padEnd(30)}${verdict} (${why})`)
}

console.log("sign-up, service up")
show("violet-teapot-marsh-47", "violet-teapot-marsh-47", serviceUp)
show("correct horse battery staple", "correct horse battery staple", serviceUp)
show("Password1234567", "Password1234567", serviceUp)
show("Alice20242024202", "Alice20242024202", serviceUp)
show("short", "short", serviceUp)
console.log("sign-up, service down")
show("violet-teapot-marsh-47", "violet-teapot-marsh-47", serviceDown)
show("same, admin account", "violet-teapot-marsh-47", serviceDown, true)
show("Password1234567", "Password1234567", serviceDown)
console.log("login, password checked again")
for (const [label, count] of [["sunshine1234567, seen", breachCount("sunshine1234567", serviceUp)], ["violet-teapot-marsh-47", breachCount("violet-teapot-marsh-47", serviceUp)], ["service down", null]] as [string, number | null][]) {
  console.log(`  ${label.padEnd(30)}${decide("login", count)}`)
}
console.log("empty 200 reply counted as: " + (breachCount("violet-teapot-marsh-47", () => "") === null ? "unknown" : "clean"))
console.log(`bucket at 800,000,000 passwords: ${(800000000 / 16 ** 5).toFixed(1)} hashes share a 5-character prefix`)
