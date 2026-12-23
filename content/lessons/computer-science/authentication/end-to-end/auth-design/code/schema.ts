// The tables of example.com's login system, and a proof that each constraint refuses what it should. Node 24 built-ins only (node:sqlite).
// The same SQL runs on Postgres with small changes (BLOB becomes BYTEA, the integers become timestamps).
import { DatabaseSync } from "node:sqlite"
import { createHash, randomBytes } from "node:crypto"

// @step people
export const SCHEMA = [
  `CREATE TABLE users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE CHECK (email = lower(email)),
    email_verified_at INTEGER,
    status TEXT NOT NULL DEFAULT 'unverified' CHECK (status IN ('unverified', 'active', 'locked', 'deleted')),
    created_at INTEGER NOT NULL
  )`, // @note One row per person. The email is stored already normalised (lower case), so UNIQUE means one account per mailbox. The CHECK catches a caller that forgot to normalise. It is a contact address and never the login key: the key is the id.
  `CREATE TABLE accounts (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    provider TEXT NOT NULL,
    subject TEXT NOT NULL,
    password_hash TEXT,
    UNIQUE (provider, subject),
    CHECK ((provider = 'password') = (password_hash IS NOT NULL))
  )`, // @note One row per way to log in. A password is provider 'password' with the user id as subject. "Sign in with Google" is provider 'google' and the subject the provider sends (its stable id for the person). UNIQUE (provider, subject) means one outside identity belongs to one user. The CHECK says a password row has a hash and no other row does.
  `CREATE INDEX accounts_user ON accounts (user_id)`, // @note Postgres does not index a foreign key for you, and a cascade without an index scans the whole table. SQLite is the same.
// @end
// @step sessions
  `CREATE TABLE sessions (
    id_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL CHECK (expires_at > created_at),
    auth_at INTEGER NOT NULL,
    ip TEXT,
    user_agent TEXT
  )`, // @note The browser holds a random id. The table holds only its SHA-256 hash, so a copy of the database (a backup, an injection) contains no usable cookie. auth_at is when the person last proved who they are, which decides whether a sensitive action needs a fresh login. ip and user_agent are for the "your devices" page.
  `CREATE INDEX sessions_user ON sessions (user_id)`,
  `CREATE TABLE verification_tokens (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    purpose TEXT NOT NULL CHECK (purpose IN ('verify_email', 'reset_password', 'change_email')),
    new_email TEXT,
    expires_at INTEGER NOT NULL,
    used_at INTEGER
  )`, // @note The link in an email carries a random token. We keep its hash, what it is for, when it dies, and when it was used. A reset token cannot be spent as a verification token, because purpose is checked.
// @end
// @step secrets
  `CREATE TABLE two_factor (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    secret_enc BLOB NOT NULL,
    confirmed_at INTEGER
  )`, // @note The authenticator-app secret has to be read back to check codes, so it cannot be hashed. It is stored encrypted, with a key kept outside the database. confirmed_at stays empty until the user types one valid code, so a half-finished setup never locks anyone out.
  `CREATE TABLE recovery_codes (
    code_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    used_at INTEGER
  )`, // @note Recovery codes are passwords for the day the phone is lost, so they are hashed like tokens and each works once.
  `CREATE TABLE audit_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    event TEXT NOT NULL,
    ip TEXT,
    at INTEGER NOT NULL
  )`, // @note The record of what happened. Deleting a user must not delete the evidence, so this one table sets the user to NULL instead of cascading.
]
// @end

// @step open
export function openDb(): DatabaseSync {
  const db = new DatabaseSync(":memory:")
  db.exec("PRAGMA foreign_keys = ON") // @note SQLite checks foreign keys only when asked, once per connection. Node's driver happens to ask by default and Python's sqlite3 does not, so say it out loud. Without it every ON DELETE CASCADE below silently does nothing.
  for (const sql of SCHEMA) db.exec(sql)
  return db
}
// @end

// @step helpers
export const normaliseEmail = (email: string) => email.normalize("NFKC").trim().toLowerCase() // @note Compatibility-normalise (full-width letters become plain ones), trim, lower-case. This is the key. Do not strip "+tag" or dots: those rules belong to one provider, and the wrong rule merges two different people.
export const sha256 = (text: string) => createHash("sha256").update(text).digest("hex") // @note A fast hash is right here: the input is 256 random bits, so there is nothing to guess and no reason to slow the attacker down. Passwords are different (see the password hashing lesson).
export function newToken(): [string, string] {
  const raw = randomBytes(32).toString("base64url") // @note 32 bytes from the operating system's generator. This goes in the cookie or the email link and nowhere else.
  return [raw, sha256(raw)] // @note This goes in the database.
}
export function addUser(db: DatabaseSync, id: string, email: string, now: number): void {
  db.prepare("INSERT INTO users (id, email, created_at) VALUES (?, ?, ?)").run(id, normaliseEmail(email), now)
}
export function addAccount(db: DatabaseSync, id: string, userId: string, provider: string, subject: string, hash: string | null = null): void {
  db.prepare("INSERT INTO accounts (id, user_id, provider, subject, password_hash) VALUES (?, ?, ?, ?, ?)").run(id, userId, provider, subject, hash)
}
export function addSession(db: DatabaseSync, userId: string, hash: string, now: number, ttl = 28800): void {
  db.prepare("INSERT INTO sessions (id_hash, user_id, created_at, expires_at, auth_at) VALUES (?, ?, ?, ?, ?)").run(hash, userId, now, now + ttl, now)
}
export function addToken(db: DatabaseSync, userId: string, hash: string, purpose: string, now: number, ttl = 3600): void {
  db.prepare("INSERT INTO verification_tokens (token_hash, user_id, purpose, expires_at) VALUES (?, ?, ?, ?)").run(hash, userId, purpose, now + ttl)
}
// @end

