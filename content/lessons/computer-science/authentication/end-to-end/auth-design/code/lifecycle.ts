// The account lifecycle as a state machine on top of the schema: which events are allowed in which state, and what each one must also do.
// Time is a number of seconds passed in. Node 24 built-ins only; the tables are the ones from schema.ts.
import type { DatabaseSync } from "node:sqlite"

export const FRESH = 300 // @note Sensitive actions need a login from the last five minutes. This is example.com's own rule.

// @step rules
type Rule = { from: string[]; to: string | null; revoke: "none" | "others" | "all"; notify: string | null; reauth: boolean }
export const RULES: Record<string, Rule> = {
  verify_email:    { from: ["unverified"], to: "active", revoke: "none", notify: null, reauth: false },
  lock:            { from: ["active"], to: "locked", revoke: "all", notify: "email", reauth: false },
  unlock:          { from: ["locked"], to: "active", revoke: "none", notify: "email", reauth: false },
  change_password: { from: ["active"], to: null, revoke: "others", notify: "email", reauth: true },
  reset_password:  { from: ["active"], to: null, revoke: "all", notify: "email", reauth: false },
  change_email:    { from: ["active"], to: null, revoke: "others", notify: "old email", reauth: true },
  add_factor:      { from: ["active"], to: null, revoke: "none", notify: "email", reauth: true },
  remove_factor:   { from: ["active"], to: null, revoke: "others", notify: "email", reauth: true },
  link_provider:   { from: ["active"], to: null, revoke: "none", notify: "email", reauth: true },
  unlink_provider: { from: ["active"], to: null, revoke: "none", notify: "email", reauth: true },
  delete_account:  { from: ["unverified", "active", "locked"], to: "deleted", revoke: "all", notify: "email", reauth: true },
} // @note The whole design in one table. "to: null" means the state stays the same. Anything not listed here, or not allowed from the current state, is refused.
// @end

export class Refused extends Error {}
export type Context = { now: number; session?: string; authAt?: number; provider?: string }
export type Result = { from: string; to: string; revoked: number; notify: string | null }

// @step transition
export function transition(db: DatabaseSync, userId: string, event: string, ctx: Context): Result {
  const rule = RULES[event]
  if (!rule) throw new Refused(`unknown event ${event}`) // @note An event name from outside is checked against the table, never trusted.
  const user = db.prepare("SELECT status FROM users WHERE id = ?").get(userId) as { status: string } | undefined
  if (!user) throw new Refused("no such user")
  if (!rule.from.includes(user.status)) throw new Refused(`${event} is not allowed when the account is ${user.status}`) // @note The state machine itself: one lookup, and every other pair is refused.
  if (rule.reauth && !(ctx.authAt !== undefined && ctx.now - ctx.authAt < FRESH)) throw new Refused("sign in again first") // @note A stolen session must not be enough to change the password or add the attacker's own authenticator.
  if (event === "unlink_provider") {
    const n = (db.prepare("SELECT count(*) AS n FROM accounts WHERE user_id = ? AND NOT (provider = ?)").get(userId, ctx.provider ?? "") as { n: number }).n
    if (n < 1) throw new Refused("that is the last way to sign in") // @note Unlinking the only login would lock the person out for good.
  }
  db.exec("BEGIN") // @note Everything below happens or nothing does. A crash between "state changed" and "sessions revoked" would leave the attacker logged in.
  try {
    const to = rule.to ?? user.status
    db.prepare("UPDATE users SET status = ? WHERE id = ?").run(to, userId)
    if (event === "verify_email") db.prepare("UPDATE users SET email_verified_at = ? WHERE id = ?").run(ctx.now, userId)
    let revoked = 0
    if (rule.revoke === "all") revoked = Number(db.prepare("DELETE FROM sessions WHERE user_id = ?").run(userId).changes)
    if (rule.revoke === "others") revoked = Number(db.prepare("DELETE FROM sessions WHERE user_id = ? AND id_hash != ?").run(userId, ctx.session ?? "").changes) // @note Keep the session that made the change, drop the rest. With no current session given, drop all: a missing value must never mean "keep everything".
    if (event === "unlink_provider") db.prepare("DELETE FROM accounts WHERE user_id = ? AND provider = ?").run(userId, ctx.provider ?? "")
    if (event === "delete_account") {
      for (const t of ["accounts", "verification_tokens", "two_factor", "recovery_codes"]) db.prepare(`DELETE FROM ${t} WHERE user_id = ?`).run(userId)
      db.prepare("UPDATE users SET email = ? WHERE id = ?").run(`deleted-${userId}`, userId) // @note The person's email is gone, and the address can sign up again. The row stays so audit events and other tables still point somewhere.
    }
    db.prepare("INSERT INTO audit_events (user_id, event, at) VALUES (?, ?, ?)").run(userId, event, ctx.now)
    db.exec("COMMIT")
    return { from: user.status, to, revoked, notify: rule.notify }
  } catch (e) {
    db.exec("ROLLBACK")
    throw e
  }
}
// @end
