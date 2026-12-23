// Run: node lib/__checks__/licserver.check.ts
// HMAC-SHA-256 against RFC 4231 test cases 1 and 2 (opened at https://www.rfc-editor.org/rfc/rfc4231) and against Node's OpenSSL,
// then the toy decision service: boundaries, every refusal, and the same output as the TypeScript listing.
import assert from "node:assert/strict"
import { createHmac } from "node:crypto"
import { execFileSync } from "node:child_process"
import { fileURLToPath } from "node:url"
import { hmacSha256, toHex, fromText, fromHex } from "../hmac.ts"
import {
  CASES, CHECKS, ROTATION, keyPeriod, liveKeyId, revokeTail, scene, span, trace,
  KEY_HARBOUR, KEY_HD, KEY_SD, PLAY_WINDOW, START_WINDOW, T0, decide, describe, freshState, mac, mint, run, verify, SECRET,
} from "../licserver.ts"

// RFC 4231 section 4.2, test case 1: key is 20 bytes of 0x0b, data "Hi There"
assert.equal(toHex(hmacSha256(fromHex("0b".repeat(20)), fromText("Hi There"))), "b0344c61d8db38535ca8afceaf0bf12b881dc200c9833da726e9376c2e32cff7")
// test case 2: key "Jefe", data "what do ya want for nothing?"
assert.equal(toHex(hmacSha256(fromText("Jefe"), fromText("what do ya want for nothing?"))), "5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843")
// and the toy's mac agrees with OpenSSL for a token body
const body = "alice|" + KEY_SD + "|alice-phone|1798000300|a1"
assert.equal(mac(body), createHmac("sha256", SECRET).update(body).digest("hex"))

// tokens: exact expiry second, edits, junk
const tk = mint("alice", KEY_SD, "alice-phone", T0 + 100, "j1")
assert.equal(verify(tk, T0 + 99).ok, true)
assert.deepEqual(verify(tk, T0 + 100), { ok: false, why: "token expired" })
for (const junk of ["", ".", "a.b", "a|b|c|d|e", "a|b|c|x|e." + "0".repeat(64), tk.slice(0, -1), tk + "0", tk.replace("alice", "mallory"), tk.replace("|j1.", "|j2.")])
  assert.equal(verify(junk, T0).ok, false, "junk: " + junk)
assert.deepEqual(verify(tk.replace("|" + (T0 + 100) + "|", "|" + (T0 + 999) + "|"), T0), { ok: false, why: "bad signature" }, "an edited expiry breaks the signature")

// rental boundaries, on a fresh state each time
const T = (u: string, d: string, now: number, kid = KEY_SD) => mint(u, kid, d, now + 300, "j" + now)
const ask = (s = freshState(), u = "alice", d = "alice-phone", now = T0, offline = false, wanted = [KEY_SD, KEY_HD]) => describe(decide(s, T(u, d, now), d, wanted, now, offline))
assert.match(ask(), /^ok: license=21600 /)
const s1 = freshState(); ask(s1) // starts the 48 hours at T0
assert.match(ask(s1, "alice", "alice-phone", T0 + PLAY_WINDOW - 1), /^ok: license=1 playback=1 /)
assert.equal(ask(s1, "alice", "alice-phone", T0 + PLAY_WINDOW), "refused: rental window over")
assert.match(ask(freshState(), "erin", "erin-phone"), /^ok: /) // 30 days less one second after renting
assert.equal(ask(freshState(), "carol", "carol-phone"), "refused: rental window over") // exactly 30 days
assert.equal(START_WINDOW, 2592000)
assert.equal(PLAY_WINDOW, 172800)
// a streaming request starts the clock, an offline one does not
const s2 = freshState(); assert.match(ask(s2, "dan", "dan-tablet", T0, true), /license=1728000 playback=172800 persistent=yes/)
assert.equal(s2.rentals["dan|lighthouse"].firstPlay, null)
// stream limit: four others active refuse a fifth, the 120th second frees a slot, a renewal never counts against itself
const s3 = freshState()
for (const [i, d] of ["alice-phone", "alice-tv", "alice-tablet", "alice-laptop"].entries()) assert.match(ask(s3, "alice", d, T0 + 10 * i), /^ok/)
assert.equal(ask(s3, "alice", "alice-pc", T0 + 119), "refused: too many streams")
assert.match(ask(s3, "alice", "alice-pc", T0 + 120), /^ok/)
assert.match(ask(s3, "alice", "alice-tv", T0 + 125), /^ok/)
// HD only on hardware-backed devices
assert.match(ask(freshState(), "alice", "alice-laptop"), /keys=audio\+sd$/)
assert.match(ask(freshState(), "alice", "alice-phone"), /keys=audio\+sd,hd$/)
// a refused request changes nothing
const s4 = freshState(); ask(s4, "carol", "carol-phone"); assert.deepEqual(s4.sessions, {})
// wrong film, empty request, a key nobody knows
assert.equal(describe(decide(freshState(), T("alice", "alice-phone", T0, KEY_HARBOUR), "alice-phone", [KEY_SD], T0)), "refused: token is for another film")
assert.equal(describe(decide(freshState(), T("alice", "alice-phone", T0), "alice-phone", [], T0)), "refused: token is for another film")
assert.equal(describe(decide(freshState(), T("alice", "alice-phone", T0), "alice-phone", ["00".repeat(16)], T0)), "refused: token is for another film")

