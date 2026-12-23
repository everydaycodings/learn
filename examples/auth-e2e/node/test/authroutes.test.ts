import test from "node:test"
import { generateKeyPairSync } from "node:crypto"
import assert from "node:assert/strict"
import { setup, totp, BASE, IDP } from "./helpers.ts"

const PW = "correct horse battery"
const ME = "alice@example.com"
type Ctx = Awaited<ReturnType<typeof setup>>

async function verifiedAlice(ctx: Ctx, b = ctx.newBrowser()) {
  await b.post("/api/auth/sign-up/email", { name: "Alice", email: ME, password: PW })
  const link = new URL(ctx.outbox.at(-1)!.url)
  await b.get(link.pathname + link.search)
  return b
}
const signIn = (b: ReturnType<Ctx["newBrowser"]>, password = PW) => b.post("/api/auth/sign-in/email", { email: ME, password })

async function withTotp(ctx: Ctx) {
  const b = await verifiedAlice(ctx)
  await signIn(b)
  const { totpURI } = await (await b.post("/api/auth/two-factor/enable", { password: PW })).json()
  assert.equal((await b.post("/api/auth/two-factor/verify-totp", { code: totp(totpURI) })).status, 200)
  await b.post("/api/auth/sign-out", {})
  return totpURI
}

test("a wrong password and an unknown email get the same answer", async () => {
  const ctx = await setup()
  await verifiedAlice(ctx)
  const wrong = await signIn(ctx.newBrowser(), "not the password")
  const unknown = await ctx.newBrowser().post("/api/auth/sign-in/email", { email: "nobody@example.com", password: PW })
  assert.equal(wrong.status, 401)
  assert.equal(unknown.status, 401)
  assert.equal(await wrong.text(), await unknown.text())
  assert.deepEqual(wrong.headers.getSetCookie(), [])
})

test("an existing address cannot be found through sign-up", async () => {
  const ctx = await setup()
  await verifiedAlice(ctx)
  const again = await ctx.newBrowser().post("/api/auth/sign-up/email", { name: "Someone", email: ME, password: "another password" })
  assert.equal(again.status, 200)
  const body = await again.json()
  assert.equal(body.user.email, ME)
  assert.equal(body.token, null)
  assert.deepEqual(again.headers.getSetCookie(), [])
  assert.equal((await signIn(ctx.newBrowser(), "another password")).status, 401, "and it did not change the password")
})

test("an unverified email cannot sign in, even with the right password", async () => {
  const ctx = await setup()
  const b = ctx.newBrowser()
  await b.post("/api/auth/sign-up/email", { name: "Alice", email: ME, password: PW })
  const res = await signIn(b)
  assert.equal(res.status, 403)
  assert.deepEqual(res.headers.getSetCookie(), [])
  assert.equal((await b.get("/me")).status, 401)
  assert.equal(ctx.db.prepare("select count(*) as n from session").get()!.n, 0)
})

test("a tampered verification link does not verify", async () => {
  const ctx = await setup()
  const b = ctx.newBrowser()
  await b.post("/api/auth/sign-up/email", { name: "Alice", email: ME, password: PW })
  const { token } = ctx.outbox[0]
  const bad = token.slice(0, -2) + (token.endsWith("AA") ? "BB" : "AA")
  const res = await b.get(`/api/auth/verify-email?token=${bad}&callbackURL=/`)
  assert.equal(res.headers.get("location"), "/?error=INVALID_TOKEN")
  assert.equal((await signIn(b)).status, 403)
  assert.equal((ctx.db.prepare("select emailVerified as v from user").get() as any).v, 0)
})

