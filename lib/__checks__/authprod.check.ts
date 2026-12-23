// Checks lib/authprod.ts. Pure logic is compared with a second, plainly written version or with hand-worked values.
// Every checklist line is also compared with the real test files in examples/auth-e2e: a test named there must exist.
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { ALERT_ROWS, ALICE_IP, ATTACKER, CAP, CHECKLIST, DELAYS, GOOD_ENV, GROUPS, INCIDENTS, KNOBS, LAB, LONDON, PARIS, SYDNEY, TRUSTED, clientIp, delayFor, distanceKm, guessesThrough, impossibleTravel, inRange, labWorking, problems, redact, RESET_MAIL_LINE, stuffing } from "../authprod.ts"

// the header chain: each case is worked by hand
assert.ok(inRange("10.0.0.5", "10.0.0.0/8") && !inRange("11.0.0.5", "10.0.0.0/8") && inRange("10.0.0.5", "10.0.0.5") && !inRange("10.0.0.6", "10.0.0.5"))
assert.ok(!inRange("10.0.0.999", "10.0.0.0/8"), "not an address")
const chain: [string, string, string][] = [
  ["203.0.113.7", "10.0.0.5", "203.0.113.7"], // one proxy
  ["9.9.9.9, 203.0.113.7", "10.0.0.5", "203.0.113.7"], // the left end is the client's writing
  ["203.0.113.7, 10.0.0.9", "10.0.0.5", "203.0.113.7"], // two of our proxies
  ["9.9.9.9", "203.0.113.99", "203.0.113.99"], // direct connection: header ignored
  ["", "10.0.0.5", "10.0.0.5"],
  ["not-an-ip", "10.0.0.5", "10.0.0.5"],
  ["9.9.9.9, junk, 203.0.113.7", "10.0.0.5", "203.0.113.7"],
  ["203.0.113.7, junk", "10.0.0.5", "10.0.0.5"],
  ["10.1.1.1", "10.0.0.5", "10.1.1.1"], // every hop is ours
]
for (const [h, p, want] of chain) assert.equal(clientIp(h, p, TRUSTED), want, `${h} via ${p}`)

// the delay: 0 for four, then 1, 2, 4 ... capped at fifteen minutes (900 seconds)
assert.deepEqual([0, 4, 5, 6, 7, 8, 14, 15, 40].map(delayFor), [0, 0, 1, 2, 4, 8, 512, 900, 900])
assert.equal(CAP, 900)
assert.deepEqual(DELAYS.map((d) => d.wait), [0, 0, 0, 0, 1, 2, 4, 8, 16, 32, 64, 128])
assert.equal(2 ** 9, 512, "the 14th failure waits 2 to the 9th power seconds, which is under the cap")
assert.equal(guessesThrough("anyone", 14), 14)
assert.equal(guessesThrough("proxy", 14), 5)
assert.equal(guessesThrough("proxy", 3), 3)
assert.equal(ATTACKER, "203.0.113.7")
assert.equal(ALICE_IP, "198.51.100.4")

// the same figures that examples/auth-e2e/node/test/prodlimits.test.ts asserts against the real library
const node = (set: string) => readFileSync(`examples/auth-e2e/node/test/${set}.test.ts`, "utf8")
const py = (set: string) => readFileSync(`examples/auth-e2e/python/tests/test_${set}.py`, "utf8")
assert.ok(node("prodlimits").includes("fourteen wrong guesses, none limited") && node("prodlimits").includes("i < 14"))
assert.ok(node("prodlimits").includes("[401, 401, 401, 401, 401, 429, 429]"))

