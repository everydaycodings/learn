import { Hono, type Context } from "hono"
import { createMiddleware } from "hono/factory"
import type { createAuth } from "./authconfig.ts"

type Auth = Awaited<ReturnType<typeof createAuth>>
type Vars = { Variables: { user: { id: string; email: string; twoFactorEnabled?: boolean | null } } }

// The only Better Auth routes this app serves. Everything else under /api/auth is a 404.
// A library ships many endpoints (change email, delete user, list sessions). Expose what you need.
const EXPOSED = [
  // @step sign-up
  "POST /sign-up/email", // name, email, password. A repeat address gets the same reply as a new one.
  // @end
  // @step verify-email
  "GET /verify-email", // the link in the email: a signed token that expires in an hour
  // @end
  // @step sign-in
  "POST /sign-in/email", // wrong password and unknown address share one 401. Unverified is a 403.
  // @end
  // @step sign-out
  "POST /sign-out", // deletes the session row, then clears the cookie
  // @end
  // @step reset
  "POST /request-password-reset", // always "if this email exists...", whether or not it does
  "GET /reset-password/*", // the link in the email: checks the token, then redirects with it
  "POST /reset-password", // new password and token. The token is spent, every session is revoked.
  // @end
  // @step totp
  "POST /two-factor/enable", // needs the password; returns the otpauth link and ten backup codes
  "POST /two-factor/verify-totp", // confirms enrolment, or finishes a sign-in that asked for a code
  // @end
  // @step oidc
  "POST /sign-in/social", // starts the login with the identity provider: state, nonce, PKCE
  "GET /callback/*", // the provider sends the browser back here
  "GET /oauth2/callback/*",
  // @end
]
const exposed = (method: string, path: string) =>
  EXPOSED.some((rule) => {
    const [m, p] = rule.split(" ")
    return m === method && (p.endsWith("*") ? path.startsWith(p.slice(0, -1)) : p === path)
  })

// @step csrf
// Better Auth checks Origin on its own routes. This covers the routes we wrote.
// A browser always sends Origin on a cross-site POST, and Sec-Fetch-Site says who started it.
const sameOrigin = (baseURL: string) =>
  createMiddleware(async (c, next) => {
    if (["GET", "HEAD", "OPTIONS"].includes(c.req.method)) return next()
    const site = c.req.header("sec-fetch-site")
    const origin = c.req.header("origin")
    if ((site && site !== "same-origin" && site !== "none") || (origin && origin !== baseURL))
      return c.json({ error: "cross-site request refused" }, 403)
    return next()
  })
// @end

// @step guard
// Put this in front of every route that needs a signed-in user. It asks Better Auth,
// which checks the signature, the database row and the expiry. There is no other way in.
const requireSession = (auth: Auth) =>
  createMiddleware<Vars>(async (c, next) => {
    const found = await auth.api.getSession({ headers: c.req.raw.headers })
    if (!found) return c.json({ error: "sign in first" }, 401)
    c.set("user", found.user)
    return next()
  })
// @end

// @step me
const me = (c: Context<Vars>) => {
  const { id, email, twoFactorEnabled } = c.get("user")
  return c.json({ id, email, twoFactor: !!twoFactorEnabled })
}
// @end

// @step notes
// An in-memory list per user. Real code would use a table with a user_id column.
const notesFor = () => {
  const byUser = new Map<string, string[]>()
  return {
    list: (c: Context<Vars>) => c.json({ notes: byUser.get(c.get("user").id) ?? [] }),
    add: async (c: Context<Vars>) => {
      const { text } = await c.req.json<{ text: string }>()
      const mine = byUser.get(c.get("user").id) ?? []
      byUser.set(c.get("user").id, [...mine, String(text).slice(0, 200)])
      return c.json({ saved: true }, 201)
    },
  }
}
// @end

// @step build
export function createApp(auth: Auth, baseURL: string) {
  const app = new Hono<Vars>()
  app.use("*", sameOrigin(baseURL))
  app.on(["GET", "POST"], "/api/auth/*", (c) => {
    const path = new URL(c.req.url).pathname.slice("/api/auth".length)
    return exposed(c.req.method, path) ? auth.handler(c.req.raw) : c.notFound()
  })
  const notes = notesFor()
  app.use("/me", requireSession(auth)).get("/me", me)
  app.use("/notes", requireSession(auth)).get("/notes", notes.list).post("/notes", notes.add)
  return app
}
// @end