// the lab cases: each refusal stops at the check that names it, and the checks before it passed
const want: Record<string, string> = {
  phone: "ok", laptop: "ok", offline: "ok", expired: "refused: token expired", film: "refused: token is for another film",
  edited: "refused: bad signature", device: "refused: token is for another device", logout: "refused: token revoked",
  fifth: "refused: too many streams", over: "refused: rental window over", carol: "refused: rental window over",
}
for (const c of CASES) {
  const d = c.go(), m = trace(d)
  assert.equal(describe(d).slice(0, want[c.id].length), want[c.id], c.id)
  assert.equal(m.length, CHECKS.length)
  assert.equal(m.indexOf("fail"), d.ok ? -1 : m.findIndex((x) => x !== "pass"), c.id)
  assert.ok(m.every((x, i) => (i < m.indexOf("fail") || !m.includes("fail") ? x === "pass" : i === m.indexOf("fail") ? x === "fail" : x === "skip")), c.id)
}
// live keys: a new key every period, none before the start, distinct key IDs
assert.deepEqual([keyPeriod(T0, T0 - 1, ROTATION), keyPeriod(T0, T0, ROTATION), keyPeriod(T0, T0 + 599, ROTATION), keyPeriod(T0, T0 + 600, ROTATION)], [-1, 0, 0, 1])
assert.equal(new Set([0, 1, 2, 3].map(liveKeyId)).size, 4)
assert.match(liveKeyId(0), /^[0-9a-f]{32}$/)
// revoking: the license that was issued runs to its end
assert.deepEqual(revokeTail(15, 61), { keeps: 14, requests: 8 })
assert.deepEqual(revokeTail(5, 61), { keeps: 4, requests: 24 })
assert.deepEqual(revokeTail(60, 61), { keeps: 59, requests: 2 })
assert.deepEqual(revokeTail(360, 119), { keeps: 1, requests: 1 })
assert.deepEqual(revokeTail(2880, 61, 2880), { keeps: 2819, requests: 1 })
for (const L of [5, 15, 60, 360]) for (let m = 0; m < 120; m++) assert.ok(revokeTail(L, m).keeps >= 1 && revokeTail(L, m).keeps <= L)
// scene() and span() for the figures
assert.equal(describe(scene({ device: "alice-phone", since: PLAY_WINDOW - 1 }).d), "ok: license=1 playback=1 persistent=no keys=audio+sd,hd")
assert.equal(describe(scene({ device: "alice-phone", since: PLAY_WINDOW }).d), "refused: rental window over")
assert.equal(describe(scene({ device: "alice-pc", since: 3600, ages: { "alice-phone": 119, "alice-tv": 20, "alice-tablet": 10, "alice-laptop": 5 } }).d), "refused: too many streams")
assert.equal(describe(scene({ device: "alice-pc", since: 3600, ages: { "alice-phone": 120, "alice-tv": 20, "alice-tablet": 10, "alice-laptop": 5 } }).d).slice(0, 3), "ok:")
assert.deepEqual([span(21600), span(172800), span(1728000), span(1), span(90)], ["6 hours", "2 days", "20 days", "1 second", "90 seconds"])

// the story the lesson tells is the output of the TypeScript listing
const listing = fileURLToPath(new URL("../../content/lessons/computer-science/drm/license-flow/license-servers/code/license-decision.ts", import.meta.url))
const printed = execFileSync("node", [listing], { encoding: "utf8" }).trimEnd()
assert.equal(run().map(([a, b]) => a.padEnd(36) + ": " + b).join("\n"), printed)
console.log("licserver ok: " + run().length + " story lines")
