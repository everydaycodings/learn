// Run: node lib/__checks__/authplan.check.ts
// No published test vectors apply to a design lesson. Instead every claim the lesson makes is checked against the real listings it shows:
// schema.ts runs on node:sqlite and lifecycle.ts on top of it, and this file compares lib/authplan.ts with what they actually do.
// Sources for the rules themselves are in the lesson's references (NIST SP 800-63B-4, OWASP Authentication and Session Management cheat sheets).
import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import {
  CONTROLS, EVENTS, FLOWS, FRESH, PROOF_BY, PROOF_CLAIMS, STATES, TABLES, TOKEN_TTL, eventOf, needsReauth, nextState, normaliseEmail, revokeWhich, tokenUsable,
} from "../authplan.ts"

// The listings import node:sqlite, which this project's Node typings do not know, so they are loaded without types.
const CODE = "../../content/lessons/computer-science/authentication/end-to-end/auth-design/code/"
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const schema: any = await import(CODE + "schema.ts")
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const life: any = await import(CODE + "lifecycle.ts")

// --- the constraint proofs run for real ---
const proofs: { claim: string; held: boolean }[] = schema.prove()
assert.deepEqual(proofs.map((p) => p.claim), PROOF_CLAIMS)
for (const p of proofs) assert.equal(p.held, true, p.claim)
assert.deepEqual(Object.keys(PROOF_BY).sort(), [...PROOF_CLAIMS].sort())

// --- every table and column in the figure exists in the real database, with the same type ---
const db0 = schema.openDb()
const real = db0.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").all() as { name: string }[]
assert.deepEqual(real.map((r) => r.name).sort(), TABLES.map((t) => t.name).sort())
for (const t of TABLES) {
  const cols = db0.prepare(`PRAGMA table_info(${t.name})`).all() as { name: string; type: string }[]
  assert.deepEqual(cols.map((c) => [c.name, c.type]), t.cols.map((c) => [c.name, c.type]), t.name)
}

// --- the rules table equals the listing's ---
assert.deepEqual(STATES, ["unverified", "active", "locked", "deleted"])
assert.equal(life.FRESH, FRESH)
assert.deepEqual(Object.keys(life.RULES), EVENTS.map((e) => e.id))
for (const e of EVENTS) {
  const r = life.RULES[e.id]
  assert.deepEqual([r.from, r.to, r.revoke, r.notify, r.reauth], [e.from, e.to, e.revoke, e.notify, e.reauth], e.id)
}

// --- nextState, revokeWhich and needsReauth agree with the listing run on a real database, for every pair ---
function setup(status: string) {
  const db = schema.openDb()
  schema.addUser(db, "u1", "alice@example.com", 0)
  schema.addAccount(db, "a1", "u1", "password", "u1", "$argon2id$demo")
  schema.addAccount(db, "a2", "u1", "google", "sub-9")
  for (const s of ["s1", "s2", "s3"]) schema.addSession(db, "u1", s, 0)
  db.prepare("UPDATE users SET status = ? WHERE id = 'u1'").run(status)
  return db
}
const ids = ["s1", "s2", "s3"]
for (const state of [...STATES, "gone"]) for (const e of EVENTS) {
  const db = setup(state === "gone" ? "active" : state)
  const ctx = { now: 100, session: "s2", authAt: 100, provider: "google" }
  const want = nextState(state, e.id)
  if (state === "gone") { assert.equal(want, "refused"); continue }
  if (want === "refused") { assert.throws(() => life.transition(db, "u1", e.id, ctx), life.Refused, `${state} ${e.id}`); continue }
  const r = life.transition(db, "u1", e.id, ctx)
  assert.equal(r.to, want, `${state} ${e.id}`)
  const left = (db.prepare("SELECT id_hash FROM sessions ORDER BY id_hash").all() as { id_hash: string }[]).map((x) => x.id_hash)
  assert.deepEqual(left, ids.filter((i) => !revokeWhich(e.id, ids, "s2").includes(i)), `${state} ${e.id}`)
  assert.equal(r.revoked, revokeWhich(e.id, ids, "s2").length)
}
assert.equal(nextState("active", "make_admin"), "refused")
assert.deepEqual(revokeWhich("change_password", ["a", "b", "c"], "b"), ["a", "c"])
assert.deepEqual(revokeWhich("reset_password", ["a", "b"], "b"), ["a", "b"])
assert.deepEqual(revokeWhich("add_factor", ["a", "b"], "b"), [])
assert.deepEqual(revokeWhich("nothing", ["a", "b"], "b"), [])
for (const e of EVENTS) for (const age of [0, FRESH - 1, FRESH, FRESH + 1, 99999]) {
  const db = setup("active")
  const expected = needsReauth(e.id, age)
  const ctx = { now: 100000, session: "s2", authAt: 100000 - age, provider: "google" }
  const state = e.from.includes("active") ? "active" : e.from[0]
  db.prepare("UPDATE users SET status = ? WHERE id = 'u1'").run(state)
  let refusedFresh = false
  try { life.transition(db, "u1", e.id, ctx) } catch (x) { refusedFresh = x instanceof life.Refused && /sign in again/.test((x as Error).message) }
  assert.equal(refusedFresh, expected, `${e.id} at age ${age}`)
}
assert.equal(needsReauth("login", 99999), false)

