import { argon2, randomBytes, timingSafeEqual } from "node:crypto"
import { DatabaseSync } from "node:sqlite"
import { betterAuth } from "better-auth"
import { createAuthMiddleware, getSessionFromCtx } from "better-auth/api"
import { getMigrations } from "better-auth/db/migration"
import { genericOAuth, twoFactor } from "better-auth/plugins"

export type Mail = { kind: "verify" | "reset"; to: string; url: string; token: string }
export type Env = {
  baseURL: string // the public origin, https in production
  secret: string // at least 32 random bytes, from the environment
  db: DatabaseSync
  sendMail: (mail: Mail) => Promise<void> // a fake in tests, a real sender in production
  idp?: { discoveryUrl: string; clientId: string; clientSecret: string }
}

// @step database
export function openDatabase(file: string): DatabaseSync {
  const db = new DatabaseSync(file)
  db.exec("pragma journal_mode = wal; pragma foreign_keys = on")
  db.exec(`create table if not exists audit_event (
    id integer primary key, at text not null, event text not null,
    user_id text, ip text, ok integer not null)`)
  db.exec(`create table if not exists used_totp (
    user_id text not null, code text not null, at integer not null,
    primary key (user_id, code))`)
  return db
}
// @end

// @step passwords
// Argon2id, 64 MiB of memory, 3 passes, 4 lanes, written as a standard PHC string.
const COST = { memory: 65536, passes: 3, parallelism: 4, tagLength: 32 }
const argon = (password: string, nonce: Buffer, c = COST) =>
  new Promise<Buffer>((resolve, reject) =>
    argon2("argon2id", { message: password.normalize("NFKC"), nonce, ...c }, (e, key) => (e ? reject(e) : resolve(key))))

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16)
  const key = await argon(password, salt)
  const b64 = (b: Buffer) => b.toString("base64").replace(/=+$/, "")
  return `$argon2id$v=19$m=${COST.memory},t=${COST.passes},p=${COST.parallelism}$${b64(salt)}$${b64(key)}`
}

export async function verifyPassword({ hash, password }: { hash: string; password: string }): Promise<boolean> {
  const m = /^\$argon2id\$v=19\$m=(\d+),t=(\d+),p=(\d+)\$([^$]+)\$([^$]+)$/.exec(hash)
  if (!m) return false
  const [salt, want] = [Buffer.from(m[4], "base64"), Buffer.from(m[5], "base64")]
  const got = await argon(password, salt, { memory: +m[1], passes: +m[2], parallelism: +m[3], tagLength: want.length })
  return got.length === want.length && timingSafeEqual(got, want)
}
// @end

// @step email
// Better Auth builds the link and the token. We only deliver them.
const mailer = (env: Env) => ({
  emailVerification: {
    sendOnSignUp: true,
    expiresIn: 60 * 60, // the link works for one hour
    sendVerificationEmail: ({ user, url, token }: { user: { email: string }; url: string; token: string }) =>
      env.sendMail({ kind: "verify", to: user.email, url, token }),
  },
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true, // no session until the address is proven
    minPasswordLength: 10, // at least 10; 128 is the default maximum
    resetPasswordTokenExpiresIn: 60 * 15, // the reset link works for fifteen minutes
    revokeSessionsOnPasswordReset: true, // a reset signs every device out
    password: { hash: hashPassword, verify: verifyPassword },
    sendResetPassword: ({ user, url, token }: { user: { email: string }; url: string; token: string }) =>
      env.sendMail({ kind: "reset", to: user.email, url, token }),
  },
})
// @end

// @step two-factor
// Better Auth checks the code but accepts the same code again at the next sign-in.
// So we spend each code once per user. The primary key makes the second use fail.
const replayGuard = (db: DatabaseSync) =>
  createAuthMiddleware(async (ctx) => {
    if (ctx.path !== "/two-factor/verify-totp") return
    const challenge = await ctx.getSignedCookie(ctx.context.createAuthCookie("two_factor").name, ctx.context.secret)
    const pending = challenge ? await ctx.context.internalAdapter.findVerificationValue(challenge) : null
    const userId = (await getSessionFromCtx(ctx).catch(() => null))?.user.id ?? pending?.value
    if (!userId) return // not signed in and no challenge: Better Auth rejects it
    db.prepare("delete from used_totp where at < ?").run(Date.now() - 120_000)
    try {
      db.prepare("insert into used_totp values (?, ?, ?)").run(userId, String(ctx.body.code), Date.now())
    } catch {
      throw ctx.error("UNAUTHORIZED", { message: "Invalid code" })
    }
  })

