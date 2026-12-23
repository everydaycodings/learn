// A refresh token store with three behaviours: no rotation, rotation only, and rotation with reuse detection. Node built-ins only.
import { createHash } from "node:crypto"

type Mode = "none" | "rotate" | "detect"
type Rec = { family: number; used: boolean; expires: number }
type Store = { mode: Mode; tokens: Map<string, Rec>; revoked: Set<number>; count: number; families: number }

const DAY = 86400
const LIFETIME = 30 * DAY // a refresh token works for thirty days from the moment it is made
const sha = (text: string) => createHash("sha256").update(text).digest("hex")
const mint = (n: number) => "rt_" + sha(`demo-refresh-${n}`).slice(0, 32) // @note Demo only: a counter makes the output repeatable. A real server draws 32 bytes from its secure random generator.

// @step store
const newStore = (mode: Mode): Store => ({ mode, tokens: new Map(), revoked: new Set(), count: 0, families: 0 })

function add(store: Store, family: number, now: number): string {
  const token = mint(++store.count)
  store.tokens.set(sha(token), { family, used: false, expires: now + LIFETIME }) // @note Only the hash is stored. A stolen database does not hand out working tokens.
  return token
}

const login = (store: Store, now: number) => add(store, ++store.families, now) // @note Each sign-in starts a new family. Every token made by rotating it belongs to the same family.
// @end

// @step rotate
function decide(rec: Rec | undefined, revoked: boolean, now: number): string {
  if (!rec) return "unknown"
  if (revoked) return "revoked"
  if (now >= rec.expires) return "expired"
  return rec.used ? "reuse" : "ok" // @note A token already traded in should never come back. If it does, two parties hold a copy.
}

function refresh(store: Store, token: string, now: number): [string, string | null] {
  const rec = store.tokens.get(sha(token))
  const d = decide(rec, rec ? store.revoked.has(rec.family) : false, now)
  if (d === "unknown") return ["unknown token", null]
  if (d === "revoked") return ["family revoked", null]
  if (d === "expired") return ["expired", null]
  if (d === "reuse") {
    if (store.mode !== "detect") return ["refused: used before", null]
    store.revoked.add(rec!.family) // @note The server cannot tell who is who. It kills the whole family, so the thief's newest token dies too. Alice signs in again.
    return ["reuse: family revoked", null]
  }
  if (store.mode === "none") return ["ok", token] // @note Without rotation the same token works again and again until it expires.
  rec!.used = true // @note Rotation: the old token is retired the moment it is traded in...
  return ["ok", add(store, rec!.family, now)] // @note ...and the answer carries a new one in the same family.
}
// @end

// @step demo
function story(title: string, mode: Mode) {
  console.log(title)
  const s = newStore(mode)
  const first = login(s, 0) // @note Alice signs in at second 0 and gets the first refresh token.
  let alice = first
  let thief = first // @note A copy leaks at second 100: from here two parties hold the same token.
  const step = (who: "alice" | "attacker", label: string, at: number) => {
    const [status, next] = refresh(s, who === "alice" ? alice : thief, at)
    if (next) { if (who === "alice") alice = next; else thief = next }
    console.log(`${label.padEnd(20)}: ${status}`)
  }
  step("attacker", "attacker, minute 3", 200)
  step("alice", "alice, hour 1", 3600)
  step("attacker", "attacker, day 10", 10 * DAY)
  step("attacker", "attacker, day 29", 29 * DAY)
  step("attacker", "attacker, day 45", 45 * DAY)
  step("attacker", "attacker, day 70", 70 * DAY)
}

console.log(`stored for token 1  : ${sha(mint(1)).slice(0, 16)}...`)
story("no rotation", "none")
story("rotation only", "rotate")
story("rotation and reuse detection", "detect")
// @end
