// A toy license decision service for "Inside a license server": check a signed entitlement token, look up the rental,
// count streams, and say what policy the license would carry. The cryptography of the license itself (wrapping the key
// for one device) is the vendor's job and is not here. This is a toy of our own, not any real service's format.
// Numbers: HMAC-SHA-256 from lib/hmac.ts, checked against RFC 4231. Times are whole seconds, like Unix time.
import { hmacSha256, sameTag, toHex, fromText } from "./hmac.ts"

export const SECRET = "lighthouse-demo-secret" // shared by the service's backend and its license server
export const KEY_SD = "7c745cac571cf7d74128e25c83c9a84e" // Lighthouse, audio and standard definition (the running example)
export const KEY_HD = "5b1d8e47a0c3f6928d4e1b7a6c0f3592" // Lighthouse, high definition (made up, like the others)
export const KEY_HARBOUR = "c3a1f07e92b64d58a0e7314b9d26c8f5" // another film, with its own key

export const KEYS: Record<string, { film: string; track: string; hd: boolean }> = {
  [KEY_SD]: { film: "lighthouse", track: "audio+sd", hd: false },
  [KEY_HD]: { film: "lighthouse", track: "hd", hd: true },
  [KEY_HARBOUR]: { film: "harbour", track: "audio+sd", hd: false },
}
export const LEVEL: Record<string, string> = { // what each known device says it is: hardware-backed (L1) or software (L3)
  "alice-phone": "L1", "alice-tv": "L1", "alice-tablet": "L1", "alice-laptop": "L3", "alice-pc": "L3", "bob-tv": "L1",
  "dan-tablet": "L1", "carol-phone": "L1", "erin-phone": "L1", "mallory-pc": "L3",
}
export const T0 = 1798000000 // 23 December 2026, 04:26:40 UTC
export const START_WINDOW = 30 * 86400 // 30 days to press play
export const PLAY_WINDOW = 48 * 3600 // 48 hours once started
export const LICENSE_TTL = 6 * 3600 // one streaming license lasts at most 6 hours, then the player renews
export const STREAM_LIMIT = 4
export const SESSION_TIMEOUT = 120 // a stream with no heartbeat for 120 seconds stops counting

export const mac = (payload: string) => toHex(hmacSha256(fromText(SECRET), fromText(payload)))
export const mint = (user: string, kid: string, device: string, exp: number, jti: string) => {
  const p = [user, kid, device, exp, jti].join("|")
  return p + "." + mac(p)
}

export type Claims = { user: string; kid: string; device: string; exp: number; jti: string }
export function verify(token: string, now: number): { ok: true; c: Claims } | { ok: false; why: string } {
  const dot = token.lastIndexOf(".")
  const f = token.slice(0, dot).split("|")
  if (dot < 0 || f.length !== 5 || !/^\d+$/.test(f[3])) return { ok: false, why: "bad token" }
  if (!sameTag(fromText(token.slice(dot + 1)), fromText(mac(token.slice(0, dot))))) return { ok: false, why: "bad signature" }
  const c = { user: f[0], kid: f[1], device: f[2], exp: Number(f[3]), jti: f[4] }
  if (now >= c.exp) return { ok: false, why: "token expired" }
  return { ok: true, c }
}

export type Rental = { rentedAt: number; firstPlay: number | null }
export type State = { rentals: Record<string, Rental>; sessions: Record<string, number>; revoked: string[] }
export const freshState = (): State => ({
  rentals: {
    "alice|lighthouse": { rentedAt: T0 - 2 * 86400, firstPlay: null },
    "carol|lighthouse": { rentedAt: T0 - START_WINDOW, firstPlay: null }, // rented exactly 30 days ago
    "erin|lighthouse": { rentedAt: T0 - START_WINDOW + 1, firstPlay: null }, // one second less than 30 days ago
    "dan|lighthouse": { rentedAt: T0 - 10 * 86400, firstPlay: null },
  },
  sessions: {}, revoked: [],
})

