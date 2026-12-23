// Shared by the Better Auth tests: a fake mailbox, a fake identity provider, a clock-free TOTP.
import { createHash, createHmac, generateKeyPairSync, randomBytes, sign } from "node:crypto"
import { DatabaseSync } from "node:sqlite"
import { Hono } from "hono"
import { authOptions, createAuth, openDatabase, type Mail } from "../src/authconfig.ts"
import { createApp } from "../src/authroutes.ts"
import { browser } from "../src/authclient.ts"

export const BASE = "https://example.com"
export const IDP = "https://idp.example.test"

const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"
export function totp(otpauth: string, stepsAhead = 0, now = Date.now()): string {
  const secret = new URL(otpauth).searchParams.get("secret")!
  let bits = ""
  for (const ch of secret) bits += B32.indexOf(ch).toString(2).padStart(5, "0")
  const key = Buffer.from(bits.match(/.{8}/g)!.map((b) => parseInt(b, 2)))
  const counter = Buffer.alloc(8)
  counter.writeBigUInt64BE(BigInt(Math.floor(now / 30000) + stepsAhead))
  const h = createHmac("sha1", key).update(counter).digest()
  const o = h[19] & 15
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, "0")
}

const b64u = (b: Buffer | string) => Buffer.from(b).toString("base64url")

// A small OpenID provider that lives in this process. Tests change its fields to cheat.
export function fakeIdp() {
  const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" })
  const jwk = { ...publicKey.export({ format: "jwk" }), kid: "k1", alg: "ES256", use: "sig" }
  const codes = new Map<string, { nonce: string; challenge: string; redirect: string }>()
  const state = { sub: "idp-user-1", email: "alice@example.com", emailVerified: true, nonceOverride: "" as string, issuer: IDP, audience: "learn-client", lifetime: 300, signer: privateKey }
  const app = new Hono()
  app.get("/.well-known/openid-configuration", (c) => c.json({
    issuer: IDP, authorization_endpoint: `${IDP}/authorize`, token_endpoint: `${IDP}/token`,
    jwks_uri: `${IDP}/jwks`, userinfo_endpoint: `${IDP}/userinfo`, id_token_signing_alg_values_supported: ["ES256"],
  }))
  app.get("/jwks", (c) => c.json({ keys: [jwk] }))
  app.get("/authorize", (c) => {
    const q = c.req.query()
    const code = randomBytes(12).toString("hex")
    codes.set(code, { nonce: q.nonce, challenge: q.code_challenge, redirect: q.redirect_uri })
    return c.redirect(`${q.redirect_uri}?code=${code}&state=${encodeURIComponent(q.state)}`)
  })
  app.post("/token", async (c) => {
    const f = await c.req.formData()
    const entry = codes.get(String(f.get("code")))
    codes.delete(String(f.get("code"))) // a code works once
    const verifier = String(f.get("code_verifier"))
    if (!entry || createHash("sha256").update(verifier).digest("base64url") !== entry.challenge) return c.json({ error: "invalid_grant" }, 400)
    const now = Math.floor(Date.now() / 1000)
    const head = b64u(JSON.stringify({ alg: "ES256", kid: "k1", typ: "JWT" }))
    const body = b64u(JSON.stringify({
      iss: state.issuer, aud: state.audience, sub: state.sub, iat: now, exp: now + state.lifetime,
      nonce: state.nonceOverride || entry.nonce, email: state.email, email_verified: state.emailVerified, name: "Alice",
    }))
    const sig = sign("sha256", Buffer.from(`${head}.${body}`), { key: state.signer, dsaEncoding: "ieee-p1363" })
    return c.json({ access_token: "at-" + randomBytes(6).toString("hex"), token_type: "Bearer", expires_in: 300, id_token: `${head}.${body}.${b64u(sig)}` })
  })
  app.get("/userinfo", (c) => c.json({ sub: state.sub, email: state.email, email_verified: state.emailVerified, name: "Alice" }))
  return { app, state }
}

const realFetch = globalThis.fetch
export function routeFetchTo(idp: Hono) {
  globalThis.fetch = (async (input: any, init?: any) => {
    const req = new Request(input, init)
    return new URL(req.url).origin === IDP ? await idp.fetch(req) : realFetch(input, init)
  }) as typeof fetch
}

export async function setup(withIdp = false, tweak?: (o: ReturnType<typeof authOptions>) => void) {
  const db: DatabaseSync = openDatabase(":memory:")
  const outbox: Mail[] = []
  const idp = fakeIdp()
  if (withIdp) routeFetchTo(idp.app)
  const env = {
    baseURL: BASE, secret: randomBytes(32).toString("base64"), db,
    sendMail: async (m: Mail) => { outbox.push(m) },
    idp: withIdp ? { discoveryUrl: `${IDP}/.well-known/openid-configuration`, clientId: "learn-client", clientSecret: "s3cret" } : undefined,
  }
  const options = authOptions(env)
  // copy the nested settings first: they are shared constants, and a test must not change them for the next test
  Object.assign(options, { advanced: structuredClone(options.advanced), rateLimit: structuredClone(options.rateLimit), emailAndPassword: { ...options.emailAndPassword }, hooks: { ...options.hooks } })
  tweak?.(options) // the break-it tests turn one setting off here
  const auth = await createAuth(env, options)
  const app = createApp(auth, BASE)
  let n = 0
  // every browser gets its own address, so the rate limiter does not mix tests up
  const newBrowser = (ip = `10.0.0.${++n}`) => browser((p, i) => app.request(BASE + p, i), BASE, ip)
  return { auth, app, db, outbox, newBrowser, idp }
}