test("a reset token works once, and the old sessions die with the old password", async () => {
  const ctx = await setup()
  const b = await verifiedAlice(ctx)
  await signIn(b)
  const unknown = await b.post("/api/auth/request-password-reset", { email: "nobody@example.com", redirectTo: "/reset" })
  const known = await b.post("/api/auth/request-password-reset", { email: ME, redirectTo: "/reset" })
  assert.equal(await unknown.text(), await known.text(), "same words for a known and an unknown address")
  const reset = ctx.outbox.filter((m) => m.kind === "reset")
  assert.equal(reset.length, 1, "only the real address got an email")
  const { token } = reset[0]
  assert.equal((await b.post("/api/auth/reset-password", { newPassword: "brand new passphrase", token })).status, 200)
  assert.equal((await b.post("/api/auth/reset-password", { newPassword: "second try passphrase", token })).status, 400, "the token is spent")
  assert.equal((await b.get("/me")).status, 401, "the session from before the reset is gone")
  assert.equal((await signIn(ctx.newBrowser(), PW)).status, 401)
  assert.equal((await signIn(ctx.newBrowser(), "brand new passphrase")).status, 200)
})

test("an expired reset token is refused", async () => {
  const ctx = await setup()
  const b = await verifiedAlice(ctx)
  await b.post("/api/auth/request-password-reset", { email: ME, redirectTo: "/reset" })
  ctx.db.prepare("update verification set expiresAt = ?").run(new Date(Date.now() - 1000).toISOString())
  const res = await b.post("/api/auth/reset-password", { newPassword: "brand new passphrase", token: ctx.outbox.at(-1)!.token })
  assert.equal(res.status, 400)
})

test("a session is dead after sign-out, even for someone holding the cookie", async () => {
  const ctx = await setup()
  const b = await verifiedAlice(ctx)
  await signIn(b)
  const stolen = [...b.jar].map(([k, v]) => `${k}=${v}`).join("; ")
  assert.equal((await b.get("/me")).status, 200)
  assert.equal((await b.post("/api/auth/sign-out", {})).status, 200)
  assert.equal(ctx.db.prepare("select count(*) as n from session").get()!.n, 0)
  const replay = await ctx.app.request(BASE + "/me", { headers: { cookie: stolen } })
  assert.equal(replay.status, 401)
})

test("a forged, unsigned or expired cookie is not a session", async () => {
  const ctx = await setup()
  const b = await verifiedAlice(ctx)
  await signIn(b)
  const [, value] = [...b.jar].find(([k]) => k === "__Host-session")!
  const [token, sig] = decodeURIComponent(value).split(".")
  const get = (cookie: string) => ctx.app.request(BASE + "/me", { headers: { cookie } })
  assert.equal((await get(`__Host-session=${value}`)).status, 200, "the real one works")
  assert.equal((await get(`__Host-session=${token}`)).status, 401, "the token without its signature")
  assert.equal((await get(`__Host-session=${encodeURIComponent(token + "." + "A".repeat(sig.length))}`)).status, 401, "a made-up signature")
  assert.equal((await get(`__Host-session=${encodeURIComponent("x".repeat(32) + "." + sig)}`)).status, 401, "a made-up token")
  assert.equal((await get(`better-auth.session_token=${value}`)).status, 401, "the right value under the wrong name")
  ctx.db.prepare("update session set expiresAt = ?").run(new Date(Date.now() - 1000).toISOString())
  assert.equal((await get(`__Host-session=${value}`)).status, 401, "expired")
})

test("protected routes need a session and refuse other sites", async () => {
  const ctx = await setup()
  assert.equal((await ctx.newBrowser().get("/notes")).status, 401)
  assert.equal((await ctx.newBrowser().post("/notes", { text: "x" })).status, 401)
  const b = await verifiedAlice(ctx)
  await signIn(b)
  assert.equal((await b.post("/notes", { text: "mine" })).status, 201)
  const cookie = [...b.jar].map(([k, v]) => `${k}=${v}`).join("; ")
  const json = { "content-type": "application/json", cookie }
  const post = (path: string, headers: Record<string, string>) => ctx.app.request(BASE + path, { method: "POST", headers: { ...json, ...headers }, body: JSON.stringify({ text: "x" }) })
  assert.equal((await post("/notes", { origin: "https://evil.example" })).status, 403, "other origin")
  assert.equal((await post("/notes", { "sec-fetch-site": "cross-site" })).status, 403, "browser says cross-site")
  assert.equal((await post("/api/auth/sign-out", { origin: "https://evil.example" })).status, 403, "Better Auth's own check")
  assert.equal((await post("/api/auth/sign-out", {})).status, 403, "a cookie with no Origin at all")
  assert.equal((await b.get("/me")).status, 200, "still signed in after all of that")
  assert.deepEqual(await (await b.get("/notes")).json(), { notes: ["mine"] })
})