export type Policy = { persistent: boolean; license: number; playback: number; keys: string[] }
export type Decision = { ok: true; policy: Policy } | { ok: false; why: string }
const no = (why: string): Decision => ({ ok: false, why })

/** The server's whole decision. Changes the state only when it says yes. */
export function decide(s: State, token: string, device: string, wanted: string[], now: number, offline = false): Decision {
  const v = verify(token, now)
  if (!v.ok) return no(v.why)
  const c = v.c
  if (s.revoked.includes(c.jti)) return no("token revoked")
  if (c.device !== device) return no("token is for another device")
  const film = KEYS[c.kid]?.film
  if (!film || wanted.length === 0 || wanted.some((k) => KEYS[k]?.film !== film)) return no("token is for another film")
  const level = LEVEL[device]
  if (!level) return no("unknown device")
  const r = s.rentals[c.user + "|" + film]
  if (!r) return no("not entitled")
  const playEnd = r.firstPlay === null ? 0 : r.firstPlay + PLAY_WINDOW
  if (r.firstPlay === null ? now >= r.rentedAt + START_WINDOW : now >= playEnd) return no("rental window over")
  const id = c.user + "|" + device
  const others = Object.keys(s.sessions).filter((k) => k.startsWith(c.user + "|") && k !== id && now - s.sessions[k] < SESSION_TIMEOUT)
  if (!offline && others.length >= STREAM_LIMIT) return no("too many streams")
  const granted = wanted.filter((k) => !KEYS[k].hd || level === "L1")
  let license: number, playback: number
  if (r.firstPlay === null && offline) { license = r.rentedAt + START_WINDOW - now; playback = PLAY_WINDOW } // clock starts at first play, on the device
  else {
    const left = (r.firstPlay ?? now) + PLAY_WINDOW - now // seconds of rental left
    license = offline ? left : Math.min(LICENSE_TTL, left) // a download must outlast the trip, a stream renews every few hours
    playback = license
  }
  if (!offline) { s.sessions[id] = now; r.firstPlay ??= now }
  return { ok: true, policy: { persistent: offline, license, playback, keys: granted } }
}

export const describe = (d: Decision) => d.ok
  ? `ok: license=${d.policy.license} playback=${d.policy.playback} persistent=${d.policy.persistent ? "yes" : "no"} keys=${d.policy.keys.map((k) => KEYS[k].track).join(",")}`
  : "refused: " + d.why

