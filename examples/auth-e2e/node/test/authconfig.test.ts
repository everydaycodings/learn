import test from "node:test"
import assert from "node:assert/strict"
import { setup, totp, BASE } from "./helpers.ts"
import { hashPassword, verifyPassword } from "../src/authconfig.ts"
import { aliceJourney } from "../src/authclient.ts"

const PW = "correct horse battery"
const ME = "alice@example.com"

const signIn = (b: ReturnType<Awaited<ReturnType<typeof setup>>["newBrowser"]>, password = PW) => b.post("/api/auth/sign-in/email", { email: "alice@example.com", password })

async function verifiedAlice(ctx: Awaited<ReturnType<typeof setup>>, b = ctx.newBrowser()) {
  await b.post("/api/auth/sign-up/email", { name: "Alice", email: "alice@example.com", password: PW })
  const link = new URL(ctx.outbox.at(-1)!.url)
  await b.get(link.pathname + link.search)
  return b
}

test("passwords: Argon2id in the standard string form, and a hash made by pwdlib verifies", async () => {
  const h = await hashPassword(PW)
  assert.match(h, /^\$argon2id\$v=19\$m=65536,t=3,p=4\$[A-Za-z0-9+/]{22}\$[A-Za-z0-9+/]{43}$/)
  assert.equal(await verifyPassword({ hash: h, password: PW }), true)
  assert.equal(await verifyPassword({ hash: h, password: PW + "x" }), false)
  assert.notEqual(h, await hashPassword(PW), "a fresh salt each time")
  // made by pwdlib 0.4.2 in the Python tests: $argon2id$v=19$m=65536,t=3,p=4$...
  const fromPython = "$argon2id$v=19$m=65536,t=3,p=4$aihWFzYaRpQOCOrMaEYxbA$FkkCiZkMVl2uHBPtU42MnhEMqceQXWDQoC7trMynOlY"
  assert.equal(await verifyPassword({ hash: fromPython, password: PW }), true)
  assert.equal(await verifyPassword({ hash: "not a hash", password: PW }), false)
  assert.equal(await verifyPassword({ hash: h.replace("argon2id", "argon2i"), password: PW }), false)
})

test("cookies: the session cookie has exactly the flags we chose, and the row it points at", async () => {
  const ctx = await setup()
  const b = await verifiedAlice(ctx)
  const res = await b.post("/api/auth/sign-in/email", { email: "alice@example.com", password: PW })
  const [set] = res.headers.getSetCookie()
  assert.match(set, /^__Host-session=[A-Za-z0-9]{32}\.[^;]+; Max-Age=604800; Path=\/; HttpOnly; Secure; SameSite=Lax$/)
  assert.ok(!/domain/i.test(set), "a __Host- cookie must not have a Domain")
  // what Better Auth stores: the random token itself, not a hash of it
  const row = ctx.db.prepare("select token, expiresAt, createdAt from session").get() as any
  assert.equal(decodeURIComponent(set.split("=")[1]).split(".")[0], row.token)
  assert.equal(Date.parse(row.expiresAt) - Date.parse(row.createdAt), 7 * 86400 * 1000)
})

test("sessions: a session older than a day is pushed forward, and an expired one is refused", async () => {
  const ctx = await setup()
  const b = await verifiedAlice(ctx)
  await b.post("/api/auth/sign-in/email", { email: "alice@example.com", password: PW })
  const day = 86400 * 1000
  // pretend the session was last refreshed two days ago: five days remain
  ctx.db.prepare("update session set expiresAt = ?, updatedAt = ?").run(new Date(Date.now() + 5 * day).toISOString(), new Date(Date.now() - 2 * day).toISOString())
  assert.equal((await b.get("/me")).status, 200)
  const after = Date.parse((ctx.db.prepare("select expiresAt from session").get() as any).expiresAt) - Date.now()
  assert.ok(Math.abs(after - 7 * day) < 60_000, "back to seven days")
  ctx.db.prepare("update session set expiresAt = ?").run(new Date(Date.now() - 1000).toISOString())
  assert.equal((await b.get("/me")).status, 401, "expired")
})

test("at rest: tokens are hashed, the TOTP secret is encrypted, no password is stored", async () => {
  const ctx = await setup()
  const b = await verifiedAlice(ctx)
  await b.post("/api/auth/sign-in/email", { email: "alice@example.com", password: PW })
  const enrol = await (await b.post("/api/auth/two-factor/enable", { password: PW })).json()
  const secret = new URL(enrol.totpURI).searchParams.get("secret")!
  const stored = (ctx.db.prepare("select secret from twoFactor").get() as any).secret as string
  assert.ok(!stored.includes(secret) && !/^[A-Z2-7]+$/.test(stored), "not the base32 secret")
  await b.post("/api/auth/request-password-reset", { email: "alice@example.com", redirectTo: "/reset" })
  const token = ctx.outbox.find((m) => m.kind === "reset")!.token
  const ids = (ctx.db.prepare("select identifier from verification").all() as any[]).map((r) => r.identifier as string)
  assert.ok(ids.length > 0 && ids.every((i) => !i.includes(token)), "the reset token is not in the table")
  const hash = (ctx.db.prepare("select password from account where providerId = 'credential'").get() as any).password as string
  assert.ok(hash.startsWith("$argon2id$v=19$m=65536,t=3,p=4$"))
  assert.equal(ctx.db.prepare("select count(*) as n from pragma_table_info('user') where name like '%pass%'").get()!.n, 0)
})