// --- the token rule equals consumeToken ---
for (const [purpose, wanted, used, now] of [["reset_password", "reset_password", false, 10], ["reset_password", "verify_email", false, 10], ["reset_password", "reset_password", true, 10],
  ["reset_password", "reset_password", false, TOKEN_TTL - 1], ["reset_password", "reset_password", false, TOKEN_TTL], ["verify_email", "verify_email", false, 0]] as const) {
  const db = schema.openDb()
  schema.addUser(db, "u1", "alice@example.com", 0)
  schema.addToken(db, "u1", schema.sha256("t"), purpose, 0)
  if (used) db.prepare("UPDATE verification_tokens SET used_at = 5").run()
  const got = schema.consumeToken(db, "t", wanted, now) !== null
  assert.equal(got, tokenUsable(purpose, wanted, used ? 5 : null, TOKEN_TTL, now), `${purpose} ${wanted} ${used} ${now}`)
}
assert.equal(tokenUsable("a", "a", null, 10, 10), false)

// --- email ---
assert.equal(normaliseEmail("  Alice@Example.COM "), "alice@example.com")
assert.equal(normaliseEmail("ＡＬＩＣＥ@example.com"), "alice@example.com")
assert.equal(normaliseEmail("alice+news@example.com"), "alice+news@example.com")
for (const s of ["Bob@Example.com", " a@b.c ", "ＢＯＢ@x.y"]) assert.equal(normaliseEmail(s), schema.normaliseEmail(s))
assert.equal(createHash("sha256").update("abc").digest("hex"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad") // FIPS 180-4 example "abc"
assert.equal(schema.sha256("abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad")

// --- flows: every table exists, every flow has an attack, a control and a lesson link ---
const names = new Set(TABLES.map((t) => t.id))
assert.equal(FLOWS.length, 11)
for (const f of FLOWS) {
  assert.ok(f.tables.length > 0 && f.tables.every((t) => names.has(t)), f.id)
  assert.ok(f.attack && f.control && f.lessons.length > 0 && f.lessons.every((l) => l.href.startsWith("/learn/computer-science/")), f.id)
  assert.ok(f.tables.includes("audit"), `${f.id} writes an audit event`)
}
assert.ok(eventOf("lock"))

// --- the break-it lab: each control, removed, lets the attack through on the real database ---
assert.deepEqual(CONTROLS.map((c) => c.id), ["unique_subject", "revoke", "hash_ids", "single_use", "foreign_keys"])
{ // unique (provider, subject)
  const sql = (schema.SCHEMA as string[]).map((s) => s.replace("UNIQUE (provider, subject),", ""))
  const mk = () => { const d = new (schema.openDb().constructor)(":memory:"); sql.forEach((q) => d.exec(q)); return d }
  const without = mk()
  for (const u of ["u1", "u2"]) schema.addUser(without, u, `${u}@example.com`, 0)
  schema.addAccount(without, "a1", "u1", "google", "sub-9"); schema.addAccount(without, "a2", "u2", "google", "sub-9")
  assert.equal(without.prepare("SELECT count(*) AS n FROM accounts WHERE provider = 'google' AND subject = 'sub-9'").get()!.n, 2)
  const withIt = schema.openDb(); for (const u of ["u1", "u2"]) schema.addUser(withIt, u, `${u}@example.com`, 0)
  schema.addAccount(withIt, "a1", "u1", "google", "sub-9"); assert.throws(() => schema.addAccount(withIt, "a2", "u2", "google", "sub-9"))
}
{ // revoke on password change
  const stolen = (revoke: boolean) => {
    const db = setup("active"); db.prepare("DELETE FROM sessions").run()
    schema.addSession(db, "u1", "mallory", 0); schema.addSession(db, "u1", "alice", 0)
    if (revoke) life.transition(db, "u1", "change_password", { now: 10, session: "alice", authAt: 10 })
    else db.prepare("UPDATE users SET email_verified_at = 1").run() // the password changes, nothing else does
    return db.prepare("SELECT 1 FROM sessions WHERE id_hash = 'mallory'").get() !== undefined
  }
  assert.equal(stolen(true), false); assert.equal(stolen(false), true)
}
{ // hash of the session id
  const [raw, hash] = schema.newToken()
  const hashed = schema.openDb(); schema.addUser(hashed, "u1", "a@example.com", 0); schema.addSession(hashed, "u1", hash, 0)
  const leaked = (hashed.prepare("SELECT id_hash FROM sessions").get() as { id_hash: string }).id_hash
  assert.equal(hashed.prepare("SELECT 1 FROM sessions WHERE id_hash = ?").get(schema.sha256(leaked)), undefined) // leaked value used as a cookie
  assert.notEqual(hashed.prepare("SELECT 1 FROM sessions WHERE id_hash = ?").get(schema.sha256(raw)), undefined) // alice's own cookie
  const plain = schema.openDb(); schema.addUser(plain, "u1", "a@example.com", 0); schema.addSession(plain, "u1", raw, 0)
  const leaked2 = (plain.prepare("SELECT id_hash FROM sessions").get() as { id_hash: string }).id_hash
  assert.notEqual(plain.prepare("SELECT 1 FROM sessions WHERE id_hash = ?").get(leaked2), undefined) // the stolen row is a working cookie
}
{ // single use
  const db = schema.openDb(); schema.addUser(db, "u1", "a@example.com", 0); schema.addToken(db, "u1", schema.sha256("t"), "reset_password", 0)
  assert.equal(schema.consumeToken(db, "t", "reset_password", 5), "u1"); assert.equal(schema.consumeToken(db, "t", "reset_password", 6), null)
  const reuse = () => db.prepare("SELECT user_id FROM verification_tokens WHERE token_hash = ? AND purpose = ? AND expires_at > ?").get(schema.sha256("t"), "reset_password", 7)
  assert.notEqual(reuse(), undefined) // without the used_at test the spent link still matches
}
{ // foreign keys
  const make = (on: boolean) => {
    const d = new (schema.openDb().constructor)(":memory:", { enableForeignKeyConstraints: on })
    ;(schema.SCHEMA as string[]).forEach((q) => d.exec(q)); schema.addUser(d, "u1", "a@example.com", 0); schema.addSession(d, "u1", "phone", 0)
    d.prepare("DELETE FROM users WHERE id = 'u1'").run()
    return d.prepare("SELECT count(*) AS n FROM sessions").get()!.n as number
  }
  assert.equal(make(true), 0); assert.equal(make(false), 1)
}
console.log("authplan ok")