test("routes we did not choose to expose are not there", async () => {
  const ctx = await setup()
  const b = await verifiedAlice(ctx)
  await signIn(b)
  for (const [m, p] of [["POST", "/api/auth/delete-user"], ["GET", "/api/auth/list-sessions"], ["POST", "/api/auth/change-email"], ["GET", "/api/auth/get-session"]])
    assert.equal((await b.request(m, p, m === "POST" ? {} : undefined)).status, 404, p)
})

test("a wrong TOTP code, and a code used before, are refused", async () => {
  const ctx = await setup()
  const uri = await withTotp(ctx)
  // the code spent at enrolment cannot be used again at sign-in
  const b = ctx.newBrowser()
  await signIn(b)
  const spent = await b.post("/api/auth/two-factor/verify-totp", { code: totp(uri) })
  assert.equal(spent.status, 401)
  assert.equal((await b.post("/api/auth/two-factor/verify-totp", { code: "000000" })).status, 401)
  assert.equal((await b.get("/me")).status, 401, "still no session")
  const next = totp(uri, 1)
  assert.equal((await b.post("/api/auth/two-factor/verify-totp", { code: next })).status, 200)
  // an attacker who watched the code goes in right after
  const eve = ctx.newBrowser()
  await signIn(eve)
  assert.equal((await eve.post("/api/auth/two-factor/verify-totp", { code: next })).status, 401)
})

test("five wrong codes end the challenge", async () => {
  const ctx = await setup(false, (o) => { o.rateLimit.enabled = false }) // so the code limit is what answers
  await withTotp(ctx)
  const b = ctx.newBrowser()
  await signIn(b)
  const codes: number[] = []
  for (let i = 0; i < 6; i++) codes.push((await b.post("/api/auth/two-factor/verify-totp", { code: String(100000 + i) })).status)
  assert.deepEqual(codes, [401, 401, 401, 401, 401, 400])
})

// ---- login with an identity provider -------------------------------------

async function oidcLogin(ctx: Ctx, mutate?: (callback: URL) => URL, b = ctx.newBrowser()) {
  const start = await b.post("/api/auth/sign-in/social", { provider: "idp", callbackURL: "/" })
  const { url } = await start.json()
  const hop = await ctx.idp.app.request(url) // the browser goes to the provider and logs in
  let back = new URL(hop.headers.get("location")!)
  if (mutate) back = mutate(back)
  const res = await b.get(back.pathname + back.search)
  return { b, res, authorize: new URL(url) }
}

test("login with the identity provider: the whole round trip", async () => {
  const ctx = await setup(true)
  const { b, res, authorize } = await oidcLogin(ctx)
  const q = authorize.searchParams
  assert.equal(authorize.origin, IDP)
  assert.ok(q.get("state") && q.get("nonce") && q.get("code_challenge") && q.get("code_challenge_method") === "S256" && q.get("scope")!.includes("openid"))
  assert.equal(res.status, 302)
  assert.equal(res.headers.get("location"), "/")
  const me = await (await b.get("/me")).json()
  assert.equal(me.email, ME)
  const row = ctx.db.prepare("select providerId, accountId from account").get() as any
  assert.deepEqual({ ...row }, { providerId: "idp", accountId: "idp-user-1" })
  assert.ok(ctx.db.prepare("select emailVerified as v from user").get()!.v === 1)
})

test("a callback with the wrong state does not sign anyone in", async () => {
  const ctx = await setup(true)
  const { b, res } = await oidcLogin(ctx, (u) => { u.searchParams.set("state", "x".repeat(32)); return u })
  assert.match(res.headers.get("location")!, /\/api\/auth\/error\?error=/)
  assert.equal((await b.get("/me")).status, 401)
  assert.equal(ctx.db.prepare("select count(*) as n from user").get()!.n, 0)
})

