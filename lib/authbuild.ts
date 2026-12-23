// Numbers and small decisions for "Building it: Better Auth and FastAPI".
// The rows and cookies in STEPS were captured by running both stacks in examples/auth-e2e (the journey in authclient).
// The lab results in LAB come from the matrix tests in examples/auth-e2e/node/test/authconfig.test.ts and
// python/tests/test_authconfig.py: each setting off in turn, five attacks, and only its own attack gets in.
// The decision functions below are the ones the exercises ask for, in the same form.

export const BASE = "https://example.com"
export const ME = "alice@example.com"

// ---- small decisions ---------------------------------------------------------------------------------------------

export function hasFlag(setCookie: string, flag: string): boolean {
  return setCookie.split(";").slice(1).some((p) => p.trim().toLowerCase() === flag.toLowerCase())
}

// The browser accepts a __Host- cookie only if it is Secure, has Path=/ and has no Domain.
export function hostPrefixOk(setCookie: string): boolean {
  const attrs = setCookie.split(";").slice(1).map((p) => p.trim().toLowerCase())
  return setCookie.startsWith("__Host-") && attrs.includes("secure") && attrs.includes("path=/") && !attrs.some((a) => a.startsWith("domain="))
}

// Safe methods are allowed. Anything else must not be cross-site and must not name another origin.
export function originAllowed(method: string, origin: string, fetchSite: string, base: string): boolean {
  if (["GET", "HEAD", "OPTIONS"].includes(method)) return true
  if (fetchSite !== "" && fetchSite !== "same-origin" && fetchSite !== "none") return false
  return origin === "" || origin === base
}

// A fixed window: count requests since windowStart. Returns [allowed, count, windowStart].
export function rateStep(count: number, windowStart: number, now: number, limit: number, window: number): [boolean, number, number] {
  if (count === 0 || now - windowStart >= window) return [true, 1, now]
  if (count >= limit) return [false, count, windowStart]
  return [true, count + 1, windowStart]
}

// Where to send the browser after login: a path on this site, or an origin we trust. Anything else goes home.
export function safeRedirect(target: string, allowed: string[]): string {
  if (target.startsWith("/")) return target.startsWith("//") || target.startsWith("/\\") ? "/" : target
  return allowed.some((o) => target === o || ["/", "?", "#"].some((c) => target.startsWith(o + c))) ? target : "/"
}

export function tokenState(expiresAt: number, usedAt: number | null, now: number): "ok" | "used" | "expired" {
  if (usedAt !== null) return "used"
  return expiresAt > now ? "ok" : "expired"
}

// A session is pushed forward at most once a day: when more than a day has passed since the last push.
export function slideExpiry(expiresAt: number, now: number, ttl: number): number {
  return expiresAt - now < ttl - 86400 ? now + ttl : expiresAt
}

// The Set-Cookie header each library writes for the session cookie, from the flags it was given.
export function betterAuthCookie(value: string, flags: { httpOnly: boolean; secure: boolean }): string {
  return `__Host-session=${value}; Max-Age=604800; Path=/` + (flags.httpOnly ? "; HttpOnly" : "") + (flags.secure ? "; Secure" : "") + "; SameSite=Lax"
}
export function starletteCookie(value: string, flags: { httpOnly: boolean; secure: boolean }): string {
  return `__Host-session=${value}` + (flags.httpOnly ? "; HttpOnly" : "") + "; Max-Age=604800; Path=/; SameSite=lax" + (flags.secure ? "; Secure" : "")
}

// ---- facts about the two stacks (each read from the pinned source, or measured) ------------------------------------

export const DAY = 86400
export const SESSION_TTL = 7 * DAY
export const PHC_EXAMPLE = "$argon2id$v=19$m=65536,t=3,p=4$aihWFzYaRpQOCOrMaEYxbA$FkkCiZkMVl2uHBPtU42MnhEMqceQXWDQoC7trMynOlY"

