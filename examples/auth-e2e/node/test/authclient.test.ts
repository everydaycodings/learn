import test from "node:test"
import assert from "node:assert/strict"
import { setup, totp } from "./helpers.ts"
import { aliceJourney } from "../src/authclient.ts"

test("alice's whole journey works end to end", async () => {
  const { newBrowser, outbox, db } = await setup()
  const log = await aliceJourney(newBrowser(), outbox, (url, ahead) => totp(url, ahead))
  assert.deepEqual(log, [
    "sign up: 200", "sign in before verifying: 403", "verify email: 302", "sign in: 200", "who am I: 200",
    "start two-factor: 200", "confirm two-factor: 200", "sign out: 200", "after sign out: 401",
    "sign in again: 200", "asked for a code: true", "second factor: 200", "protected route: 201",
    "forgot password: 200", "reset password: 200", "old session is gone: 401", "sign in with new password: 200",
  ])
  assert.deepEqual(outbox.map((m) => m.kind), ["verify", "reset"])
  const events = db.prepare("select event, ok from audit_event order by id").all() as { event: string; ok: number }[]
  assert.ok(events.some((e) => e.event === "/sign-in/email" && e.ok === 0), "the unverified attempt is in the audit trail")
  assert.ok(events.some((e) => e.event === "/reset-password" && e.ok === 1))
})