test("a callback finished by another browser is refused", async () => {
  const ctx = await setup(true)
  const attacker = ctx.newBrowser()
  const { url } = await (await attacker.post("/api/auth/sign-in/social", { provider: "idp", callbackURL: "/" })).json()
  const back = new URL((await ctx.idp.app.request(url)).headers.get("location")!)
  const victim = ctx.newBrowser() // has no state cookie
  const res = await victim.get(back.pathname + back.search)
  assert.match(res.headers.get("location")!, /\/api\/auth\/error\?error=/)
  assert.equal((await victim.get("/me")).status, 401)
})

test("a state can be used only once", async () => {
  const ctx = await setup(true)
  const b = ctx.newBrowser()
  let seen = ""
  const { res } = await oidcLogin(ctx, (u) => { seen = u.pathname + u.search; return u }, b)
  assert.equal(res.headers.get("location"), "/")
  await b.post("/api/auth/sign-out", {})
  const again = await b.get(seen)
  assert.match(again.headers.get("location")!, /\/api\/auth\/error\?error=/)
  assert.equal((await b.get("/me")).status, 401)
})

test("an ID token with the wrong nonce is refused", async () => {
  const ctx = await setup(true)
  ctx.idp.state.nonceOverride = "a nonce from some other login"
  const { b, res } = await oidcLogin(ctx)
  assert.equal(res.headers.get("location"), `${BASE}/api/auth/error?error=unable_to_get_user_info`)
  assert.equal((await b.get("/me")).status, 401)
  assert.equal(ctx.db.prepare("select count(*) as n from user").get()!.n, 0)
})

test("an ID token from the wrong issuer is refused", async () => {
  const ctx = await setup(true)
  ctx.idp.state.issuer = "https://evil.example"
  const { b, res } = await oidcLogin(ctx)
  assert.equal(res.headers.get("location"), `${BASE}/api/auth/error?error=unable_to_get_user_info`)
  assert.equal((await b.get("/me")).status, 401)
})

test("an ID token for another client, signed by another key, or expired is refused", async () => {
  const ctx = await setup(true)
  const real = ctx.idp.state.signer
  const cheats: [string, () => void][] = [
    ["audience", () => { ctx.idp.state.audience = "some-other-app" }],
    ["signature", () => { ctx.idp.state.signer = generateKeyPairSync("ec", { namedCurve: "P-256" }).privateKey }],
    ["expiry", () => { ctx.idp.state.lifetime = -120 }],
  ]
  for (const [name, cheat] of cheats) {
    cheat()
    const { b, res } = await oidcLogin(ctx)
    assert.equal(res.headers.get("location"), `${BASE}/api/auth/error?error=unable_to_get_user_info`, name)
    assert.equal((await b.get("/me")).status, 401, name)
    Object.assign(ctx.idp.state, { audience: "learn-client", lifetime: 300, signer: real })
  }
  assert.equal(ctx.db.prepare("select count(*) as n from user").get()!.n, 0)
})

test("a password set before the mailbox was proven does not survive the provider", async () => {
  const ctx = await setup(true)
  await ctx.newBrowser().post("/api/auth/sign-up/email", { name: "Mallory", email: ME, password: "mallory's password" }) // never verified
  const { b, res } = await oidcLogin(ctx)
  assert.equal(res.headers.get("location"), `${BASE}/api/auth/error?error=account_not_linked`, "Better Auth refuses to link an unverified account")
  assert.equal((await b.get("/me")).status, 401)
  assert.equal((await signIn(ctx.newBrowser(), "mallory's password")).status, 403, "and her password still cannot sign in")
})

test("an unverified email from the provider does not take over an existing account", async () => {
  const ctx = await setup(true)
  await verifiedAlice(ctx) // alice already has a password account
  ctx.idp.state.emailVerified = false
  const { b, res } = await oidcLogin(ctx)
  assert.equal(res.headers.get("location"), `${BASE}/api/auth/error?error=account_not_linked`)
  assert.equal((await b.get("/me")).status, 401, "an unverified provider email must not take over her account")
  assert.equal(ctx.db.prepare("select count(*) as n from account where providerId = 'idp'").get()!.n, 0)
})
