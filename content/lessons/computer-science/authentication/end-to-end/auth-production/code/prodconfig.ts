import type { DatabaseSync } from "node:sqlite"
import { getMigrations } from "better-auth/db/migration"
import { symmetricDecrypt, symmetricEncrypt } from "better-auth/crypto"

export type Env = Record<string, string | undefined>

// @step secret
// BETTER_AUTH_SECRETS is a list, newest first, each with a version: "2:newvalue,1:oldvalue".
// Start with "1:value" on day one, so that rotating later is a change of settings and not a migration.
export const DEFAULT_SECRET = "better-auth-secret-12345678901234567890" // what the library uses when you set nothing

export const secretList = (env: Env) =>
  (env.BETTER_AUTH_SECRETS ?? "").split(",").filter(Boolean).map((entry) => {
    const colon = entry.indexOf(":")
    return { version: Number(entry.slice(0, colon)), value: entry.slice(colon + 1).trim() }
  })

const checkSecret = (env: Env): string[] => {
  const list = secretList(env)
  if (list.length === 0 || list.some((s) => !Number.isInteger(s.version) || s.version < 0)) return ["secret: BETTER_AUTH_SECRETS is missing or not in the form 2:new,1:old"]
  if (new Set(list.map((s) => s.version)).size < list.length) return ["secret: two secrets share a version number"]
  return list.flatMap(({ version, value }) =>
    value === DEFAULT_SECRET ? [`secret: version ${version} is the library's published default`]
      : value.length < 32 ? [`secret: version ${version} is shorter than 32 characters`]
      : new Set(value).size < 10 ? [`secret: version ${version} has fewer than 10 different characters, so no random generator made it`]
      : [])
}
// @end

// @step mode
// The library's defaults change with NODE_ENV: the rate limiter, Secure cookies and the origin check all depend on it.
const checkMode = (env: Env): string[] => (env.NODE_ENV === "production" ? [] : [`mode: NODE_ENV is "${env.NODE_ENV ?? ""}", not "production"`])
// @end

// @step url
const parse = (text: string) => { try { return new URL(text) } catch { return null } }

const checkUrl = (env: Env): string[] => {
  const url = parse(env.BASE_URL ?? "")
  if (!url) return ["url: BASE_URL is missing or not a web address"]
  if (url.protocol !== "https:") return ["url: BASE_URL does not start with https://"]
  if (["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) return ["url: BASE_URL points at this machine"]
  return []
}

// Each trusted origin is one exact site. No "*", no plain http.
const checkOrigins = (env: Env): string[] =>
  (env.TRUSTED_ORIGINS ?? "").split(",").map((o) => o.trim()).filter(Boolean).flatMap((origin) =>
    origin.includes("*") ? [`origins: "${origin}" has a wildcard`]
      : parse(origin)?.protocol !== "https:" ? [`origins: "${origin}" is not an https address`]
      : [])
// @end

// @step cookies
const checkCookies = (env: Env): string[] => (["false", "0", "no", "off"].includes((env.COOKIE_SECURE ?? "").toLowerCase()) ? ["cookies: COOKIE_SECURE turns the Secure flag off"] : [])
// @end

// @step mail
// A sender that prints to the console or drops mail would send no verification or reset links at all.
const checkMail = (env: Env): string[] => (["", "console", "test", "fake", "log"].includes((env.MAIL_SENDER ?? "").toLowerCase()) ? ["mail: MAIL_SENDER is missing or a test sender"] : [])

const checkIdp = (env: Env): string[] => {
  if (!env.IDP_DISCOVERY_URL) return []
  return [...(parse(env.IDP_DISCOVERY_URL)?.protocol === "https:" ? [] : ["idp: IDP_DISCOVERY_URL is not an https address"]),
    ...(env.IDP_CLIENT_ID && env.IDP_CLIENT_SECRET ? [] : ["idp: IDP_CLIENT_ID or IDP_CLIENT_SECRET is not set"])]
}
// @end

// @step boot
// Every problem at once, named but never quoted: a message may name SECRET, and may not print it.
export const problems = (env: Env) => [...checkSecret(env), ...checkMode(env), ...checkUrl(env), ...checkOrigins(env), ...checkCookies(env), ...checkMail(env), ...checkIdp(env)]

export function productionConfig(env: Env) {
  const found = problems(env)
  if (found.length > 0) throw new Error(`refusing to start:\n${found.map((p) => `  - ${p}`).join("\n")}`)
  const secrets = secretList(env)
  return { baseURL: env.BASE_URL!, secret: secrets[0].value, secrets, trustedOrigins: [env.BASE_URL!] }
}
// @end

// @step headers
// Browsers that have seen this once refuse plain http for a year. The proxy should send it too: this is the backstop.
type Fetch = (req: Request, env?: unknown) => Response | Promise<Response>
export const withHsts = (next: Fetch): Fetch => async (req, env) => {
  const first = await next(req, env)
  const res = new Response(first.body, first) // a copy, because the headers of a returned response may be locked
  res.headers.set("strict-transport-security", "max-age=31536000; includeSubDomains")
  return res
}
// @end

// @step rotate
// Rotation: add the new secret in front, re-encrypt what the old one protects, then remove the old one.
// Removing it first would leave every two-factor secret unreadable.
const key = (secrets: { version: number; value: string }[]) => ({
  keys: new Map(secrets.map((s) => [s.version, s.value])), currentVersion: secrets[0].version, legacySecret: undefined,
})

export async function reencrypt(db: DatabaseSync, secrets: { version: number; value: string }[]): Promise<number> {
  const k = key(secrets)
  const rows = db.prepare("select id, secret, backupCodes from twoFactor").all() as { id: string; secret: string; backupCodes: string }[]
  for (const r of rows) {
    const fresh = async (text: string) => symmetricEncrypt({ key: k, data: await symmetricDecrypt({ key: k, data: text }) })
    db.prepare("update twoFactor set secret = ?, backupCodes = ? where id = ?").run(await fresh(r.secret), await fresh(r.backupCodes), r.id)
  }
  return rows.length
}
// @end

// @step migrations
// Run the migrations as a deploy step, not at start-up, where two servers starting together would both try.
// At start-up only check that nothing is left to do.
export async function pendingTables(options: Parameters<typeof getMigrations>[0]): Promise<string[]> {
  const { toBeCreated, toBeAdded } = await getMigrations(options)
  return [...toBeCreated, ...toBeAdded].map((t) => t.table)
}
// @end

// @step restore
// A backup holds the sessions that were signed out and the reset links that were already used.
// Restoring it brings them back, so after a restore end every session and every pending token.
export function afterRestore(db: DatabaseSync): void {
  db.exec("delete from session; delete from verification")
  db.prepare("insert into audit_event (at, event, ok) values (?, 'restore', 1)").run(new Date().toISOString())
}
// @end