/** The story the lesson tells and the listing prints: [label, result] in order. */
export function run(): [string, string][] {
  const out: [string, string][] = []
  const s = freshState()
  const both = [KEY_SD, KEY_HD]
  const ask = (label: string, token: string, device: string, now: number, wanted = both, offline = false) =>
    out.push([label, describe(decide(s, token, device, wanted, now, offline))])
  const t = (user: string, device: string, now: number, jti: string, kid = KEY_SD) => mint(user, kid, device, now + 300, jti)
  out.push(["hmac test (RFC 4231 case 2)", toHex(hmacSha256(fromText("Jefe"), fromText("what do ya want for nothing?")))])
  ask("alice, phone, first play", t("alice", "alice-phone", T0, "a1"), "alice-phone", T0)
  ask("alice, laptop (software only)", t("alice", "alice-laptop", T0 + 10, "a2"), "alice-laptop", T0 + 10)
  ask("alice, tv", t("alice", "alice-tv", T0 + 20, "a3"), "alice-tv", T0 + 20)
  ask("alice, tablet", t("alice", "alice-tablet", T0 + 30, "a4"), "alice-tablet", T0 + 30)
  ask("alice, pc: the fifth stream", t("alice", "alice-pc", T0 + 40, "a5"), "alice-pc", T0 + 40)
  ask("fifth stream, phone 119 s old", t("alice", "alice-pc", T0 + 119, "a6"), "alice-pc", T0 + 119)
  ask("fifth stream, phone 120 s old", t("alice", "alice-pc", T0 + 120, "a7"), "alice-pc", T0 + 120)
  ask("alice, laptop renews", t("alice", "alice-laptop", T0 + 125, "a8"), "alice-laptop", T0 + 125)
  ask("alice, tv, offline copy", t("alice", "alice-tv", T0 + 130, "a9"), "alice-tv", T0 + 130, both, true)
  ask("dan, tablet, offline, not started", t("dan", "dan-tablet", T0, "d1"), "dan-tablet", T0, both, true)
  ask("carol, rented exactly 30 days ago", t("carol", "carol-phone", T0, "c1"), "carol-phone", T0)
  ask("erin, rented 30 days less 1 s", t("erin", "erin-phone", T0, "e1"), "erin-phone", T0)
  ask("tablet, token ends next second", mint("alice", KEY_SD, "alice-tablet", T0 + 400, "a10"), "alice-tablet", T0 + 399)
  ask("tablet, token ends this second", mint("alice", KEY_SD, "alice-tablet", T0 + 400, "a11"), "alice-tablet", T0 + 400)
  ask("token for Harbour, Lighthouse keys", t("alice", "alice-phone", T0 + 410, "a12", KEY_HARBOUR), "alice-phone", T0 + 410)
  const good = t("alice", "alice-phone", T0 + 420, "a13")
  ask("token edited to say mallory", good.replace("alice|", "mallory|"), "alice-phone", T0 + 420)
  ask("alice's phone token on her pc", good, "alice-pc", T0 + 420)
  const out1 = t("alice", "alice-phone", T0 + 430, "x9")
  ask("phone, before logging out", out1, "alice-phone", T0 + 430)
  s.revoked.push("x9") // alice logs out
  ask("same token, after logging out", out1, "alice-phone", T0 + 431)
  ask("signed token, user has no rental", t("mallory", "mallory-pc", T0 + 440, "m1"), "mallory-pc", T0 + 440)
  ask("signed token, unknown device", t("alice", "alice-fridge", T0 + 450, "a14"), "alice-fridge", T0 + 450)
  ask("phone, 1 s before the 48 h mark", t("alice", "alice-phone", T0 + PLAY_WINDOW - 1, "a15"), "alice-phone", T0 + PLAY_WINDOW - 1)
  ask("phone, at the 48 h mark", t("alice", "alice-phone", T0 + PLAY_WINDOW, "a16"), "alice-phone", T0 + PLAY_WINDOW)
  return out
}

// ---- Figures: the nine checks in the order decide() makes them, and what each refusal says. ----
export const CHECKS: { name: string; fails: string[] }[] = [
  { name: "Token is well formed and its signature matches", fails: ["bad token", "bad signature"] },
  { name: "Token has not expired", fails: ["token expired"] },
  { name: "Token was not cancelled at logout", fails: ["token revoked"] },
  { name: "Token is for this device", fails: ["token is for another device"] },
  { name: "Token is for this film", fails: ["token is for another film"] },
  { name: "The device is one the server knows", fails: ["unknown device"] },
  { name: "The viewer has a rental of this film", fails: ["not entitled"] },
  { name: "The rental window is still open", fails: ["rental window over"] },
  { name: "A stream slot is free", fails: ["too many streams"] },
]
export type Mark = "pass" | "fail" | "skip"
/** Which checks passed, which one stopped the request, and which were never reached. */
export function trace(d: Decision): Mark[] {
  const at = d.ok ? CHECKS.length : CHECKS.findIndex((c) => c.fails.includes(d.why))
  return CHECKS.map((_, i) => (i < at ? "pass" : i === at ? "fail" : "skip"))
}

