// Runs the lifecycle listing against a real SQLite database: every (state, event) pair, session revocation, re-authentication and the attacks they stop.
import assert from "node:assert/strict"
import test from "node:test"
import { addAccount, addSession, addToken, addUser, openDb } from "../src/schema.ts"
import { FRESH, RULES, Refused, transition } from "../src/lifecycle.ts"

const STATES = ["unverified", "active", "locked", "deleted"]
function setup(status: string) {
  const db = openDb()
  addUser(db, "u1", "alice@example.com", 0)
  addAccount(db, "a1", "u1", "password", "u1", "$argon2id$demo")
  addAccount(db, "a2", "u1", "google", "sub-9")
  addSession(db, "u1", "s-attacker", 0)
  addSession(db, "u1", "s-alice", 0)
  db.prepare("UPDATE users SET status = ? WHERE id = 'u1'").run(status)
  return db
}
const ctx = { now: 100, session: "s-alice", authAt: 90, provider: "google" }

test("every (state, event) pair is allowed exactly when the table says", () => {
  for (const state of STATES) for (const [event, rule] of Object.entries(RULES)) {
    const db = setup(state)
    const should = rule.from.includes(state)
    if (should) {
      const r = transition(db, "u1", event, ctx)
      assert.equal(r.from, state)
      assert.equal(r.to, rule.to ?? state)
    } else {
      assert.throws(() => transition(db, "u1", event, ctx), Refused, `${state} + ${event}`)
      assert.equal((db.prepare("SELECT status FROM users").get() as { status: string }).status, state) // refusal changes nothing
      assert.equal((db.prepare("SELECT count(*) AS n FROM audit_events").get() as { n: number }).n, 0)
    }
  }
})

test("unknown events and users are refused", () => {
  const db = setup("active")
  assert.throws(() => transition(db, "u1", "make_admin", ctx), Refused)
  assert.throws(() => transition(db, "nobody", "lock", ctx), Refused)
})

test("a stolen session is cut off when the password changes, alice's own stays", () => {
  const db = setup("active")
  const r = transition(db, "u1", "change_password", ctx)
  assert.equal(r.revoked, 1)
  const left = db.prepare("SELECT id_hash FROM sessions").all() as { id_hash: string }[]
  assert.deepEqual(left.map((x) => x.id_hash), ["s-alice"])
})

test("with no current session, 'others' revokes everything", () => {
  const db = setup("active")
  assert.equal(transition(db, "u1", "change_password", { now: 100, authAt: 90 }).revoked, 2)
})

test("reset and lock revoke all sessions", () => {
  for (const ev of ["reset_password", "lock"]) {
    const db = setup("active")
    assert.equal(transition(db, "u1", ev, ctx).revoked, 2)
    assert.equal((db.prepare("SELECT count(*) AS n FROM sessions").get() as { n: number }).n, 0)
  }
})

test("change_email tells the old address and keeps the state", () => {
  const db = setup("active")
  assert.equal(transition(db, "u1", "change_email", ctx).notify, "old email")
})

test("sensitive events need a fresh login", () => {
  for (const authAt of [undefined, 100 - FRESH, -1000]) {
    const db = setup("active")
    assert.throws(() => transition(db, "u1", "add_factor", { now: 100, session: "s-alice", authAt }), /sign in again/)
    assert.equal((db.prepare("SELECT count(*) AS n FROM audit_events").get() as { n: number }).n, 0)
  }
  const db = setup("active")
  assert.doesNotThrow(() => transition(db, "u1", "add_factor", { now: 100 + FRESH - 1, session: "s-alice", authAt: 100 }))
  // reset does not need it: the emailed token was the proof
  assert.doesNotThrow(() => transition(setup("active"), "u1", "reset_password", { now: 100 }))
})

test("the last way to sign in cannot be unlinked", () => {
  const db = setup("active")
  transition(db, "u1", "unlink_provider", ctx) // google goes, the password remains
  assert.throws(() => transition(db, "u1", "unlink_provider", { ...ctx, provider: "password" }), /last way/)
  assert.equal((db.prepare("SELECT count(*) AS n FROM accounts").get() as { n: number }).n, 1)
})

test("deleting scrubs credentials, frees the email and keeps the audit trail", () => {
  const db = setup("active")
  addToken(db, "u1", "t1", "reset_password", 0)
  db.prepare("INSERT INTO two_factor (user_id, secret_enc) VALUES ('u1', x'00')").run()
  db.prepare("INSERT INTO recovery_codes (code_hash, user_id) VALUES ('c1', 'u1')").run()
  const r = transition(db, "u1", "delete_account", ctx)
  assert.equal(r.to, "deleted")
  for (const t of ["accounts", "sessions", "verification_tokens", "two_factor", "recovery_codes"])
    assert.equal((db.prepare(`SELECT count(*) AS n FROM ${t}`).get() as { n: number }).n, 0, t)
  assert.equal((db.prepare("SELECT email FROM users").get() as { email: string }).email, "deleted-u1")
  assert.equal((db.prepare("SELECT count(*) AS n FROM audit_events WHERE user_id = 'u1'").get() as { n: number }).n, 1)
  assert.throws(() => transition(db, "u1", "lock", ctx), Refused) // deleted is final
  addUser(db, "u2", "alice@example.com", 200) // the address is free again
})

test("a failure in the middle rolls everything back", () => {
  const db = setup("active")
  db.exec("DROP TABLE audit_events")
  assert.throws(() => transition(db, "u1", "lock", ctx))
  assert.equal((db.prepare("SELECT status FROM users").get() as { status: string }).status, "active")
  assert.equal((db.prepare("SELECT count(*) AS n FROM sessions").get() as { n: number }).n, 2)
})