export function parsePhc(h: string) {
  const m = /^\$(argon2id)\$v=(\d+)\$m=(\d+),t=(\d+),p=(\d+)\$([^$]+)\$([^$]+)$/.exec(h)
  if (!m) return null
  return { algorithm: m[1], version: +m[2], memoryKiB: +m[3], passes: +m[4], lanes: +m[5], salt: m[6], tag: m[7] }
}
// Better Auth's own default: scrypt with N = 16384, r = 16, p = 1, a 64-byte key (@better-auth/utils 0.5.3).
// Memory for scrypt is 128 * N * r bytes.
export const SCRYPT = { n: 16384, r: 16, p: 1, memoryMiB: (128 * 16384 * 16) / 2 ** 20 }
// OWASP Password Storage cheat sheet: scrypt at least N = 2^17, r = 8, p = 1 (128 MiB); Argon2id at least 19 MiB, 2 passes, 1 lane.
export const OWASP = { scryptMemoryMiB: (128 * 2 ** 17 * 8) / 2 ** 20, argonMinMemoryMiB: 19 }

export type Row = { label: string; ts: string; py: string }
export const DEFAULTS: Row[] = [
  { label: "Password hash", ts: "scrypt, 32 MiB, written as salt:key in hex (we replace it with Argon2id)", py: "pwdlib: Argon2id, 64 MiB, 3 passes, 4 lanes, PHC string" },
  { label: "Session id in the table", ts: "the random token itself. The cookie adds a signature made with the server secret", py: "only a SHA-256 hash of it" },
  { label: "Session length", ts: "7 days, pushed forward when older than 1 day", py: "7 days, pushed forward when older than 1 day (our code)" },
  { label: "Cookie name", ts: "better-auth.session_token, with __Secure- added for an https base URL", py: "whatever you pass to set_cookie" },
  { label: "Cookie flags", ts: "HttpOnly, SameSite=Lax, Path=/, Secure when https or production", py: "Path=/ and SameSite=lax only. Secure and HttpOnly are off until you set them" },
  { label: "Cross-site check", ts: "Origin must be trusted when a cookie is sent; Fetch Metadata when it is not. Off when NODE_ENV is test", py: "none. We write one" },
  { label: "Rate limit", ts: "on in production only; 100 per 10 s, sign-in and sign-up 3 per 10 s; per IP, in memory", py: "none. We write one" },
  { label: "Email verification link", ts: "a signed token valid 1 hour, nothing stored, GET", py: "a random token, hash stored, POST" },
  { label: "Reset link", ts: "random token valid 1 hour, one use; stored as plain text unless verification.storeIdentifier is hashed", py: "random token, hash stored, valid 15 minutes in our code, one use" },
  { label: "TOTP", ts: "6 digits, 30 s, this period and one either side; the secret is encrypted; a code can be used again", py: "pyotp: 6 digits, 30 s; we allow one either side and spend each code once" },
  { label: "Wrong codes at sign-in", ts: "5 per challenge, then 10 in a row lock the account for 15 minutes", py: "5 per challenge (our code)" },
]

// ---- what is in the database and the cookie jar after each step -----------------------------------------------------

