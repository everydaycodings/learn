// Runs the schema listing for real (node:sqlite) and tries to break every constraint the lesson claims.
import assert from "node:assert/strict"
import test from "node:test"
import { DatabaseSync } from "node:sqlite"
import { SCHEMA, addAccount, addSession, addToken, addUser, consumeToken, newToken, normaliseEmail, openDb, prove, sha256 } from "../src/schema.ts"

test("every claimed constraint holds", () => {
  const proofs = prove()
  assert.equal(proofs.length, 10)
  for (const p of proofs) assert.equal(p.held, true, p.claim)
})

test("without PRAGMA foreign_keys the cascade does nothing", () => {
  const db = new DatabaseSync(":memory:", { enableForeignKeyConstraints: false })
  for (const sql of SCHEMA) db.exec(sql)
  db.prepare("INSERT INTO users (id, email, created_at) VALUES ('u', 'u@example.com', 0)").run()
  db.prepare("INSERT INTO sessions (id_hash, user_id, created_at, expires_at, auth_at) VALUES ('h', 'u', 0, 9, 0)").run()
  db.prepare("DELETE FROM users WHERE id = 'u'").run()
  assert.equal((db.prepare("SELECT count(*) AS n FROM sessions").get() as { n: number }).n, 1) // the orphan session survives
})

test("tokens are stored hashed and spent once", () => {
  const db = openDb()
  addUser(db, "u1", "alice@example.com", 0)
  const [raw, hash] = newToken()
  assert.notEqual(raw, hash)
  assert.equal(hash, sha256(raw))
  assert.equal(raw.length, 43)
  addToken(db, "u1", hash, "reset_password", 0)
  assert.equal(JSON.stringify(db.prepare("SELECT * FROM verification_tokens").all()).includes(raw), false)
  assert.equal(consumeToken(db, raw, "verify_email", 10), null) // wrong purpose
  assert.equal(consumeToken(db, "wrong", "reset_password", 10), null) // wrong token
  assert.equal(consumeToken(db, raw, "reset_password", 3600), null) // expired at exactly ttl
  assert.equal(consumeToken(db, raw, "reset_password", 10), "u1")
  assert.equal(consumeToken(db, raw, "reset_password", 11), null) // used
})

test("a session row holds a hash, not the cookie", () => {
  const db = openDb()
  addUser(db, "u1", "alice@example.com", 0)
  const [raw, hash] = newToken()
  addSession(db, "u1", hash, 0)
  assert.equal(db.prepare("SELECT 1 FROM sessions WHERE id_hash = ?").get(raw), undefined)
  assert.notEqual(db.prepare("SELECT 1 FROM sessions WHERE id_hash = ?").get(sha256(raw)), undefined)
})

test("normalised email is the key", () => {
  assert.equal(normaliseEmail("  Alice@Example.COM "), "alice@example.com")
  assert.equal(normaliseEmail("ＡＬＩＣＥ@example.com"), "alice@example.com")
  assert.equal(normaliseEmail("alice+news@example.com"), "alice+news@example.com")
  const db = openDb()
  addUser(db, "u1", "Alice@Example.com", 0)
  assert.throws(() => addUser(db, "u2", " ALICE@example.com", 0))
  addAccount(db, "a1", "u1", "google", "sub-1")
  assert.throws(() => addAccount(db, "a2", "u1", "google", "sub-1"))
})