export type Case = { id: string; name: string; blurb: string; token: string; device: string; go: () => Decision }
const one = (user: string, device: string, kid = KEY_SD) => mint(user, kid, device, T0 + 300, "lab")
const four = (s: State) => { for (const d of ["alice-phone", "alice-tv", "alice-tablet", "alice-laptop"]) s.sessions["alice|" + d] = T0 - 10 }
const C = (id: string, name: string, blurb: string, token: string, device: string, setup?: (s: State) => void, offline = false): Case => ({
  id, name, blurb, token, device,
  go: () => { const s = freshState(); setup?.(s); return decide(s, token, device, [KEY_SD, KEY_HD], T0, offline) },
})
export const CASES: Case[] = [
  C("phone", "Alice, on her phone", "A valid token, a rental she has not started, a phone with a hardware-backed decoder.", one("alice", "alice-phone"), "alice-phone"),
  C("laptop", "Alice, on a software-only laptop", "Everything is in order, but the laptop decodes in software.", one("alice", "alice-laptop"), "alice-laptop"),
  C("offline", "Dan, downloading for a flight", "Dan rented the film 10 days ago and has not pressed play. He asks for an offline license.", one("dan", "dan-tablet"), "dan-tablet", undefined, true),
  C("expired", "A token that has just run out", "The token ends at this very second, so it is already over.", mint("alice", KEY_SD, "alice-phone", T0, "lab"), "alice-phone"),
  C("film", "A token for Harbour, asking for Lighthouse", "The token is real, but it is for another film.", one("alice", "alice-phone", KEY_HARBOUR), "alice-phone"),
  C("edited", "A token with the name changed", "Someone swapped alice for mallory in the text and kept the old tag.", one("alice", "alice-phone").replace("alice|", "mallory|"), "alice-phone"),
  C("device", "Alice's phone token, used on her pc", "The token names her phone. A copy of it is sent from another machine.", one("alice", "alice-phone"), "alice-pc"),
  C("logout", "A token replayed after logout", "The token has not expired, but its owner logged out and the service cancelled it.", one("alice", "alice-phone"), "alice-phone", (s) => s.revoked.push("lab")),
  C("fifth", "Alice's fifth screen", "Her phone, tv, tablet and laptop are all streaming. The pc asks.", one("alice", "alice-pc"), "alice-pc", four),
  C("over", "Alice, 48 hours after her first play", "She started the film exactly 48 hours ago.", one("alice", "alice-phone"), "alice-phone", (s) => { s.rentals["alice|lighthouse"].firstPlay = T0 - PLAY_WINDOW }),
  C("carol", "Carol, 30 days after renting", "She never pressed play, and the 30 days ended this second.", one("carol", "carol-phone"), "carol-phone"),
]

// ---- Live streams: one key per period. ----
export const ROTATION = 600 // seconds per key in the toy (a service's choice)
/** Which key period a moment falls in, counting from 0 at the start of the stream. -1 before the stream starts. */
export const keyPeriod = (start: number, now: number, period: number): number => (now < start ? -1 : Math.floor((now - start) / period))
/** A made-up key ID for period i of a live channel: the first 16 bytes of an HMAC. */
export const liveKeyId = (i: number) => mac("harbour-live|" + i).slice(0, 32)

// ---- Revoking an entitlement: a license already issued keeps working until it ends. Minutes, for a film of `film` minutes. ----
export function revokeTail(licenseMin: number, atMin: number, film = 120): { keeps: number; requests: number } {
  const end = Math.min((Math.floor(atMin / licenseMin) + 1) * licenseMin, film)
  return { keeps: end - atMin, requests: Math.ceil(film / licenseMin) }
}

/** One request for the figures: a device asks at T0, with `since` seconds since Alice's first play (null: not started), and heartbeat ages for her other devices. */
export function scene(o: { device: string; since: number | null; ages?: Record<string, number> }): { token: string; d: Decision } {
  const s = freshState()
  s.rentals["alice|lighthouse"].firstPlay = o.since === null ? null : T0 - o.since
  for (const [d, age] of Object.entries(o.ages ?? {})) s.sessions["alice|" + d] = T0 - age
  const token = mint("alice", KEY_SD, o.device, T0 + 300, "demo")
  return { token, d: decide(s, token, o.device, [KEY_SD, KEY_HD], T0) }
}

/** Seconds as the biggest whole unit, for prose: 21600 -> "6 hours". */
export function span(s: number): string {
  const [n, u] = s % 86400 === 0 ? [s / 86400, "day"] : s % 3600 === 0 ? [s / 3600, "hour"] : s % 60 === 0 ? [s / 60, "minute"] : [s, "second"]
  return `${n} ${u}${n === 1 ? "" : "s"}`
}
