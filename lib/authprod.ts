// Numbers and decisions behind "Taking auth to production". Plain functions, no libraries, so a figure can call them.
// The same logic runs against Better Auth and FastAPI in examples/auth-e2e (prodlimits, prodaudit, prodconfig).

// ---- which address is the person at ----
const toNumber = (ip: string) => ip.split(".").reduce((n, part) => n * 256 + Number(part), 0)
const isV4 = (ip: string) => /^\d{1,3}(\.\d{1,3}){3}$/.test(ip) && ip.split(".").every((p) => Number(p) < 256)
export const inRange = (ip: string, range: string) => {
  const [net, bits = "32"] = range.split("/")
  const drop = 2 ** (32 - Number(bits))
  return isV4(ip) && Math.floor(toNumber(ip) / drop) === Math.floor(toNumber(net) / drop)
}
/** The header is believed only from a proxy we run, and read from the right. Same rule as examples/auth-e2e prodlimits. */
export function clientIp(forwarded: string, peer: string, trusted: string[]): string {
  const ours = (ip: string) => trusted.some((t) => inRange(ip, t))
  if (!ours(peer)) return peer
  const hops = forwarded.split(",").map((h) => h.trim()).filter(Boolean)
  for (let i = hops.length - 1; i >= 0; i--) {
    if (!isV4(hops[i])) return peer
    if (!ours(hops[i])) return hops[i]
  }
  return hops[0] ?? peer
}
export const PROXY = "10.0.0.5"
export const TRUSTED = ["10.0.0.0/8"]
export const ATTACKER = "203.0.113.7"
export const ALICE_IP = "198.51.100.4"

// ---- slow the guesses, never lock the account ----
export const FREE = 5
export const CAP = 900
export const delayFor = (failures: number) => (failures < FREE ? 0 : Math.min(CAP, 2 ** (failures - FREE)))
export const DELAYS = Array.from({ length: 12 }, (_, i) => ({ failure: i + 1, wait: delayFor(i + 1) }))

/** How many of `tries` wrong guesses reach the password check when each is sent at once, each with a new forged left end. */
export function guessesThrough(rule: "anyone" | "proxy", tries: number): number {
  const failures = new Map<string, number>()
  let through = 0
  for (let i = 0; i < tries; i++) {
    const header = rule === "anyone" ? `198.51.100.${i}` : `198.51.100.${i}, ${ATTACKER}`
    const ip = rule === "anyone" ? header : clientIp(header, PROXY, TRUSTED)
    if (delayFor(failures.get(ip) ?? 0) === 0) { through++; failures.set(ip, (failures.get(ip) ?? 0) + 1) }
  }
  return through
}

