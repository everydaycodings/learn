import { createHmac } from "node:crypto"
import { createAuthMiddleware } from "better-auth/api"

// @step event
// One security event is one line of JSON with five fields. There is no field for a body or a header,
// so there is nowhere to put a password. JSON escapes new lines, so a hostile value cannot fake a second event.
export type Line = { at: string; event: string; who: string | null; ip: string | null; ok: boolean }

// The same email always gives the same 16 characters, but the log never holds the email.
export const who = (secret: string, email: string) => createHmac("sha256", secret).update(email.trim().toLowerCase()).digest("hex").slice(0, 16)

export const line = (e: { event: string; who?: string | null; ip?: string | null; ok: boolean }, at = new Date()): string =>
  JSON.stringify({ at: at.toISOString(), event: e.event, who: e.who ?? null, ip: e.ip ?? null, ok: e.ok } satisfies Line)
// @end

// @step redact
// A backstop for free text you do not control: error messages, URLs, objects someone passed to a logger.
const PRIVATE_KEY = /pass|token|secret|code|otp|cookie|authorization|session|key|url|link/i
const scrub = (text: string) =>
  text
    .replace(/([?&](?:[\w-]*(?:token|code|state|secret|key)[\w-]*)=)[^&\s"]+/gi, "$1[redacted]") // ?token=...
    .replace(/(\/reset-password\/)[^/?\s"]+/gi, "$1[redacted]") // the reset token travels in the path
    .replace(/(bearer\s+)[\w.~+/=-]+/gi, "$1[redacted]") // Authorization: Bearer ...
    .replace(/((?:__Host-|__Secure-)?[\w-]*(?:session|two-factor)[\w-]*=)[^;\s"]+/gi, "$1[redacted]") // cookie values

export function redact(value: unknown): unknown {
  if (typeof value === "string") return scrub(value)
  if (Array.isArray(value)) return value.map(redact)
  if (value && typeof value === "object")
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, PRIVATE_KEY.test(k) ? "[redacted]" : redact(v)]))
  return value
}
// @end

// @step alerts
// Rules over the events of the last few minutes. The numbers are examples: set yours from your own normal traffic.
export type Row = { at: number; event: string; who: string | null; ip: string | null; ok: boolean } // at: seconds
export type Alert = { kind: "stuffing" | "spread"; ip?: string; accounts: number; ips?: number }

export function stuffing(rows: Row[], now: number, window = 600, perIp = 10, spread = 50): Alert[] {
  const failed = rows.filter((r) => r.event === "sign_in" && !r.ok && r.at > now - window && r.who && r.ip)
  const byIp = new Map<string, Set<string>>()
  for (const r of failed) byIp.set(r.ip!, (byIp.get(r.ip!) ?? new Set()).add(r.who!))
  const alerts: Alert[] = [...byIp].filter(([, a]) => a.size >= perIp).map(([ip, a]) => ({ kind: "stuffing", ip, accounts: a.size }))
  const accounts = new Set(failed.map((r) => r.who)).size // a slow botnet: few tries from each of many addresses
  if (accounts >= spread && byIp.size >= spread / 2) alerts.push({ kind: "spread", accounts, ips: byIp.size })
  return alerts
}

// Impossible travel: two successful sign-ins too far apart for the time between them.
export type Seen = { lat: number; lon: number; at: number }
export function distanceKm(a: Seen, b: Seen): number {
  const rad = Math.PI / 180
  const h = Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lon - a.lon) * rad) / 2) ** 2
  return 2 * 6371 * Math.asin(Math.sqrt(h)) // a sphere with Earth's mean radius
}
export function impossibleTravel(prev: Seen, now: Seen, maxKmh = 900): boolean {
  const km = distanceKm(prev, now)
  const hours = Math.max((now.at - prev.at) / 3600, 1 / 60) // never divide by zero
  return km > 500 && km / hours > maxKmh // under 500 km is within the error of an address-to-place lookup
}
// @end

// @step plugin
// Better Auth calls this after each route. It writes one line, from the fields above and nothing else.
const EVENTS: Record<string, string> = {
  "/sign-up/email": "sign_up", "/sign-in/email": "sign_in", "/sign-in/social": "sign_in_provider", "/sign-out": "sign_out",
  "/verify-email": "verify_email", "/request-password-reset": "reset_requested", "/reset-password": "password_reset",
  "/two-factor/enable": "two_factor_enable", "/two-factor/verify-totp": "two_factor_verify",
}

export const auditLog = (secret: string, sink: (line: string) => void, clock = () => new Date()) => ({
  id: "audit-log",
  hooks: {
    after: [{
      matcher: (ctx: { path?: string }) => !!ctx.path && (ctx.path in EVENTS || ctx.path.startsWith("/callback/")),
      handler: createAuthMiddleware(async (ctx) => {
        const returned = ctx.context.returned as { statusCode?: number } | undefined
        const email = (ctx.body as { email?: string } | undefined)?.email ?? ctx.context.newSession?.user.email ?? ctx.context.session?.user.email
        sink(line({
          event: EVENTS[ctx.path] ?? "sign_in_provider", // the path, never the query string: that is where tokens travel
          who: email ? who(secret, email) : null,
          ip: ctx.headers?.get("x-forwarded-for") ?? null,
          ok: !(returned instanceof Error) || (returned.statusCode ?? 500) < 400, // the verify link answers with a redirect, thrown as an error
        }, clock()))
      }),
    }],
  },
})
// @end