test("limits: sign-in is limited per address, from the database", async () => {
  const ctx = await setup()
  const b = ctx.newBrowser("203.0.113.9")
  const codes: number[] = []
  for (let i = 0; i < 12; i++) codes.push((await b.post("/api/auth/sign-in/email", { email: "alice@example.com", password: "guess " + i })).status)
  assert.deepEqual(codes, [401, 401, 401, 401, 401, 401, 401, 401, 401, 401, 429, 429])
  const other = await ctx.newBrowser("203.0.113.10").post("/api/auth/sign-in/email", { email: "alice@example.com", password: "guess" })
  assert.equal(other.status, 401, "another address has its own budget")
  assert.ok((ctx.db.prepare("select count(*) as n from rateLimit").get() as any).n >= 2)
})

test("audit: events are kept and carry no secret", async () => {
  const ctx = await setup()
  await aliceJourney(ctx.newBrowser(), ctx.outbox, (u, a) => totp(u, a))
  const rows = JSON.stringify(ctx.db.prepare("select * from audit_event").all())
  assert.ok(rows.includes("/two-factor/verify-totp") && rows.includes("/sign-out"))
  for (const secret of [PW, "a new passphrase for alice", ...ctx.outbox.map((m) => m.token)]) assert.ok(!rows.includes(secret))
})

// The break-it lab. Each probe is one attack and answers "did it work?". Each setting is turned off in turn,
// and exactly the attack that setting stops must start to work.
type Tweak = (o: Parameters<NonNullable<Parameters<typeof setup>[1]>>[0]) => void
const probes: Record<string, (tweak: Tweak) => Promise<boolean>> = {
  "cross-site POST signs Alice out": async (tweak) => {
    const ctx = await setup(false, tweak)
    const b = await verifiedAlice(ctx)
    const cookie = (await signIn(b)).headers.getSetCookie()[0].split(";")[0]
    const evil = { origin: "https://evil.example", "content-type": "application/json", cookie }
    return (await ctx.auth.handler(new Request(BASE + "/api/auth/sign-out", { method: "POST", headers: evil, body: "{}" }))).status === 200
  },
  "a page script can read the cookie": async (tweak) => {
    const ctx = await setup(false, tweak)
    const b = await verifiedAlice(ctx)
    return !/HttpOnly/.test((await signIn(b)).headers.getSetCookie()[0])
  },
  "eleven guesses, then the right password": async (tweak) => {
    const ctx = await setup(false, tweak)
    await verifiedAlice(ctx)
    const b = ctx.newBrowser("198.51.100.7")
    for (let i = 0; i < 10; i++) await signIn(b, "guess " + i)
    return (await signIn(b)).status === 200
  },
  "an address nobody proved signs in": async (tweak) => {
    const ctx = await setup(false, tweak)
    const b = ctx.newBrowser()
    await b.post("/api/auth/sign-up/email", { name: "Mallory", email: ME, password: "mallory's password" })
    return (await signIn(b, "mallory's password")).status === 200
  },
  "a watched TOTP code signs in a second time": async (tweak) => {
    const ctx = await setup(false, tweak)
    const b = await verifiedAlice(ctx)
    await signIn(b)
    const { totpURI } = await (await b.post("/api/auth/two-factor/enable", { password: PW })).json()
    await b.post("/api/auth/two-factor/verify-totp", { code: totp(totpURI) })
    await b.post("/api/auth/sign-out", {})
    const [first, second] = [ctx.newBrowser(), ctx.newBrowser()]
    await signIn(first); await signIn(second)
    const code = totp(totpURI, 1)
    await first.post("/api/auth/two-factor/verify-totp", { code })
    return (await second.post("/api/auth/two-factor/verify-totp", { code })).status === 200
  },
}
const switches: Tweak[] = [
  (o) => Object.assign(o.advanced, { disableCSRFCheck: true, disableOriginCheck: true }),
  (o) => { o.advanced.defaultCookieAttributes.httpOnly = false },
  (o) => { o.rateLimit.enabled = false },
  (o) => { o.emailAndPassword.requireEmailVerification = false },
  (o) => { delete (o.hooks as { before?: unknown }).before },
]

test("break it: with everything on no attack works, and each switch lets in exactly its own attack", async () => {
  const names = Object.keys(probes)
  const none = await Promise.all(names.map((n) => probes[n](() => {})))
  assert.deepEqual(none, names.map(() => false))
  for (const [i, off] of switches.entries()) {
    const got = await Promise.all(names.map((n) => probes[n](off)))
    assert.deepEqual(got, names.map((_, j) => j === i), `switch ${i}`)
  }
})