// ---- logs ----
const PRIVATE_KEY = /pass|token|secret|code|otp|cookie|authorization|session|key|url|link/i
const scrub = (text: string) =>
  text
    .replace(/([?&](?:[\w-]*(?:token|code|state|secret|key)[\w-]*)=)[^&\s"]+/gi, "$1[redacted]")
    .replace(/(\/reset-password\/)[^/?\s"]+/gi, "$1[redacted]")
    .replace(/(bearer\s+)[\w.~+/=-]+/gi, "$1[redacted]")
    .replace(/((?:__Host-|__Secure-)?[\w-]*(?:session|two-factor)[\w-]*=)[^;\s"]+/gi, "$1[redacted]")
export function redact(value: unknown): unknown {
  if (typeof value === "string") return scrub(value)
  if (Array.isArray(value)) return value.map(redact)
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, PRIVATE_KEY.test(k) ? "[redacted]" : redact(v)]))
  return value
}
export const RESET_MAIL_LINE = "[mail to alice@example.com] reset: https://example.com/api/auth/reset-password/DbKJHOwvloH3lzi5HGr6IDq0?callbackURL=%2Freset"

export type Row = { at: number; event: string; who: string | null; ip: string | null; ok: boolean }
export function stuffing(rows: Row[], now: number, window = 600, perIp = 10, spread = 50) {
  const failed = rows.filter((r) => r.event === "sign_in" && !r.ok && r.at > now - window && r.who && r.ip)
  const byIp = new Map<string, Set<string>>()
  for (const r of failed) byIp.set(r.ip!, (byIp.get(r.ip!) ?? new Set()).add(r.who!))
  const alerts: { kind: string; ip?: string; accounts: number; ips?: number }[] = [...byIp].filter(([, a]) => a.size >= perIp).map(([ip, a]) => ({ kind: "stuffing", ip, accounts: a.size }))
  const accounts = new Set(failed.map((r) => r.who)).size
  if (accounts >= spread && byIp.size >= spread / 2) alerts.push({ kind: "spread", accounts, ips: byIp.size })
  return alerts
}
export type Seen = { lat: number; lon: number; at: number }
export function distanceKm(a: Seen, b: Seen): number {
  const rad = Math.PI / 180
  const h = Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lon - a.lon) * rad) / 2) ** 2
  return 2 * 6371 * Math.asin(Math.sqrt(h))
}
export const impossibleTravel = (prev: Seen, now: Seen, maxKmh = 900) => {
  const km = distanceKm(prev, now)
  return km > 500 && km / Math.max((now.at - prev.at) / 3600, 1 / 60) > maxKmh
}
export const LONDON: Seen = { lat: 51.5072, lon: -0.1276, at: 0 }
export const SYDNEY: Seen = { lat: -33.8688, lon: 151.2093, at: 2 * 3600 }
export const PARIS: Seen = { lat: 48.8566, lon: 2.3522, at: 2 * 3600 }

/** The alert figure: ten failures on ten accounts from one address, then three of Alice's own typos. */
export const ALERT_ROWS: Row[] = [
  ...Array.from({ length: 10 }, (_, i): Row => ({ at: 1000 + i, event: "sign_in", who: `victim${i}`, ip: ATTACKER, ok: false })),
  ...Array.from({ length: 3 }, (_, i): Row => ({ at: 1010 + i, event: "sign_in", who: "alice", ip: ALICE_IP, ok: false })),
]

