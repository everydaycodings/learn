import test from "node:test"
import assert from "node:assert/strict"
import { createAuthMiddleware } from "better-auth/api"
import { setup, totp } from "./helpers.ts"
import { aliceJourney } from "../src/authclient.ts"
import { auditLog, distanceKm, impossibleTravel, line, redact, stuffing, who, type Row } from "../src/prodaudit.ts"

const SECRET = "a-test-secret-of-32-characters-xyz"

test("who: the same email gives the same pseudonym, case and spaces do not matter, and the email is not in it (vector made with openssl dgst -hmac)", () => {
  assert.equal(who(SECRET, "alice@example.com"), "571191b322b4bc77")
  assert.equal(who(SECRET, "  Alice@Example.com "), "571191b322b4bc77")
  assert.notEqual(who(SECRET, "alice@example.org"), who(SECRET, "alice@example.com"))
  assert.notEqual(who("another-secret-another-secret-123", "alice@example.com"), who(SECRET, "alice@example.com"))
})

test("line: five fields, one line, and a hostile value cannot start a second event", () => {
  const at = new Date("2026-12-22T10:00:00Z")
  assert.equal(line({ event: "sign_in", who: "571191b322b4bc77", ip: "203.0.113.7", ok: false }, at),
    '{"at":"2026-12-22T10:00:00.000Z","event":"sign_in","who":"571191b322b4bc77","ip":"203.0.113.7","ok":false}')
  const hostile = line({ event: "sign_in", ip: '1.1.1.1\n{"event":"admin_login","ok":true}', ok: false }, at)
  assert.equal(hostile.split("\n").length, 1)
  assert.equal(JSON.parse(hostile).event, "sign_in")
  assert.deepEqual(Object.keys(JSON.parse(line({ event: "x", ok: true, ...({ password: "hunter2" } as object) }, at))), ["at", "event", "who", "ip", "ok"])
})

test("redact: tokens in URLs, bearer values, cookie values and private keys are replaced", () => {
  assert.equal(redact("GET /api/auth/verify-email?token=eyJhbGciOi.abc.def&callbackURL=/"), "GET /api/auth/verify-email?token=[redacted]&callbackURL=/")
  assert.equal(redact("GET /api/auth/reset-password/DbKJHOwvloH3lzi5HGr6IDq0?callbackURL=%2Freset"), "GET /api/auth/reset-password/[redacted]?callbackURL=%2Freset")
  assert.equal(redact("Authorization: Bearer abc.def-123"), "Authorization: Bearer [redacted]")
  assert.equal(redact("cookie: __Host-session=Yqs0hDZVFVh2oSxS.sig%3D; theme=dark"), "cookie: __Host-session=[redacted]; theme=dark")
  assert.deepEqual(redact({ event: "x", body: { email: "a@b.c", password: "hunter2", list: ["?code=123456&x=1"] }, resetUrl: "https://example.com/reset?token=abc" }),
    { event: "x", body: { email: "a@b.c", password: "[redacted]", list: ["?code=[redacted]&x=1"] }, resetUrl: "[redacted]" })
  assert.equal(redact("nothing private here"), "nothing private here")
})

async function journey(extra: (sink: string[]) => unknown[]) {
  const sink: string[] = []
  const ctx = await setup(false, (o) => { o.plugins = [...o.plugins, ...(extra(sink) as any[])] })
  const codes: string[] = []
  const urls: string[] = []
  const b = ctx.newBrowser("203.0.113.7")
  await aliceJourney(b, ctx.outbox, (otpauth, ahead = 0) => { urls.push(otpauth); const c = totp(otpauth, ahead); codes.push(c); return c })
  const secrets = [...ctx.outbox.flatMap((m) => [m.token, m.url]), ...urls, ...urls.map((u) => new URL(u).searchParams.get("secret")!), ...codes,
    "correct horse battery", "a new passphrase for alice", ...[...b.jar.values()]]
  return { sink, secrets, ctx }
}

test("real library: Alice's whole journey is logged without one password, token, code, link or cookie in it", async () => {
  const { sink, secrets } = await journey((s) => [auditLog(SECRET, (l) => s.push(l))])
  const text = sink.join("\n")
    for (const s of secrets) assert.ok(!text.includes(s), `a secret is in the log: ${s.slice(0, 6)}...`)
  assert.ok(!text.includes("alice@example.com"), "not even the email")
  const rows = sink.map((l) => JSON.parse(l))
  assert.deepEqual(rows.slice(0, 4).map((r) => [r.event, r.ok]), [["sign_up", true], ["sign_in", false], ["verify_email", true], ["sign_in", true]])
  assert.equal(rows.map((r) => r.event + (r.ok ? "" : "!")).join(" "),
    "sign_up sign_in! verify_email sign_in two_factor_enable two_factor_verify sign_out sign_in two_factor_verify reset_requested password_reset sign_in")
  assert.equal(rows[1].who, who(SECRET, "alice@example.com"), "the failed sign-in still names an account")
  assert.ok(rows.every((r) => r.ip === "203.0.113.7" && Object.keys(r).join() === "at,event,who,ip,ok"))
})

test("real library: the test can fail. A logger that writes the request body puts the password in the log", async () => {
  const { sink, secrets } = await journey((s) => [{
    id: "naive", hooks: { after: [{ matcher: () => true, handler: createAuthMiddleware(async (ctx) => { s.push(JSON.stringify({ path: ctx.path, body: ctx.body })) }) }] },
  }])
  const text = sink.join("\n")
  assert.ok(text.includes("correct horse battery"))
  assert.ok(secrets.filter((s) => text.includes(s)).length >= 3)
})