export type State = { users: string; accounts: string; sessions: string; tokens: string; factor: string; audit: number; jar: string }
export type Step = { id: string; title: string; request: string; ts: State; py: State }
const none = "none"
export const STEPS: Step[] = [
  {
    id: "sign-up", title: "Sign up", request: "POST sign-up with a name, the email and the password",
    ts: { users: "alice, email not verified", accounts: "credential, with an Argon2id hash", sessions: none, tokens: "none: the link is a signed token, nothing is stored", factor: none, audit: 1, jar: none },
    py: { users: "alice, unverified", accounts: "password, with an Argon2id hash", sessions: none, tokens: "1 row: verify_email, hash of the token", factor: none, audit: 1, jar: none },
  },
  {
    id: "verify", title: "Open the link in the email", request: "Better Auth: GET verify-email. FastAPI: POST verify-email with the token",
    ts: { users: "alice, email verified", accounts: "credential", sessions: none, tokens: none, factor: none, audit: 2, jar: none },
    py: { users: "alice, active", accounts: "password", sessions: none, tokens: "1 row, marked used", factor: none, audit: 2, jar: none },
  },
  {
    id: "sign-in", title: "Sign in", request: "POST sign-in with the email and the password",
    ts: { users: "alice, verified", accounts: "credential", sessions: "1 row, holding the random token", tokens: none, factor: none, audit: 3, jar: "__Host-session" },
    py: { users: "alice, active", accounts: "password", sessions: "1 row, holding only the hash", tokens: "verify_email, used", factor: none, audit: 3, jar: "__Host-session" },
  },
  {
    id: "enable", title: "Start two-factor", request: "POST two-factor/enable with the password again",
    ts: { users: "alice, verified", accounts: "credential", sessions: "1 row", tokens: none, factor: "1 row, secret encrypted, not verified", audit: 4, jar: "__Host-session" },
    py: { users: "alice, active", accounts: "password", sessions: "1 row", tokens: "verify_email, used", factor: "1 row, secret encrypted, not confirmed", audit: 3, jar: "__Host-session" },
  },
  {
    id: "confirm", title: "Confirm with a first code", request: "POST a code from the authenticator app",
    ts: { users: "alice, two-factor on", accounts: "credential", sessions: "1 row, replaced by a new token", tokens: none, factor: "verified", audit: 5, jar: "__Host-session" },
    py: { users: "alice, active", accounts: "password", sessions: "1 row, unchanged", tokens: "verify_email, used", factor: "confirmed", audit: 4, jar: "__Host-session" },
  },
  {
    id: "sign-out", title: "Sign out", request: "POST sign-out",
    ts: { users: "alice, two-factor on", accounts: "credential", sessions: "0 rows: deleted", tokens: none, factor: "verified", audit: 6, jar: "cleared" },
    py: { users: "alice, active", accounts: "password", sessions: "0 rows: deleted", tokens: "verify_email, used", factor: "confirmed", audit: 5, jar: "cleared" },
  },
  {
    id: "challenge", title: "Sign in again", request: "POST sign-in: the password is right, so the server asks for a code",
    ts: { users: "alice", accounts: "credential", sessions: "0 rows: no session yet", tokens: "2 rows: the pending login and its attempt counter, hashed", factor: "verified", audit: 7, jar: "__Host-two-factor" },
    py: { users: "alice", accounts: "password", sessions: "0 rows: no session yet", tokens: "adds 1 row: two_factor, a ten-minute pass", factor: "confirmed", audit: 6, jar: "__Host-two-factor" },
  },
  {
    id: "code", title: "Send the code", request: "POST the next code from the app",
    ts: { users: "alice", accounts: "credential", sessions: "1 row", tokens: "0 rows: the pending login is spent", factor: "verified", audit: 8, jar: "__Host-session" },
    py: { users: "alice", accounts: "password", sessions: "1 row", tokens: "the two_factor pass is marked used", factor: "confirmed", audit: 7, jar: "__Host-session" },
  },
  {
    id: "forgot", title: "Forgot the password", request: "POST request a reset link",
    ts: { users: "alice", accounts: "credential", sessions: "1 row", tokens: "1 row: the reset token, hashed", factor: "verified", audit: 9, jar: "__Host-session" },
    py: { users: "alice", accounts: "password", sessions: "1 row", tokens: "adds 1 row: reset_password, hash of the token", factor: "confirmed", audit: 8, jar: "__Host-session" },
  },
  {
    id: "reset", title: "Choose a new password", request: "POST the token and the new password",
    ts: { users: "alice", accounts: "credential, new hash", sessions: "0 rows: every session revoked", tokens: "0 rows: spent", factor: "verified", audit: 10, jar: "__Host-session (now useless)" },
    py: { users: "alice", accounts: "password, new hash", sessions: "0 rows: every session deleted", tokens: "reset_password, used", factor: "confirmed", audit: 9, jar: "__Host-session (now useless)" },
  },
  {
    id: "oidc", title: "Sign in with the provider", request: "Redirect out, then the provider sends the browser back with a code and the state",
    ts: { users: "alice (same row, matched by verified email)", accounts: "credential and idp", sessions: "1 row", tokens: "the state row is spent", factor: "verified", audit: 12, jar: "__Host-session" },
    py: { users: "alice (same row, matched by verified email)", accounts: "password and idp", sessions: "1 row", tokens: "the oidc_logins row is marked used", factor: "confirmed", audit: 10, jar: "__Host-session" },
  },
]