const totp = twoFactor({
  issuer: "example.com", // shown in the authenticator app
  totpOptions: { digits: 6, period: 30 },
  // five wrong codes end the challenge; ten in a row lock the account for fifteen minutes (the defaults)
})
// @end

// @step oidc
const oidc = (idp: NonNullable<Env["idp"]>) =>
  genericOAuth({
    config: [{
      providerId: "idp",
      ...idp,
      scopes: ["openid", "email", "profile"],
      pkce: true, // a code verifier per login
      requireIdTokenVerification: true, // signature, issuer, audience and nonce are all checked
    }],
  })
// @end

// @step audit
const audited = ["/sign-up/email", "/sign-in/email", "/sign-in/social", "/sign-out", "/verify-email",
  "/request-password-reset", "/reset-password", "/two-factor/enable", "/two-factor/verify-totp"]

const auditTrail = (db: DatabaseSync) =>
  createAuthMiddleware(async (ctx) => {
    if (!audited.includes(ctx.path) && !ctx.path.startsWith("/callback/")) return
    const user = ctx.context.newSession?.user ?? ctx.context.session?.user
    const ip = ctx.headers?.get("x-forwarded-for") ?? null
    const ok = ctx.context.returned instanceof Error ? 0 : 1
    // The event name and the user id. Never the password, the code or a token.
    db.prepare("insert into audit_event (at, event, user_id, ip, ok) values (?, ?, ?, ?, ?)")
      .run(new Date().toISOString(), ctx.path, user?.id ?? null, ip, ok)
  })
// @end

// @step sessions
const sessions = {
  expiresIn: 60 * 60 * 24 * 7, // seven days
  updateAge: 60 * 60 * 24, // push the expiry forward at most once a day
  freshAge: 60 * 15, // "fresh" for sensitive actions: fifteen minutes after sign-in
}
// @end

// @step cookies
const cookies = {
  useSecureCookies: false, // we choose the names ourselves, so no automatic __Secure- prefix
  defaultCookieAttributes: { secure: true, httpOnly: true, sameSite: "lax" as const, path: "/" },
  cookies: {
    session_token: { name: "__Host-session" }, // __Host-: Secure, Path=/, no Domain
    two_factor: { name: "__Host-two-factor" },
  },
  ipAddress: { ipAddressHeaders: ["x-forwarded-for"] }, // list only a header your proxy overwrites
}
// @end

// @step csrf
// Both checks are on by default. Saying so out loud keeps them on if a default ever changes.
const csrf = { disableCSRFCheck: false, disableOriginCheck: false }
// @end

// @step limits
const rateLimit = {
  enabled: true, // off by default outside production
  storage: "database" as const, // the memory store is per process
  window: 60,
  max: 100, // sign-in and sign-up paths are tighter by default: 3 per 10 seconds
  customRules: { "/sign-in/email": { window: 60, max: 10 } }, // ten tries a minute per address
}
// @end

// @step build
export const authOptions = (env: Env) => ({
  appName: "example.com",
  baseURL: env.baseURL,
  secret: env.secret,
  database: env.db,
  ...mailer(env),
  session: sessions,
  advanced: { ...cookies, ...csrf },
  trustedOrigins: [env.baseURL],
  rateLimit,
  verification: { storeIdentifier: "hashed" as const }, // reset tokens are hashed at rest
  hooks: { before: replayGuard(env.db), after: auditTrail(env.db) },
  plugins: [totp, ...(env.idp ? [oidc(env.idp)] : [])],
})

export async function createAuth(env: Env, options = authOptions(env)) {
  const { runMigrations } = await getMigrations(options) // creates the tables Better Auth needs
  await runMigrations()
  return betterAuth(options)
}
// @end
