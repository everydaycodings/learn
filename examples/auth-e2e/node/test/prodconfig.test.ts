import test from "node:test"
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { DatabaseSync } from "node:sqlite"
import { copyFileSync, mkdtempSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { randomBytes } from "node:crypto"
import { Hono } from "hono"
import { setup, totp, BASE } from "./helpers.ts"
import { authOptions, createAuth, openDatabase } from "../src/authconfig.ts"
import { createApp } from "../src/authroutes.ts"
import { browser } from "../src/authclient.ts"
import { DEFAULT_SECRET, afterRestore, pendingTables, problems, productionConfig, reencrypt, secretList, withHsts, type Env } from "../src/prodconfig.ts"

const PW = "correct horse battery"
const SECRET_A = randomBytes(32).toString("base64")
const SECRET_B = randomBytes(32).toString("base64")
const GOOD: Env = { BETTER_AUTH_SECRETS: `1:${SECRET_A}`, NODE_ENV: "production", BASE_URL: "https://example.com", MAIL_SENDER: "smtp", COOKIE_SECURE: "true", TRUSTED_ORIGINS: "https://example.com" }
const without = (k: string) => ({ ...GOOD, [k]: undefined })

test("config: a good production environment has no problems", () => {
  assert.deepEqual(problems(GOOD), [])
  assert.deepEqual(problems({ ...GOOD, IDP_DISCOVERY_URL: "https://idp.example.test/.well-known/openid-configuration", IDP_CLIENT_ID: "learn", IDP_CLIENT_SECRET: "x" }), [])
  assert.deepEqual(problems({ ...GOOD, BETTER_AUTH_SECRETS: `2:${SECRET_B},1:${SECRET_A}` }), [])
})

test("config: each unsafe setting is refused, one problem each, with its own name", () => {
  const cases: [Env, RegExp][] = [
    [without("BETTER_AUTH_SECRETS"), /^secret: .* missing/],
    [{ ...GOOD, BETTER_AUTH_SECRETS: "1:tooshort" }, /^secret: version 1 is shorter than 32/],
    [{ ...GOOD, BETTER_AUTH_SECRETS: `1:${DEFAULT_SECRET}` }, /^secret: version 1 is the library's published default/],
    [{ ...GOOD, BETTER_AUTH_SECRETS: `1:${"ab".repeat(20)}` }, /fewer than 10 different characters/],
    [{ ...GOOD, BETTER_AUTH_SECRETS: `2:${SECRET_B},1:tooshort` }, /version 1 is shorter/],
    [{ ...GOOD, BETTER_AUTH_SECRETS: `1:${SECRET_A},1:${SECRET_B}` }, /share a version/],
    [{ ...GOOD, NODE_ENV: "development" }, /^mode: NODE_ENV is "development"/],
    [without("NODE_ENV"), /^mode: NODE_ENV is ""/],
    [{ ...GOOD, NODE_ENV: "staging" }, /^mode: NODE_ENV is "staging"/],
    [{ ...GOOD, BASE_URL: "http://example.com" }, /^url: .* https/],
    [{ ...GOOD, BASE_URL: "https://localhost:3000" }, /^url: .* this machine/],
    [without("BASE_URL"), /^url: .* missing/],
    [{ ...GOOD, TRUSTED_ORIGINS: "https://example.com,*" }, /^origins: "\*" has a wildcard/],
    [{ ...GOOD, TRUSTED_ORIGINS: "https://*.example.com" }, /has a wildcard/],
    [{ ...GOOD, TRUSTED_ORIGINS: "http://example.org" }, /^origins: .* not an https/],
    [{ ...GOOD, COOKIE_SECURE: "false" }, /^cookies: /],
    [without("MAIL_SENDER"), /^mail: /],
    [{ ...GOOD, MAIL_SENDER: "console" }, /^mail: /],
    [{ ...GOOD, IDP_DISCOVERY_URL: "http://idp.example.test/x", IDP_CLIENT_ID: "a", IDP_CLIENT_SECRET: "b" }, /^idp: .* not an https/],
    [{ ...GOOD, IDP_DISCOVERY_URL: "https://idp.example.test/x", IDP_CLIENT_ID: "a" }, /^idp: .* not set/],
  ]
  for (const [env, want] of cases) {
    const found = problems(env)
    assert.equal(found.length, 1, JSON.stringify(found))
    assert.match(found[0], want)
  }
})

test("config: a bad environment stops the boot with every problem listed and no secret printed", () => {
  const bad = { ...GOOD, BETTER_AUTH_SECRETS: "1:hunter2hunter2", NODE_ENV: "development", BASE_URL: "http://example.com" }
  assert.throws(() => productionConfig(bad), (e: Error) => {
    assert.match(e.message, /^refusing to start:/)
    assert.equal(e.message.split("\n").length, 4)
    assert.ok(!e.message.includes("hunter2hunter2"), "the value is never quoted")
    return true
  })
})

test("real library: a good environment boots a working server, and the library itself would boot on a weak secret and plain http", async () => {
  const cfg = productionConfig(GOOD)
  assert.deepEqual(cfg.trustedOrigins, ["https://example.com"])
  const db = openDatabase(":memory:")
  const outbox: any[] = []
  const options: any = authOptions({ baseURL: cfg.baseURL, secret: cfg.secret, db, sendMail: async (m) => { outbox.push(m) } })
  Object.assign(options, { secrets: cfg.secrets })
  const app = createApp(await createAuth({ baseURL: cfg.baseURL, secret: cfg.secret, db, sendMail: async () => {} }, options), cfg.baseURL)
  const b = browser((p, i) => app.request(BASE + p, i), BASE, "10.0.0.1")
  assert.equal((await b.post("/api/auth/sign-up/email", { name: "Alice", email: "alice@example.com", password: PW })).status, 200)
  // the library itself only warns about the settings we refuse: it boots with a short secret
  const weak = authOptions({ baseURL: "http://localhost:3000", secret: "short", db: openDatabase(":memory:"), sendMail: async () => {} })
  assert.ok(await createAuth({ baseURL: "http://localhost:3000", secret: "short", db: openDatabase(":memory:"), sendMail: async () => {} }, weak))
})

const probe = (nodeEnv: string, secret: string) => {
  const script = `
    import { betterAuth } from "better-auth"
    import { DatabaseSync } from "node:sqlite"
    try {
      const auth = betterAuth({ baseURL: "https://example.com", ${secret ? `secret: "${secret}",` : ""} database: new DatabaseSync(":memory:"), emailAndPassword: { enabled: true } })
      const ctx = await auth.$context
      console.log(JSON.stringify({ booted: true, rateLimit: ctx.rateLimit.enabled }))
    } catch (e) { console.log(JSON.stringify({ booted: false, defaultSecretRefused: /default secret/.test(e.message) })) }`
  const r = spawnSync(process.execPath, ["--input-type=module", "-e", script], { env: { PATH: process.env.PATH, NODE_ENV: nodeEnv }, cwd: join(import.meta.dirname, ".."), encoding: "utf8" })
  return JSON.parse(r.stdout.trim().split("\n").at(-1)!)
}

test("real library: what NODE_ENV changes (a child process per value, because the library reads it once)", () => {
  assert.deepEqual(probe("production", ""), { booted: false, defaultSecretRefused: true })
  assert.deepEqual(probe("development", ""), { booted: true, rateLimit: false }, "development: boots on the published default secret, limiter off")
  assert.deepEqual(probe("production", "x".repeat(40)), { booted: true, rateLimit: true })
  assert.deepEqual(probe("staging", "x".repeat(40)), { booted: true, rateLimit: false }, "staging is not production to the library")
})

test("real library: the default secret lets anyone mint a working verification link for any address", async () => {
  // This is the break-it row for NODE_ENV: development, no secret set. The secret is published in the package.
  const { signJWT } = await import("better-auth/crypto")
  const db = openDatabase(":memory:")
  const outbox: any[] = []
  const env = { baseURL: BASE, secret: DEFAULT_SECRET, db, sendMail: async (m: any) => { outbox.push(m) } }
  const app = createApp(await createAuth(env), BASE)
  const attacker = browser((p, i) => app.request(BASE + p, i), BASE, "203.0.113.7")
  // the attacker registers alice's address with their own password and never sees the email
  await attacker.post("/api/auth/sign-up/email", { name: "Mallory", email: "alice@example.com", password: "mallory has the password" })
  assert.equal((await attacker.post("/api/auth/sign-in/email", { email: "alice@example.com", password: "mallory has the password" })).status, 403, "unverified")
  const forged = await signJWT({ email: "alice@example.com", updateTo: undefined }, DEFAULT_SECRET, 3600)
  assert.equal((await attacker.get(`/api/auth/verify-email?token=${forged}`)).status, 200)
  assert.equal((await attacker.post("/api/auth/sign-in/email", { email: "alice@example.com", password: "mallory has the password" })).status, 200, "now the address is 'verified' and Mallory is in")
  // the same forgery with a secret of our own is refused
  const ok = await setup()
  const b = ok.newBrowser("203.0.113.8")
  await b.post("/api/auth/sign-up/email", { name: "Mallory", email: "alice@example.com", password: "mallory has the password" })
  await b.get(`/api/auth/verify-email?token=${await signJWT({ email: "alice@example.com" }, DEFAULT_SECRET, 3600)}`)
  assert.equal((await b.post("/api/auth/sign-in/email", { email: "alice@example.com", password: "mallory has the password" })).status, 403)
})

test("headers: every response carries a one-year HSTS header that covers subdomains", async () => {
  const app = new Hono().get("/", (c) => c.text("hi")).get("/go", (c) => c.redirect("/"))
  const fetch = withHsts((r, e) => app.fetch(r, e as any))
  for (const path of ["/", "/go", "/missing"]) {
    const res = await fetch(new Request(`https://example.com${path}`))
    assert.equal(res.headers.get("strict-transport-security"), "max-age=31536000; includeSubDomains", path)
  }
  assert.equal((await fetch(new Request("https://example.com/go"))).status, 302, "the response is otherwise unchanged")
})

async function twoFactorAlice(secrets: { version: number; value: string }[], db = openDatabase(":memory:")) {
  const outbox: any[] = []
  const env = { baseURL: BASE, secret: secrets[0].value, db, sendMail: async (m: any) => { outbox.push(m) } }
  const make = async (list: typeof secrets, database = db) => {
    const options: any = authOptions({ ...env, db: database })
    Object.assign(options, { secrets: list })
    return createApp(await createAuth({ ...env, db: database }, options), BASE)
  }
  const app = await make(secrets)
  const b = browser((p, i) => app.request(BASE + p, i), BASE, "10.0.0.1")
  await b.post("/api/auth/sign-up/email", { name: "Alice", email: "alice@example.com", password: PW })
  const link = new URL(outbox.at(-1).url)
  await b.get(link.pathname + link.search)
  await b.post("/api/auth/sign-in/email", { email: "alice@example.com", password: PW })
  const enrol = await (await b.post("/api/auth/two-factor/enable", { password: PW })).json() as any
  await b.post("/api/auth/two-factor/verify-totp", { code: totp(enrol.totpURI) })
  return { db, b, make, otpauth: enrol.totpURI as string }
}

test("rotation: a new secret in front keeps two-factor working and signs everyone out, and the old one can go only after re-encrypting", async () => {
  const A = { version: 1, value: SECRET_A }, B = { version: 2, value: SECRET_B }
  const { db, b, make, otpauth } = await twoFactorAlice([A])
  assert.match((db.prepare("select secret from twoFactor").get() as any).secret, /^\$ba\$1\$/, "stored under version 1")
  assert.equal((await b.get("/me")).status, 200)

  const rotated = await make([B, A])
  const after = browser((p, i) => rotated.request(BASE + p, i), BASE, "10.0.0.2")
  for (const [k, v] of b.jar) after.jar.set(k, v)
  assert.equal((await after.get("/me")).status, 401, "the session cookie is signed with the newest secret only: everyone signs in again")
  await after.post("/api/auth/sign-in/email", { email: "alice@example.com", password: PW })
  assert.equal((await after.post("/api/auth/two-factor/verify-totp", { code: totp(otpauth, 1) })).status, 200, "the old secret still decrypts the two-factor secret")

  db.exec("delete from used_totp") // the replay guard would otherwise refuse a code we have already tried; it forgets after 120 seconds
  // drop the old secret now, and the stored two-factor secret cannot be read
  const early = await make([B])
  const lost = browser((p, i) => early.request(BASE + p, i), BASE, "10.0.0.3")
  await lost.post("/api/auth/sign-in/email", { email: "alice@example.com", password: PW })
  assert.equal((await lost.post("/api/auth/two-factor/verify-totp", { code: totp(otpauth, 1) })).status, 500, "retired too early")

  db.exec("delete from used_totp")
  // the right order: re-encrypt, then drop
  assert.equal(await reencrypt(db, [B, A]), 1)
  assert.match((db.prepare("select secret from twoFactor").get() as any).secret, /^\$ba\$2\$/, "now stored under version 2")
  assert.match((db.prepare("select backupCodes from twoFactor").get() as any).backupCodes, /^\$ba\$2\$/)
  const done = await make([B])
  const fine = browser((p, i) => done.request(BASE + p, i), BASE, "10.0.0.4")
  await fine.post("/api/auth/sign-in/email", { email: "alice@example.com", password: PW })
  assert.equal((await fine.post("/api/auth/two-factor/verify-totp", { code: totp(otpauth, 1) })).status, 200, "version 1 is gone and nobody noticed")
})

test("rotation: secretList reads the versions, newest first", () => {
  assert.deepEqual(secretList({ BETTER_AUTH_SECRETS: "2:bbb,1:aaa" }), [{ version: 2, value: "bbb" }, { version: 1, value: "aaa" }])
  assert.deepEqual(secretList({}), [])
})

test("migrations: a deploy lists the tables it still has to create, and start-up finds none", async () => {
  const db = openDatabase(":memory:")
  const env = { baseURL: BASE, secret: SECRET_A, db, sendMail: async () => {} }
  const options = authOptions(env)
  const before = await pendingTables(options)
  assert.deepEqual([...before].sort(), ["account", "rateLimit", "session", "twoFactor", "user", "verification"])
  await createAuth(env, options) // the deploy step
  assert.deepEqual(await pendingTables(options), [])
})

test("backups: restoring a backup brings back a signed-out session and a spent reset link, until afterRestore ends them", async () => {
  const outbox: any[] = []
  const mk = async (db: DatabaseSync) => createApp(await createAuth({ baseURL: BASE, secret: SECRET_A, db, sendMail: async (m: any) => { outbox.push(m) } }), BASE)
  const as = (app: Hono<any>, jar?: Map<string, string>) => {
    const b = browser((p, i) => app.request(BASE + p, i), BASE, "10.0.0.1")
    for (const [k, v] of jar ?? []) b.jar.set(k, v)
    return b
  }
  const live = openDatabase(":memory:")
  const b = as(await mk(live))
  await b.post("/api/auth/sign-up/email", { name: "Alice", email: "alice@example.com", password: PW })
  const link = new URL(outbox.at(-1).url)
  await b.get(link.pathname + link.search)
  await b.post("/api/auth/sign-in/email", { email: "alice@example.com", password: PW })
  const oldSession = new Map(b.jar)
  await b.post("/api/auth/request-password-reset", { email: "alice@example.com", redirectTo: "/reset" })
  const reset = outbox.filter((m) => m.kind === "reset").at(-1)
  const file = join(mkdtempSync(join(tmpdir(), "bk-")), "backup.db")
  live.exec(`vacuum into '${file}'`) // the nightly backup
  const copy = `${file}.copy`
  copyFileSync(file, copy)

  // later: Alice resets her password because somebody else knew it. Every session ends and the link is spent.
  assert.equal((await b.post("/api/auth/reset-password", { newPassword: "a new passphrase for alice", token: reset.token })).status, 200)
  assert.equal((await b.get("/me")).status, 401)
  assert.equal((await b.post("/api/auth/reset-password", { newPassword: "x".repeat(12), token: reset.token })).status, 400, "spent")

  // the disaster: the live database is lost and the backup is restored
  const restored = await mk(openDatabase(file))
  assert.equal((await as(restored, oldSession).get("/me")).status, 200, "the old session is alive again")
  assert.equal((await as(restored).post("/api/auth/reset-password", { newPassword: "mallory has the password", token: reset.token })).status, 200, "and so is the spent reset link")

  // the same restore, with the extra step
  const db = openDatabase(copy)
  afterRestore(db)
  const careful = await mk(db)
  assert.equal((await as(careful, oldSession).get("/me")).status, 401, "the old session is gone")
  assert.equal((await as(careful).post("/api/auth/reset-password", { newPassword: "mallory has the password", token: reset.token })).status, 400, "and so is the reset link")
  assert.equal(db.prepare("select event from audit_event where event = 'restore'").all().length, 1, "and the restore is on the record")
  assert.equal((db.prepare("select count(*) as n from user").get() as any).n, 1, "the people are still there")
})

test("origins: a wildcard in the trusted list lets any site sign the visitor in to the attacker's account (login CSRF)", async () => {
  const attack = async (trustedOrigins: string[]) => {
    const env = { baseURL: BASE, secret: SECRET_A, db: openDatabase(":memory:"), sendMail: async () => {} }
    const auth = await createAuth(env, { ...authOptions(env), trustedOrigins })
    // Mallory's own, verified account: she wants the victim's browser to be signed in to it
    await auth.api.signUpEmail({ body: { name: "Mallory", email: "mallory@example.test", password: "mallory has the password" } })
    env.db.prepare("update user set emailVerified = 1").run()
    // the victim opens evil.example, whose page posts a form to the real sign-in route. The browser adds Origin.
    return auth.handler(new Request(`${BASE}/api/auth/sign-in/email`, {
      method: "POST", headers: { origin: "https://evil.example", "content-type": "application/json", "x-forwarded-for": "203.0.113.50" },
      body: JSON.stringify({ email: "mallory@example.test", password: "mallory has the password" }),
    }))
  }
  const strict = await attack([BASE])
  assert.equal(strict.status, 403)
  assert.deepEqual(strict.headers.getSetCookie(), [])
  const open = await attack(["*"])
  assert.equal(open.status, 200, "the wildcard accepts evil.example")
  assert.match(open.headers.getSetCookie()[0], /^__Host-session=/, "and the victim's browser now holds Mallory's session")
  // our own routes add a second origin check, so the app of the last lesson still refuses it
  const { createApp: build } = await import("../src/authroutes.ts")
  const env = { baseURL: BASE, secret: SECRET_A, db: openDatabase(":memory:"), sendMail: async () => {} }
  const app = build(await createAuth(env, { ...authOptions(env), trustedOrigins: ["*"] }), BASE)
  const via = await app.request(`${BASE}/api/auth/sign-in/email`, { method: "POST", headers: { origin: "https://evil.example", "content-type": "application/json" }, body: "{}" })
  assert.equal(via.status, 403, "refused by the sameOrigin layer, which is why the lab says 'one layer fewer', not 'wide open'")
})

test("incident: a copy of the database is not a session, the secret turns it into one, and the secret also opens the two-factor secrets", async () => {
  const { makeSignature, symmetricDecrypt } = await import("better-auth/crypto")
  const { db, otpauth, make } = await twoFactorAlice([{ version: 1, value: SECRET_A }])
  const app = await make([{ version: 1, value: SECRET_A }])
  await app.request(`${BASE}/api/auth/sign-in/email`, { method: "POST", headers: { origin: BASE, "content-type": "application/json", "x-forwarded-for": "10.9.9.9" }, body: JSON.stringify({ email: "alice@example.com", password: PW }) })
  // the thief has read the session table: the raw token is there
  const token = (db.prepare("select token from session order by createdAt desc").get() as any).token as string
  const me = (cookie: string) => app.request(`${BASE}/me`, { headers: { cookie: `__Host-session=${cookie}` } }).then((r) => r.status)
  const none = await me(token)
  assert.equal(none, 401, "the raw token alone is not accepted: the cookie also needs the signature")
  // the thief also has the secret: the signature is HMAC-SHA256 of the token, so they can write it
  const signature = await makeSignature(token, SECRET_A)
  assert.equal(await me(`${token}.${encodeURIComponent(signature)}`), 200, "token plus secret is a working session")
  assert.equal(await me(`${token}.${encodeURIComponent(await makeSignature(token, SECRET_B))}`), 401, "after a rotation the old secret signs nothing")
  // and the secret opens the encrypted two-factor secret: they can make Alice's codes
  const stored = (db.prepare("select secret from twoFactor").get() as any).secret as string
  const plain = await symmetricDecrypt({ key: { keys: new Map([[1, SECRET_A]]), currentVersion: 1, legacySecret: undefined }, data: stored })
  const base32 = (text: string) => {
    const bits = [...Buffer.from(text)].map((b) => b.toString(2).padStart(8, "0")).join("")
    return (bits.match(/.{1,5}/g) ?? []).map((c) => "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"[parseInt(c.padEnd(5, "0"), 2)]).join("")
  }
  assert.equal(base32(plain), new URL(otpauth).searchParams.get("secret"), "the decrypted text is the seed in Alice's authenticator app")
})

test("wiring: config, proxy rule, throttle, audit log and HSTS fit together in one production app", async () => {
  const { accountThrottle, behindProxy, Throttle } = await import("../src/prodlimits.ts")
  const { auditLog } = await import("../src/prodaudit.ts")
  const cfg = productionConfig(GOOD)
  const db = openDatabase(":memory:")
  const lines: string[] = []
  const env = { baseURL: cfg.baseURL, secret: cfg.secret, db, sendMail: async () => {} }
  const options: any = authOptions(env)
  Object.assign(options, { secrets: cfg.secrets, plugins: [...options.plugins, accountThrottle(new Throttle()), auditLog(cfg.secret, (l) => lines.push(l))] })
  const app = createApp(await createAuth(env, options), cfg.baseURL)
  const handler = withHsts(behindProxy(app, ["10.0.0.0/8"]))
  const res = await handler(new Request(`${BASE}/api/auth/sign-in/email`, {
    method: "POST", headers: { origin: BASE, "content-type": "application/json", "x-forwarded-for": "1.2.3.4, 203.0.113.7" },
    body: JSON.stringify({ email: "alice@example.com", password: "wrong" }),
  }), { incoming: { socket: { remoteAddress: "10.0.0.5" } } })
  assert.equal(res.status, 401)
  assert.equal(res.headers.get("strict-transport-security"), "max-age=31536000; includeSubDomains")
  assert.equal(lines.length, 1)
  assert.deepEqual({ ...JSON.parse(lines[0]), at: "" }, { at: "", event: "sign_in", who: JSON.parse(lines[0]).who, ip: "203.0.113.7", ok: false })
  assert.equal((await handler(new Request(`${BASE}/me`), { incoming: { socket: { remoteAddress: "10.0.0.5" } } })).status, 401, "the guard still answers")
})