// ---- the lab ------------------------------------------------------------------------------------------------------

export type Attack = { id: string; name: string; test: string }
export const ATTACKS: Attack[] = [
  { id: "csrf", name: "A page on another site posts to sign-out with Alice's cookie", test: "cross-site POST" },
  { id: "script", name: "A script in the page reads the session cookie", test: "cookie flags" },
  { id: "guess", name: "Eleven password guesses in a row, the last one right", test: "rate limit" },
  { id: "unproven", name: "Someone signs up with Alice's address and signs in at once", test: "email verification" },
  { id: "replay", name: "A code Alice just used signs a second person in", test: "replayed TOTP code" },
]
export type Switch = { id: string; label: string; ts: string; py: string; opens: string }
export const SWITCHES: Switch[] = [
  { id: "csrf", label: "Origin check", ts: "advanced: { disableCSRFCheck: true, disableOriginCheck: true }", py: "Settings(check_origin=False)", opens: "csrf" },
  { id: "script", label: "HttpOnly flag", ts: "defaultCookieAttributes: { httpOnly: false }", py: "Settings(cookie_httponly=False)", opens: "script" },
  { id: "guess", label: "Rate limit", ts: "rateLimit: { enabled: false }", py: "Settings(limit_attempts=False)", opens: "guess" },
  { id: "unproven", label: "Email verification", ts: "emailAndPassword: { requireEmailVerification: false }", py: "Settings(require_verified=False)", opens: "unproven" },
  { id: "replay", label: "One use per TOTP code", ts: "remove the before hook (our replay guard)", py: "Settings(spend_totp_codes=False)", opens: "replay" },
]
// The attack that works with exactly this switch off (everything else on): the matrix test checks all 25 cells and the all-on row.
export const attackWorks = (off: string[], attack: string): boolean => off.some((id) => SWITCHES.find((s) => s.id === id)!.opens === attack)

// ---- the request map ----------------------------------------------------------------------------------------------

export type Layer = "origin" | "limit" | "library" | "guard"
export type Route = { id: string; label: string; ts: string; py: string; layers: Layer[]; writes: string; cookie: string }
export const LAYERS: Record<Layer, string> = {
  origin: "Cross-site check: is this request from our own pages?",
  limit: "Rate limit: has this address tried too often?",
  library: "The library step: hash, token, code or state work",
  guard: "Session check: is there a live session row?",
}
export const ROUTES: Route[] = [
  { id: "sign-up", label: "Sign up", ts: "POST /api/auth/sign-up/email", py: "POST /auth/sign-up", layers: ["origin", "limit", "library"], writes: "a user, a password account, a verification token", cookie: "none" },
  { id: "verify", label: "Verify the email", ts: "GET /api/auth/verify-email", py: "POST /auth/verify-email", layers: ["library"], writes: "marks the user verified, spends the token", cookie: "none" },
  { id: "sign-in", label: "Sign in", ts: "POST /api/auth/sign-in/email", py: "POST /auth/sign-in", layers: ["origin", "limit", "library"], writes: "a session row, or a pending two-factor login", cookie: "the session cookie, or the two-factor cookie" },
  { id: "me", label: "Who am I", ts: "GET /me", py: "GET /me", layers: ["guard"], writes: "nothing, except a push of the expiry once a day", cookie: "none" },
  { id: "notes", label: "Save a note", ts: "POST /notes", py: "POST /notes", layers: ["origin", "guard"], writes: "the note, for the signed-in user only", cookie: "none" },
  { id: "totp", label: "Send a TOTP code", ts: "POST /api/auth/two-factor/verify-totp", py: "POST /auth/two-factor/verify", layers: ["origin", "limit", "library"], writes: "spends the code, ends the pending login, creates a session", cookie: "the session cookie" },
  { id: "reset", label: "Reset the password", ts: "POST /api/auth/reset-password", py: "POST /auth/password/reset", layers: ["origin", "library"], writes: "a new hash, the token spent, every session deleted", cookie: "none" },
  { id: "sign-out", label: "Sign out", ts: "POST /api/auth/sign-out", py: "POST /auth/sign-out", layers: ["origin", "guard"], writes: "deletes the session row", cookie: "clears the session cookie" },
]