// @step consume
export function consumeToken(db: DatabaseSync, raw: string, purpose: string, now: number): string | null {
  const row = db.prepare(
    "UPDATE verification_tokens SET used_at = ? WHERE token_hash = ? AND purpose = ? AND used_at IS NULL AND expires_at > ? RETURNING user_id",
  ).get(now, sha256(raw), purpose, now) as { user_id: string } | undefined // @note One statement checks and spends the token. Two requests at the same instant cannot both win, which a SELECT followed by an UPDATE would allow.
  return row ? row.user_id : null // @note The user the token belongs to, or null for a wrong, used, expired or mis-purposed token. The caller cannot tell which, and neither can an attacker.
}
// @end

// @step prove
export type Proof = { claim: string; held: boolean }
function refused(db: DatabaseSync, sql: string, ...args: (string | number | null)[]): boolean {
  try { db.prepare(sql).run(...args); return false } catch { return true } // @note Try the forbidden thing. Refused means the database said no.
}
export function prove(): Proof[] {
  const db = openDb()
  addUser(db, "u-alice", "Alice@Example.com ", 0)
  addAccount(db, "a1", "u-alice", "password", "u-alice", "$argon2id$demo")
  addAccount(db, "a2", "u-alice", "google", "sub-9")
  addUser(db, "u-bob", "bob@example.com", 0)
  addSession(db, "u-alice", sha256("cookie-1"), 0)
  addToken(db, "u-alice", sha256("token-1"), "reset_password", 0)
  db.prepare("INSERT INTO audit_events (user_id, event, at) VALUES (?, ?, ?)").run("u-alice", "signup", 0)
  const proofs: Proof[] = [
    { claim: "A second user with alice's email is refused", held: refused(db, "INSERT INTO users (id, email, created_at) VALUES ('u-x', 'alice@example.com', 0)") },
    { claim: "An email that was not normalised is refused", held: refused(db, "INSERT INTO users (id, email, created_at) VALUES ('u-x', 'Carol@Example.com', 0)") },
    { claim: "The same Google identity on a second user is refused", held: refused(db, "INSERT INTO accounts (id, user_id, provider, subject) VALUES ('a9', 'u-bob', 'google', 'sub-9')") },
    { claim: "A password row without a hash is refused", held: refused(db, "INSERT INTO accounts (id, user_id, provider, subject) VALUES ('a9', 'u-bob', 'password', 'u-bob')") },
    { claim: "A session for a user that does not exist is refused", held: refused(db, "INSERT INTO sessions (id_hash, user_id, created_at, expires_at, auth_at) VALUES ('h', 'u-nobody', 0, 10, 0)") },
    { claim: "A session that ends before it starts is refused", held: refused(db, "INSERT INTO sessions (id_hash, user_id, created_at, expires_at, auth_at) VALUES ('h', 'u-bob', 10, 5, 10)") },
    { claim: "A token with an invented purpose is refused", held: refused(db, "INSERT INTO verification_tokens (token_hash, user_id, purpose, expires_at) VALUES ('h', 'u-bob', 'make_admin', 10)") },
    { claim: "An unknown account status is refused", held: refused(db, "UPDATE users SET status = 'vip' WHERE id = 'u-bob'") },
  ]
  db.prepare("DELETE FROM users WHERE id = ?").run("u-alice")
  const count = (t: string) => (db.prepare(`SELECT count(*) AS n FROM ${t}`).get() as { n: number }).n
  proofs.push({ claim: "Deleting alice removes her accounts, sessions and tokens", held: count("accounts") === 0 && count("sessions") === 0 && count("verification_tokens") === 0 }) // @note The cascade at work: one DELETE, and nothing of hers is left that could log in.
  const audit = db.prepare("SELECT user_id FROM audit_events").get() as { user_id: string | null }
  proofs.push({ claim: "Her audit events stay, with the user set to NULL", held: count("audit_events") === 1 && audit.user_id === null })
  return proofs
}
// @end