// ---- start-up checks ----
export type Env = Record<string, string | undefined>
const parse = (t: string) => { try { return new URL(t) } catch { return null } }
export function problems(env: Env): string[] {
  const out: string[] = []
  const secrets = (env.BETTER_AUTH_SECRETS ?? "").split(",").filter(Boolean).map((e) => ({ v: Number(e.slice(0, e.indexOf(":"))), s: e.slice(e.indexOf(":") + 1).trim() }))
  if (secrets.length === 0 || secrets.some((x) => !Number.isInteger(x.v) || x.v < 0)) out.push("secret: BETTER_AUTH_SECRETS is missing or not in the form 2:new,1:old")
  else if (new Set(secrets.map((x) => x.v)).size < secrets.length) out.push("secret: two secrets share a version number")
  else for (const { v, s } of secrets) {
    if (s === "better-auth-secret-12345678901234567890") out.push(`secret: version ${v} is the library's published default`)
    else if (s.length < 32) out.push(`secret: version ${v} is shorter than 32 characters`)
    else if (new Set(s).size < 10) out.push(`secret: version ${v} has fewer than 10 different characters, so no random generator made it`)
  }
  if (env.NODE_ENV !== "production") out.push(`mode: NODE_ENV is "${env.NODE_ENV ?? ""}", not "production"`)
  const url = parse(env.BASE_URL ?? "")
  if (!url) out.push("url: BASE_URL is missing or not a web address")
  else if (url.protocol !== "https:") out.push("url: BASE_URL does not start with https://")
  else if (["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) out.push("url: BASE_URL points at this machine")
  for (const o of (env.TRUSTED_ORIGINS ?? "").split(",").map((x) => x.trim()).filter(Boolean)) {
    if (o.includes("*")) out.push(`origins: "${o}" has a wildcard`)
    else if (parse(o)?.protocol !== "https:") out.push(`origins: "${o}" is not an https address`)
  }
  if (["false", "0", "no", "off"].includes((env.COOKIE_SECURE ?? "").toLowerCase())) out.push("cookies: COOKIE_SECURE turns the Secure flag off")
  if (["", "console", "test", "fake", "log"].includes((env.MAIL_SENDER ?? "").toLowerCase())) out.push("mail: MAIL_SENDER is missing or a test sender")
  return out
}
export const GOOD_ENV: Env = {
  BETTER_AUTH_SECRETS: "1:q7Gm2xV9tLpZ4wKd8RbN1cYhXs6JeUa3", NODE_ENV: "production", BASE_URL: "https://example.com",
  MAIL_SENDER: "smtp", COOKIE_SECURE: "true", TRUSTED_ORIGINS: "https://example.com",
}
/** Each knob of the validator figure: the safe value, and the unsafe value that turns it off. */
export const KNOBS: { id: string; name: string; env: string; safe: string; unsafe: string }[] = [
  { id: "secret", name: "Signing secret", env: "BETTER_AUTH_SECRETS", safe: GOOD_ENV.BETTER_AUTH_SECRETS!, unsafe: "1:changeme" },
  { id: "mode", name: "Mode", env: "NODE_ENV", safe: "production", unsafe: "development" },
  { id: "url", name: "Base URL", env: "BASE_URL", safe: "https://example.com", unsafe: "http://example.com" },
  { id: "origins", name: "Trusted origins", env: "TRUSTED_ORIGINS", safe: "https://example.com", unsafe: "*" },
  { id: "cookies", name: "Secure cookies", env: "COOKIE_SECURE", safe: "true", unsafe: "false" },
  { id: "mail", name: "Mail sender", env: "MAIL_SENDER", safe: "smtp", unsafe: "console" },
]

// ---- the break-it lab ----
export const LAB = [
  { id: "proxy", label: "Trust X-Forwarded-For from anyone", fix: "Read it only from our own proxy, from the right",
    attack: "Guess Alice's password with a new forged address each time", test: "prodlimits: real library, forged address",
    open: () => `${guessesThrough("anyone", 14)} of 14 wrong guesses reach the password check`,
    shut: () => `${guessesThrough("proxy", 14)} of 14 reach it, then every guess waits` },
  { id: "mode", label: "NODE_ENV left as development, no secret set", fix: "Refuse to start unless NODE_ENV is production and the secret is set",
    attack: "Mint a verification link with the library's published default secret", test: "prodconfig: default secret",
    open: () => "Mallory's account for alice@example.com becomes verified and she signs in (200)",
    shut: () => "The server does not start. With a secret of our own the forged link gives 403" },
  { id: "log", label: "Log the reset link", fix: "Log the event, never the link, and redact what remains",
    attack: "Read the log, use the link before Alice does", test: "prodaudit: break-it, reset link",
    open: () => "The reset gives 200 and Mallory signs in as Alice (200)",
    shut: () => "The line holds [redacted] and the reset gives 400" },
  { id: "origin", label: "Wildcard trusted origin", fix: "List each exact https origin",
    attack: "A page on evil.example posts a sign-in for Mallory's account (login CSRF)", test: "prodconfig: origins wildcard",
    open: () => "200, and the visitor's browser holds Mallory's session cookie",
    shut: () => "403 and no cookie" },
] as const
export const labWorking = (on: string[]) => LAB.filter((l) => on.includes(l.id))

// ---- the checklist: each line has a source and a proof in this lesson's tests, or says it is a manual check ----
export type Proof = { set: string; ts: string; py: string; pySet?: string } | { manual: string }
export type Item = { id: string; group: string; rule: string; asvs: string; proof: Proof }
export const GROUPS = ["Secrets", "Proxy and TLS", "Abuse", "Email", "Logging", "Data", "Release"] as const
export const CHECKLIST: Item[] = [
  { id: "secret-strong", group: "Secrets", rule: "The signing secret is random, at least 32 characters and not the library default. The server refuses to start otherwise.", asvs: "13.3.1 (L2)", proof: { set: "prodconfig", ts: "each unsafe setting is refused", py: "each_unsafe_setting_is_refused" } },
  { id: "secret-home", group: "Secrets", rule: "Secrets live in the environment or a secret manager, not in the repository, the image or the build.", asvs: "13.3.1 (L2)", proof: { manual: "a secret scanner runs on every push, and the image is checked once" } },
  { id: "secret-rotate", group: "Secrets", rule: "Rotation is rehearsed: new secret in front, re-encrypt, then remove the old one.", asvs: "11.1.1 (L2)", proof: { set: "prodconfig", ts: "rotation: a new secret in front", py: "rotation_re_encrypts" } },
  { id: "mode", group: "Secrets", rule: "The mode is production, because library defaults (rate limit, Secure cookies, origin check) depend on it.", asvs: "13.4.2 (L2)", proof: { set: "prodconfig", ts: "what NODE_ENV changes", py: "each_unsafe_setting_is_refused" } },
  { id: "https", group: "Proxy and TLS", rule: "The base URL is https and TLS ends at a proxy you run.", asvs: "12.2.1 (L1)", proof: { set: "prodconfig", ts: "each unsafe setting is refused", py: "each_unsafe_setting_is_refused" } },
  { id: "hsts", group: "Proxy and TLS", rule: "Every response says Strict-Transport-Security for a year, with subdomains.", asvs: "3.4.1 (L1)", proof: { set: "prodconfig", ts: "HSTS", py: "hsts_header" } },
  { id: "cookies", group: "Proxy and TLS", rule: "The session cookie is Secure, HttpOnly, SameSite and named with __Host-.", asvs: "3.3.1, 3.3.3, 3.3.4", proof: { set: "authconfig", ts: "cookies: the session cookie has exactly the flags", py: "the_session_cookie_has_exactly_the_flags", pySet: "authroutes" } },
  { id: "origins", group: "Proxy and TLS", rule: "Trusted origins are exact https addresses. No wildcard.", asvs: "3.5.1 (L1)", proof: { set: "prodconfig", ts: "origins: a wildcard", py: "each_unsafe_setting_is_refused" } },
  { id: "proxy-ip", group: "Abuse", rule: "The client address comes from X-Forwarded-For only behind your own proxy, read from the right.", asvs: "6.3.1 (L1)", proof: { set: "prodlimits", ts: "client ip: the header counts only", py: "client_ip_counts_the_header_only" } },
  { id: "limits", group: "Abuse", rule: "Limits per address and per account. Delay the guesses, do not lock the account.", asvs: "6.1.1, 6.3.1 (L1)", proof: { set: "prodlimits", ts: "never a lock", py: "never_a_lock" } },
  { id: "bots", group: "Abuse", rule: "A bot check, if you add one, comes after a few failures and supplements the limits.", asvs: "Authentication Cheat Sheet", proof: { manual: "a person reads the sign-in page with the bot check off and on" } },
  { id: "mail", group: "Email", rule: "A real sender is configured. A console or test sender stops the boot.", asvs: "6.4.1 (L1)", proof: { set: "prodconfig", ts: "each unsafe setting is refused", py: "each_unsafe_setting_is_refused" } },
  { id: "dns", group: "Email", rule: "The sending domain publishes SPF, DKIM and DMARC records.", asvs: "Forgot Password Cheat Sheet", proof: { manual: "send a test message to a mailbox and read its headers for spf=pass, dkim=pass and dmarc=pass" } },
  { id: "expiry", group: "Email", rule: "Links expire and work once.", asvs: "6.4.1, 6.5.1", proof: { set: "authroutes", ts: "a reset token works once", py: "a_reset_token_works_once" } },
  { id: "events", group: "Logging", rule: "Sign-ins, failures, resets and factor changes are logged with when, where, who and what.", asvs: "16.2.1, 16.3.1 (L2)", proof: { set: "prodaudit", ts: "Alice's whole journey is logged", py: "alices_whole_journey_is_logged" } },
  { id: "no-secrets", group: "Logging", rule: "No password, token, code, link, session id or cookie reaches a log.", asvs: "16.2.5 (L2)", proof: { set: "prodaudit", ts: "break-it: a reset link in the log", py: "break_it_a_reset_link_in_the_log" } },
  { id: "injection", group: "Logging", rule: "One event is one line: a hostile value cannot fake a second event.", asvs: "16.4.1 (L2)", proof: { set: "prodaudit", ts: "a hostile value cannot start a second event", py: "a_hostile_value_cannot_start_a_second_event" } },
  { id: "alerts", group: "Logging", rule: "Alerts for credential stuffing and impossible travel.", asvs: "Logging Cheat Sheet", proof: { set: "prodaudit", ts: "alerts: ten accounts failing", py: "alerts_ten_accounts_failing" } },
  { id: "log-home", group: "Logging", rule: "Logs go to a separate system that the application cannot edit.", asvs: "16.4.2, 16.4.3 (L2)", proof: { manual: "try to change a log line from the application's own account" } },
  { id: "migrations", group: "Data", rule: "Migrations run as a deploy step. Start-up checks that none are pending.", asvs: "Not in ASVS", proof: { set: "prodconfig", ts: "migrations: a deploy lists", py: "migrations_a_deploy_lists" } },
  { id: "restore", group: "Data", rule: "After a restore, every session and pending token is ended.", asvs: "7.4.1, 7.4.2 (L1)", proof: { set: "prodconfig", ts: "backups: restoring a backup", py: "backups_restoring_a_backup" } },
  { id: "at-rest", group: "Data", rule: "You know what is raw in the database: session tokens (Better Auth) or hashes (FastAPI), and the encrypted two-factor secrets.", asvs: "Session Management Cheat Sheet", proof: { set: "authconfig", ts: "at rest: tokens are hashed", py: "stored_only_as_hashes" } },
  { id: "tests", group: "Release", rule: "The build lesson's tests run in CI on every change, with production-like settings.", asvs: "15.2.1 (L1)", proof: { manual: "the CI run is green before a merge, and a failing run blocks it" } },
  { id: "updates", group: "Release", rule: "Dependencies are audited in CI and updated on a schedule you wrote down.", asvs: "15.1.1, 15.2.1 (L1)", proof: { manual: "npm audit, pip-audit and Dependabot (or the same in your tool)" } },
  { id: "review", group: "Release", rule: "A penetration test or an independent review happens before launch.", asvs: "ASVS as the test plan", proof: { manual: "a written report, with every finding fixed or accepted by name" } },
  { id: "runbook", group: "Release", rule: "A runbook says what to rotate for a leaked database, secret, log or cookie.", asvs: "11.1.1 (L2)", proof: { set: "prodconfig", ts: "incident: a copy of the database", py: "rotation_re_encrypts" } },
]

export const INCIDENTS = [
  { id: "db", leaked: "A read-only copy of the database", gets: "Argon2id hashes to crack offline. Better Auth: raw session tokens, but not their signatures. FastAPI: only hashes of session ids. Encrypted two-factor secrets. Hashed reset tokens.", todo: "Force a reset for users with weak or breached passwords. Nothing else to rotate if the secret is safe." },
  { id: "secret", leaked: "The signing secret alone", gets: "Nothing to sign without a token, but verification links can be forged for any address, and Better Auth's signature on a stolen token can be written.", todo: "Rotate: new secret in front, re-encrypt, remove the old. In Better Auth every session ends." },
  { id: "both", leaked: "The database and the secret", gets: "Better Auth: working session cookies, and the seeds behind every two-factor code.", todo: "Rotate the secret, end every session, make everyone with two-factor enrol again, force resets, tell the users." },
  { id: "log", leaked: "A log that held reset links", gets: "Every unspent link in it, for as long as it lives (fifteen minutes here).", todo: "Delete pending tokens, remove the logging line, and redact what the log service already holds." },
  { id: "backup", leaked: "An old backup, or a restore", gets: "Sessions and tokens that have since been revoked come back.", todo: "Run the after-restore step: end every session and pending token." },
] as const