test("alerts: ten accounts failing from one address is stuffing, one person's typos are not, and a slow botnet shows as spread", () => {
  const row = (at: number, w: string, ip: string, ok = false): Row => ({ at, event: "sign_in", who: w, ip, ok })
  const stuffed = Array.from({ length: 10 }, (_, i) => row(1000 + i, `u${i}`, "203.0.113.7"))
  assert.deepEqual(stuffing(stuffed, 1100), [{ kind: "stuffing", ip: "203.0.113.7", accounts: 10 }])
  assert.deepEqual(stuffing(stuffed.slice(1), 1100), [], "nine accounts is under the limit")
  assert.deepEqual(stuffing(stuffed, 1700), [], "ten minutes later the failures are old")
  assert.deepEqual(stuffing(Array.from({ length: 30 }, (_, i) => row(1000 + i, "alice", "198.51.100.4")), 1100), [], "thirty typos on one account")
  assert.deepEqual(stuffing([...stuffed.map((r) => ({ ...r, ok: true })), row(1000, "u99", "1.1.1.1", true)], 1100), [], "successes do not count")
  const botnet = Array.from({ length: 50 }, (_, i) => row(1000 + i, `u${i}`, `198.51.100.${i}`))
  assert.deepEqual(stuffing(botnet, 1100), [{ kind: "spread", accounts: 50, ips: 50 }])
})

test("impossible travel: distance by the haversine formula, and a speed no aircraft flies", () => {
  const london = { lat: 51.5072, lon: -0.1276, at: 0 }
  const sydney = { lat: -33.8688, lon: 151.2093, at: 2 * 3600 }
  const paris = { lat: 48.8566, lon: 2.3522, at: 2 * 3600 }
  assert.equal(Math.round(distanceKm({ lat: 0, lon: 0, at: 0 }, { lat: 1, lon: 0, at: 0 })), 111, "one degree of latitude is 111 km on a 6371 km sphere")
  assert.equal(Math.round(distanceKm(london, sydney)), 16994)
  assert.equal(Math.round(distanceKm(london, paris)), 344)
  assert.equal(impossibleTravel(london, sydney), true, "17 000 km in two hours")
  assert.equal(impossibleTravel(london, paris), false, "344 km in two hours")
  assert.equal(impossibleTravel(london, { ...sydney, at: 24 * 3600 }), false, "the next day it is a flight")
  assert.equal(impossibleTravel(london, { lat: 51.6, lon: 0, at: 30 }), false, "a few km in half a minute is a lookup error")
  assert.equal(impossibleTravel(london, { ...paris, at: 0 }), false, "344 km at once is under the 500 km floor")
})

test("real library: ten failed sign-ins on ten accounts from one address raise the alert, three typos do not", async () => {
  const sink: string[] = []
  let clock = Date.parse("2026-12-22T10:00:00Z")
  const ctx = await setup(false, (o) => { o.plugins = [...o.plugins, auditLog(SECRET, (l) => sink.push(l), () => new Date(clock += 1000)) as any] })
  const attacker = ctx.newBrowser("203.0.113.7")
  for (let i = 0; i < 10; i++) await attacker.post("/api/auth/sign-in/email", { email: `victim${i}@example.com`, password: "Summer2026!" })
  const alice = ctx.newBrowser("198.51.100.4")
  for (let i = 0; i < 3; i++) await alice.post("/api/auth/sign-in/email", { email: "alice@example.com", password: "typo" })
  const rows: Row[] = sink.map((l) => JSON.parse(l)).map((r) => ({ ...r, at: Date.parse(r.at) / 1000 }))
  assert.equal(rows.length, 13)
  assert.deepEqual(stuffing(rows, clock / 1000), [{ kind: "stuffing", ip: "203.0.113.7", accounts: 10 }])
})

test("break-it: a reset link in the log is a password for Alice's account, and the redacted line is not", async () => {
  const ctx = await setup()
  const alice = ctx.newBrowser("198.51.100.4")
  await alice.post("/api/auth/sign-up/email", { name: "Alice", email: "alice@example.com", password: "correct horse battery" })
  await alice.get(new URL(ctx.outbox.at(-1)!.url).pathname + new URL(ctx.outbox.at(-1)!.url).search)
  await alice.post("/api/auth/request-password-reset", { email: "alice@example.com", redirectTo: "/reset" })
  const mail = ctx.outbox.at(-1)!
  const logged = `[mail to ${mail.to}] ${mail.kind}: ${mail.url}` // what examples/auth-e2e/node/server.ts prints
  const takeOver = async (logLine: string) => {
    const token = /reset-password\/([A-Za-z0-9]+)/.exec(logLine)?.[1] ?? "no-token-in-the-log"
    const evil = ctx.newBrowser("203.0.113.7") // an engineer, or a log service, or whoever can read the log
    const res = await evil.post("/api/auth/reset-password", { newPassword: "mallory has the password", token })
    return res.status
  }
  assert.equal(await takeOver(redact(logged) as string), 400, "the redacted line has no token to use")
  assert.equal(redact(logged), `[mail to alice@example.com] reset: https://example.com/api/auth/reset-password/[redacted]?callbackURL=%2Freset`)
  assert.equal(await takeOver(logged), 200, "the raw line is the key to the account")
  const evil = ctx.newBrowser("203.0.113.8")
  assert.equal((await evil.post("/api/auth/sign-in/email", { email: "alice@example.com", password: "mallory has the password" })).status, 200)
})
