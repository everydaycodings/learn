// A toy license decision service: check a signed entitlement token, look up the rental, count streams, and print the policy
// a license would carry. Wrapping the key for the device is the DRM vendor's job and is not here. A toy of our own.
import { createHmac, timingSafeEqual } from "node:crypto"

const SECRET = "lighthouse-demo-secret" // shared by the service's backend and its license server
const KEY_SD = "7c745cac571cf7d74128e25c83c9a84e" // Lighthouse, audio and standard definition
const KEY_HD = "5b1d8e47a0c3f6928d4e1b7a6c0f3592" // Lighthouse, high definition
const KEY_HARBOUR = "c3a1f07e92b64d58a0e7314b9d26c8f5" // another film
const FILM: Record<string, string> = { [KEY_SD]: "lighthouse", [KEY_HD]: "lighthouse", [KEY_HARBOUR]: "harbour" }
const TRACK: Record<string, string> = { [KEY_SD]: "audio+sd", [KEY_HD]: "hd", [KEY_HARBOUR]: "audio+sd" }
const LEVEL: Record<string, string> = { // L1: keys and decoding in hardware. L3: software only.
  "alice-phone": "L1", "alice-tv": "L1", "alice-tablet": "L1", "alice-laptop": "L3", "alice-pc": "L3", "bob-tv": "L1",
  "dan-tablet": "L1", "carol-phone": "L1", "erin-phone": "L1", "mallory-pc": "L3",
}
const T0 = 1798000000 // 23 December 2026, 04:26:40 UTC
const START_WINDOW = 30 * 86400 // 30 days to press play
const PLAY_WINDOW = 48 * 3600 // 48 hours once started
const LICENSE_TTL = 6 * 3600 // a streaming license lasts at most 6 hours, then the player renews
const STREAM_LIMIT = 4
const SESSION_TIMEOUT = 120 // seconds without a heartbeat before a stream stops counting

// @step token
const mac = (payload: string) => createHmac("sha256", SECRET).update(payload).digest("hex") // @note HMAC-SHA-256 over the text of the claims. Only the backend and the license server know the secret.
const mint = (user: string, kid: string, device: string, exp: number, jti: string) => {
  const p = [user, kid, device, exp, jti].join("|") // @note The claims: who, which film (by its key ID), which device, when it stops, and a unique token ID.
  return p + "." + mac(p)
}
function verify(token: string, now: number): [string[] | null, string] {
  const dot = token.lastIndexOf(".")
  const f = token.slice(0, dot).split("|")
  if (dot < 0 || f.length !== 5 || !/^\d+$/.test(f[3])) return [null, "bad token"]
  const want = Buffer.from(mac(token.slice(0, dot)))
  const got = Buffer.from(token.slice(dot + 1))
  if (want.length !== got.length || !timingSafeEqual(want, got)) return [null, "bad signature"] // @note Constant-time comparison, after a length check because timingSafeEqual throws on unequal lengths.
  if (now >= Number(f[3])) return [null, "token expired"] // @note The token is valid for the seconds before exp. At exp it is already over.
  return [f, ""]
}
// @end

const rentals: Record<string, [number, number | null]> = { // user|film -> [rented at, first play]
  "alice|lighthouse": [T0 - 2 * 86400, null],
  "carol|lighthouse": [T0 - START_WINDOW, null],
  "erin|lighthouse": [T0 - START_WINDOW + 1, null],
  "dan|lighthouse": [T0 - 10 * 86400, null],
}
const sessions: Record<string, number> = {} // user|device -> last heartbeat
const revoked = new Set<string>() // token IDs of users who logged out

// @step rental
function rentalOpen(r: [number, number | null], now: number): boolean {
  if (r[1] === null) return now < r[0] + START_WINDOW // @note Not started yet: 30 days from renting. At the 30-day second it is over.
  return now < r[1] + PLAY_WINDOW // @note Started: 48 hours from the first play. The clock does not stop when the film is paused.
}
// @end

// @step streams
function streamsInUse(user: string, device: string, now: number): number {
  return Object.keys(sessions).filter((k) => k.startsWith(user + "|") && k !== user + "|" + device && now - sessions[k] < SESSION_TIMEOUT).length // @note Only streams with a recent heartbeat count, and the asking device never counts against itself, so a renewal is not a new stream.
}
// @end

// @step decide
function decide(token: string, device: string, wanted: string[], now: number, offline = false): string {
  const [f, why] = verify(token, now)
  if (!f) return "refused: " + why
  const [user, kid, , , jti] = f
  if (revoked.has(jti)) return "refused: token revoked" // @note A blacklist of logged-out token IDs. Short expiry does most of the work; this covers the minutes left.
  if (f[2] !== device) return "refused: token is for another device" // @note The token names a device, so a stolen token does not work on another one.
  const film = FILM[kid]
  if (!film || wanted.length === 0 || wanted.some((k) => FILM[k] !== film)) return "refused: token is for another film"
  const level = LEVEL[device]
  if (!level) return "refused: unknown device"
  const r = rentals[user + "|" + film]
  if (!r) return "refused: not entitled" // @note Entitlement comes from the service's own records, not from the token alone.
  if (!rentalOpen(r, now)) return "refused: rental window over"
  if (!offline && streamsInUse(user, device, now) >= STREAM_LIMIT) return "refused: too many streams"
  const keys = wanted.filter((k) => k !== KEY_HD || level === "L1") // @note High definition only for hardware-backed devices. A software device still gets the other key.
  // @end
  // @step policy
  const left = (r[1] ?? now) + PLAY_WINDOW - now // @note Seconds of rental left. If the film has not started, a streaming license starts the 48 hours now.
  const license = offline && r[1] === null ? r[0] + START_WINDOW - now : offline ? left : Math.min(LICENSE_TTL, left) // @note A download must outlast the trip, a stream renews every few hours. The last license is cut to the seconds left.
  const playback = offline && r[1] === null ? PLAY_WINDOW : license // @note An offline license that has not started gives the player 48 hours from its first play, counted on the device.
  if (!offline) { sessions[user + "|" + device] = now; r[1] ??= now } // @note Only a successful streaming request records a stream and starts the rental clock.
  return `ok: license=${license} playback=${playback} persistent=${offline ? "yes" : "no"} keys=${keys.map((k) => TRACK[k]).join(",")}`
}
// @end

const show = (label: string, text: string) => console.log(label.padEnd(36) + ": " + text)
const both = [KEY_SD, KEY_HD]
const ask = (label: string, token: string, device: string, now: number, wanted = both, offline = false) => show(label, decide(token, device, wanted, now, offline))
const t = (user: string, device: string, now: number, jti: string, kid = KEY_SD) => mint(user, kid, device, now + 300, jti)

show("hmac test (RFC 4231 case 2)", createHmac("sha256", "Jefe").update("what do ya want for nothing?").digest("hex"))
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
revoked.add("x9") // alice logs out
ask("same token, after logging out", out1, "alice-phone", T0 + 431)
ask("signed token, user has no rental", t("mallory", "mallory-pc", T0 + 440, "m1"), "mallory-pc", T0 + 440)
ask("signed token, unknown device", t("alice", "alice-fridge", T0 + 450, "a14"), "alice-fridge", T0 + 450)
ask("phone, 1 s before the 48 h mark", t("alice", "alice-phone", T0 + PLAY_WINDOW - 1, "a15"), "alice-phone", T0 + PLAY_WINDOW - 1)
ask("phone, at the 48 h mark", t("alice", "alice-phone", T0 + PLAY_WINDOW, "a16"), "alice-phone", T0 + PLAY_WINDOW)