// distance: one degree of latitude on a sphere of radius 6371 km is 6371 * pi / 180 km
const degree = (6371 * Math.PI) / 180
assert.ok(Math.abs(distanceKm({ lat: 0, lon: 0, at: 0 }, { lat: 1, lon: 0, at: 0 }) - degree) < 1e-9)
assert.ok(Math.abs(distanceKm({ lat: 0, lon: 0, at: 0 }, { lat: 0, lon: 180, at: 0 }) - Math.PI * 6371) < 1e-6, "half the way round")
assert.equal(Math.round(distanceKm(LONDON, SYDNEY)), 16994)
assert.equal(Math.round(distanceKm(LONDON, PARIS)), 344)
assert.ok(node("prodaudit").includes("16994") && py("prodaudit").includes("16994") && node("prodaudit").includes("344"))
assert.ok(impossibleTravel(LONDON, SYDNEY) && !impossibleTravel(LONDON, PARIS))
assert.equal(Math.round(distanceKm(LONDON, SYDNEY) / 2), 8497, "km per hour in two hours")

// the validator
assert.deepEqual(problems(GOOD_ENV), [])
for (const k of KNOBS) {
  const found = problems({ ...GOOD_ENV, [k.env]: k.unsafe })
  assert.equal(found.length, 1, `${k.id}: ${JSON.stringify(found)}`)
  assert.ok(found[0].startsWith(`${k.id}:`), found[0])
}
assert.equal(problems({ ...GOOD_ENV, BETTER_AUTH_SECRETS: undefined, NODE_ENV: undefined }).length, 2)
assert.ok(node("prodconfig").includes("each unsafe setting is refused"))

// redaction: the same vectors as the real tests
assert.equal(redact("GET /api/auth/verify-email?token=eyJhbGciOi.abc.def&callbackURL=/"), "GET /api/auth/verify-email?token=[redacted]&callbackURL=/")
assert.equal(redact(RESET_MAIL_LINE), "[mail to alice@example.com] reset: https://example.com/api/auth/reset-password/[redacted]?callbackURL=%2Freset")
assert.equal(redact("cookie: __Host-session=Yqs0hDZVFVh2oSxS.sig%3D; theme=dark"), "cookie: __Host-session=[redacted]; theme=dark")
assert.deepEqual(redact({ event: "x", password: "hunter2", note: "?code=123456&x=1" }), { event: "x", password: "[redacted]", note: "?code=[redacted]&x=1" })

// alerts
assert.deepEqual(stuffing(ALERT_ROWS, 1100), [{ kind: "stuffing", ip: ATTACKER, accounts: 10 }])
assert.deepEqual(stuffing(ALERT_ROWS.slice(1), 1100), [], "nine accounts")

// the lab: one entry per misconfiguration, each with a real test
assert.equal(LAB[0].open(), "14 of 14 wrong guesses reach the password check")
assert.equal(LAB[0].shut(), "5 of 14 reach it, then every guess waits")
assert.deepEqual(labWorking(["mode", "log"]).map((l) => l.id), ["mode", "log"])
assert.ok(node("prodconfig").includes("login CSRF") && node("prodconfig").includes("default secret lets anyone") && node("prodaudit").includes("break-it: a reset link in the log"))

// the checklist: ids are unique, groups are known, and every named test exists in both languages
assert.equal(new Set(CHECKLIST.map((c) => c.id)).size, CHECKLIST.length)
for (const g of GROUPS) assert.ok(CHECKLIST.some((c) => c.group === g), g)
let tested = 0
for (const c of CHECKLIST) {
  assert.ok(GROUPS.includes(c.group as (typeof GROUPS)[number]), c.id)
  if ("manual" in c.proof) { assert.ok(c.proof.manual.length > 20, c.id); continue }
  tested++
  assert.ok(node(c.proof.set).includes(c.proof.ts), `${c.id}: no TypeScript test says "${c.proof.ts}" in ${c.proof.set}`)
  assert.ok(py(c.proof.pySet ?? c.proof.set).includes(c.proof.py), `${c.id}: no Python test says "${c.proof.py}" in ${c.proof.set}`)
}
assert.ok(tested >= 18, `${tested} lines are backed by a test`)
assert.equal(INCIDENTS.length, 5)
const sets = readFileSync("examples/auth-e2e/sets.txt", "utf8")
for (const s of ["prodlimits", "prodaudit", "prodconfig"]) assert.ok(sets.includes(`end-to-end/auth-production ${s}`), s)
console.log(`authprod ok: ${CHECKLIST.length} checklist lines, ${tested} backed by tests`)
