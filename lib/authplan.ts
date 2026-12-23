// Numbers and tables behind the "Designing auth for a real app" lesson. Everything the figures show comes from here.
// The listings (content/.../auth-design/code/schema.* and lifecycle.*) are the source of truth for the SQL and the rules;
// lib/__checks__/authplan.check.ts runs the real schema and lifecycle listing and compares them with this file.

export const FRESH = 300 // seconds: a sensitive action needs a login this recent (example.com's own rule)
export const SESSION_TTL = 28800 // 8 hours, the absolute lifetime used in the sessions lesson
export const TOKEN_TTL = 3600 // one hour for an emailed link

export const normaliseEmail = (email: string) => email.normalize("NFKC").trim().toLowerCase()

// ---------- the lifecycle ----------
export type State = "unverified" | "active" | "locked" | "deleted"
export const STATES: State[] = ["unverified", "active", "locked", "deleted"]
export type Revoke = "none" | "others" | "all"
export type EventRule = { id: string; label: string; from: State[]; to: State | null; revoke: Revoke; notify: string | null; reauth: boolean; why: string }

export const EVENTS: EventRule[] = [
  { id: "verify_email", label: "Verify email", from: ["unverified"], to: "active", revoke: "none", notify: null, reauth: false, why: "Alice spent the emailed token, so the mailbox is hers." },
  { id: "lock", label: "Lock", from: ["active"], to: "locked", revoke: "all", notify: "email", reauth: false, why: "Too many failures or an admin decision. Anyone logged in is cut off." },
  { id: "unlock", label: "Unlock", from: ["locked"], to: "active", revoke: "none", notify: "email", reauth: false, why: "The lock is lifted. Old sessions stay dead." },
  { id: "change_password", label: "Change password", from: ["active"], to: null, revoke: "others", notify: "email", reauth: true, why: "Alice keeps the session she is in. Every other one goes." },
  { id: "reset_password", label: "Reset password", from: ["active"], to: null, revoke: "all", notify: "email", reauth: false, why: "She forgot it, so every session is suspect. The emailed token was the proof of who she is." },
  { id: "change_email", label: "Change email", from: ["active"], to: null, revoke: "others", notify: "old email", reauth: true, why: "The old address is told, because it is the one an attacker has not got." },
  { id: "add_factor", label: "Add authenticator", from: ["active"], to: null, revoke: "none", notify: "email", reauth: true, why: "A stolen session must not be able to add the attacker's own second factor." },
  { id: "remove_factor", label: "Remove authenticator", from: ["active"], to: null, revoke: "others", notify: "email", reauth: true, why: "Taking a factor away weakens the account, so other sessions end." },
  { id: "link_provider", label: "Link provider", from: ["active"], to: null, revoke: "none", notify: "email", reauth: true, why: "A new way to log in is a new door." },
  { id: "unlink_provider", label: "Unlink provider", from: ["active"], to: null, revoke: "none", notify: "email", reauth: true, why: "Allowed only while another way to sign in remains." },
  { id: "delete_account", label: "Delete account", from: ["unverified", "active", "locked"], to: "deleted", revoke: "all", notify: "email", reauth: true, why: "Credentials are wiped, the email is freed, the audit trail stays." },
]
export const eventOf = (id: string) => EVENTS.find((e) => e.id === id)

/** The state after an event, or "refused" when the event may not happen in that state. */
export function nextState(state: string, event: string): string {
  const e = eventOf(event)
  if (!e || !(e.from as string[]).includes(state)) return "refused"
  return e.to ?? state
}
/** Which session ids to end. `current` is the session that made the request. */
export function revokeWhich(event: string, ids: string[], current: string): string[] {
  const e = eventOf(event)
  if (!e || e.revoke === "none") return []
  return e.revoke === "all" ? [...ids] : ids.filter((i) => i !== current)
}
/** True when the action needs the password again: it is sensitive and the last login is FRESH seconds old or older. */
export function needsReauth(action: string, secondsSinceLogin: number): boolean {
  const e = eventOf(action)
  return !!e && e.reauth && secondsSinceLogin >= FRESH
}
/** Can this emailed token still be spent? usedAt is null while unused. */
export function tokenUsable(purpose: string, wanted: string, usedAt: number | null, expiresAt: number, now: number): boolean {
  return purpose === wanted && usedAt === null && now < expiresAt
}

// ---------- the tables ----------
export type TableId = "users" | "accounts" | "sessions" | "tokens" | "twofactor" | "recovery" | "audit"
export type Col = { name: string; type: string; why: string; lock?: "hash" | "encrypted"; key?: boolean }
export type Table = { id: TableId; name: string; short: string; summary: string; cols: Col[] }

export const TABLES: Table[] = [
  { id: "users", name: "users", short: "people", summary: "One row per person. Never the login key.", cols: [
    { name: "id", type: "TEXT", key: true, why: "The stable key every other table points to. It never changes, unlike an email." },
    { name: "email", type: "TEXT", why: "Where we write to alice. Stored normalised and unique, so one mailbox is one account." },
    { name: "email_verified_at", type: "INTEGER", why: "Empty until alice spends a token mailed to this address. Anything that trusts the email checks it." },
    { name: "status", type: "TEXT", why: "One of unverified, active, locked, deleted. The CHECK refuses anything else." },
    { name: "created_at", type: "INTEGER", why: "When she signed up." },
  ] },
  { id: "accounts", name: "accounts", short: "ways to log in", summary: "One row per way to log in.", cols: [
    { name: "id", type: "TEXT", key: true, why: "Row key." },
    { name: "user_id", type: "TEXT", why: "Who it belongs to. Cascades: delete the user and the login goes with it." },
    { name: "provider", type: "TEXT", why: "'password', or the name of the OpenID Connect provider, such as 'google'." },
    { name: "subject", type: "TEXT", why: "The provider's own stable id for the person (the sub claim). For a password, the user id. Never the email." },
    { name: "password_hash", type: "TEXT", lock: "hash", why: "The Argon2id hash with its salt and cost. Present on the password row and nowhere else." },
  ] },
  { id: "sessions", name: "sessions", short: "logged-in browsers", summary: "One row per logged-in browser, found by a hash.", cols: [
    { name: "id_hash", type: "TEXT", key: true, lock: "hash", why: "SHA-256 of the random id in the cookie. A copy of the table holds no usable cookie." },
    { name: "user_id", type: "TEXT", why: "Whose session it is. Cascades." },
    { name: "created_at", type: "INTEGER", why: "Start of the absolute lifetime." },
    { name: "expires_at", type: "INTEGER", why: "End of the absolute lifetime. The CHECK says it is after created_at." },
    { name: "auth_at", type: "INTEGER", why: "When alice last proved who she is. Decides whether a sensitive action needs a fresh login." },
    { name: "ip", type: "TEXT", why: "For the 'your devices' page and for investigating." },
    { name: "user_agent", type: "TEXT", why: "The browser name, for the same page." },
  ] },
  { id: "tokens", name: "verification_tokens", short: "emailed links", summary: "Emailed links: hashed, for one purpose, spent once.", cols: [
    { name: "token_hash", type: "TEXT", key: true, lock: "hash", why: "SHA-256 of the random token in the link. The database never holds the link itself." },
    { name: "user_id", type: "TEXT", why: "Who the link is for. Cascades." },
    { name: "purpose", type: "TEXT", why: "verify_email, reset_password or change_email. A reset link cannot be spent as a verification link." },
    { name: "new_email", type: "TEXT", why: "For change_email: the address waiting for confirmation." },
    { name: "expires_at", type: "INTEGER", why: "One hour after it was made." },
    { name: "used_at", type: "INTEGER", why: "Set when spent. The spend is one UPDATE that only matches an unused row." },
  ] },
  { id: "twofactor", name: "two_factor", short: "authenticator secret", summary: "The authenticator-app secret, encrypted.", cols: [
    { name: "user_id", type: "TEXT", key: true, why: "One secret per person. Cascades." },
    { name: "secret_enc", type: "BLOB", lock: "encrypted", why: "Encrypted, because the server must read it back to check a code. The key lives outside the database." },
    { name: "confirmed_at", type: "INTEGER", why: "Empty until alice types one valid code, so a half-finished setup never locks her out." },
  ] },
  { id: "recovery", name: "recovery_codes", short: "recovery codes", summary: "Single-use codes for a lost phone, hashed.", cols: [
    { name: "code_hash", type: "TEXT", key: true, lock: "hash", why: "Hash of the code alice printed. Like a password, so never stored as typed." },
    { name: "user_id", type: "TEXT", why: "Whose code. Cascades." },
    { name: "used_at", type: "INTEGER", why: "Each code works once." },
  ] },
  { id: "audit", name: "audit_events", short: "what happened", summary: "What happened, and to whom. Survives deletion.", cols: [
    { name: "id", type: "INTEGER", key: true, why: "Counts up. Events are only ever added." },
    { name: "user_id", type: "TEXT", why: "Who it happened to. ON DELETE SET NULL, so the evidence outlives the user." },
    { name: "event", type: "TEXT", why: "signup, login_failed, password_changed, and so on." },
    { name: "ip", type: "TEXT", why: "Where from." },
    { name: "at", type: "INTEGER", why: "When." },
  ] },
]
export const tableOf = (id: TableId) => TABLES.find((t) => t.id === id)!

/** The ten claims schema.prove() tries to break, in its order. */
export const PROOF_CLAIMS = [
  "A second user with alice's email is refused",
  "An email that was not normalised is refused",
  "The same Google identity on a second user is refused",
  "A password row without a hash is refused",
  "A session for a user that does not exist is refused",
  "A session that ends before it starts is refused",
  "A token with an invented purpose is refused",
  "An unknown account status is refused",
  "Deleting alice removes her accounts, sessions and tokens",
  "Her audit events stay, with the user set to NULL",
]
export const PROOF_BY: Record<string, string> = {
  "A second user with alice's email is refused": "UNIQUE (email)",
  "An email that was not normalised is refused": "CHECK (email = lower(email))",
  "The same Google identity on a second user is refused": "UNIQUE (provider, subject)",
  "A password row without a hash is refused": "CHECK on password_hash",
  "A session for a user that does not exist is refused": "FOREIGN KEY",
  "A session that ends before it starts is refused": "CHECK (expires_at > created_at)",
  "A token with an invented purpose is refused": "CHECK on purpose",
  "An unknown account status is refused": "CHECK on status",
  "Deleting alice removes her accounts, sessions and tokens": "ON DELETE CASCADE",
  "Her audit events stay, with the user set to NULL": "ON DELETE SET NULL",
}

// ---------- the flows and their threats ----------
export type Lesson = { title: string; href: string }
const A = "/learn/computer-science/authentication"
const C = "/learn/computer-science/cryptography"
export const L = {
  basics: { title: "What authentication is", href: `${A}/auth-basics/what-is-authentication` },
  password: { title: "Password login", href: `${A}/passwords/password-login` },
  breached: { title: "Breached passwords", href: `${A}/passwords/breached-passwords` },
  sessions: { title: "Sessions and cookies", href: `${A}/sessions/sessions-and-cookies` },
  csrf: { title: "Cross-site request forgery", href: `${A}/sessions/csrf` },
  remember: { title: "Remember me", href: `${A}/sessions/remember-me` },
  totp: { title: "Two-factor codes (TOTP)", href: `${A}/multi-factor/totp` },
  sms: { title: "SMS and push", href: `${A}/multi-factor/sms-and-push` },
  bearer: { title: "Access and refresh tokens", href: `${A}/tokens/bearer-tokens` },
  apikeys: { title: "API keys", href: `${A}/tokens/api-keys` },
  oauth: { title: "OAuth 2.0", href: `${A}/delegated/oauth2` },
  oidc: { title: "OpenID Connect", href: `${A}/delegated/openid-connect` },
  hashing: { title: "Storing passwords safely", href: `${C}/hashing/password-hashing` },
  timing: { title: "Timing attacks", href: `${C}/attacks/timing-attacks` },
  random: { title: "Random numbers an attacker cannot guess", href: `${C}/keys/secure-random` },
  keys: { title: "Looking after keys", href: `${C}/keys/key-management` },
  passkeys: { title: "Passkeys", href: `${C}/protocols/passkeys` },
} satisfies Record<string, Lesson>

export type Flow = { id: string; name: string; steps: string; tables: TableId[]; attack: string; control: string; lessons: Lesson[] }
export const FLOWS: Flow[] = [
  { id: "signup", name: "Sign up", steps: "Alice enters an email and a password. We create the user as unverified, store the password hash, and email a link.", tables: ["users", "accounts", "tokens", "audit"],
    attack: "Someone signs up with alice's email first, or floods sign-up with other people's addresses.", control: "Unique normalised email. The account stays unverified until a single-use token from that mailbox is spent. Argon2id for the password, and breached passwords refused.", lessons: [L.password, L.breached, L.hashing] },
  { id: "login", name: "Log in", steps: "Alice sends email and password. We look up the password account, check the hash, and make a session with a new random id.", tables: ["users", "accounts", "sessions", "audit"],
    attack: "Guessing, credential stuffing, and telling which emails have accounts by timing or by different messages.", control: "A slow hash, the same answer for an unknown email and a wrong password, rate limits, and a new session id at login.", lessons: [L.password, L.breached, L.timing] },
  { id: "logout", name: "Log out", steps: "We delete the session row and clear the cookie.", tables: ["sessions", "audit"],
    attack: "A copied cookie keeps working after alice logs out.", control: "The row on the server is deleted. A cookie without its row is worth nothing.", lessons: [L.sessions] },
  { id: "change_password", name: "Change password", steps: "Alice proves she is alice again, sets a new password, and we end her other sessions.", tables: ["accounts", "sessions", "audit"],
    attack: "A stolen session is used to take the account for good.", control: "A fresh login first, revoke every other session, and tell alice by email.", lessons: [L.sessions, L.password] },
  { id: "reset", name: "Password reset", steps: "Alice asks for a link. We mail a token, she spends it, and sets a new password.", tables: ["users", "accounts", "tokens", "sessions", "audit"],
    attack: "A guessable, reusable or leaked reset link, or a reset form that reveals which emails exist.", control: "A random single-use hashed token that dies in an hour, the same reply for every email, and all sessions revoked afterwards.", lessons: [L.random, L.password] },
  { id: "change_email", name: "Change email", steps: "Alice proves herself again, names the new address, and we mail it a token. When it is spent, the email changes.", tables: ["users", "tokens", "sessions", "audit"],
    attack: "An attacker with a stolen session changes the email, then resets the password to the new one.", control: "A fresh login, a token to the new address, and a notice to the old one.", lessons: [L.sessions, L.basics] },
  { id: "factor", name: "Add or remove an authenticator", steps: "Alice scans a code into her app and types one valid code to confirm. Removing one is a sensitive action too.", tables: ["twofactor", "recovery", "sessions", "audit"],
    attack: "An attacker with a session adds their own authenticator, or removes alice's.", control: "A fresh login, confirmation with a valid code before the factor counts, and a notice by email.", lessons: [L.totp, L.sms] },
  { id: "recovery", name: "Recovery after a lost phone", steps: "Alice types one of her printed recovery codes. It is spent, and she sets up a new authenticator.", tables: ["recovery", "twofactor", "sessions", "audit"],
    attack: "The recovery path is weaker than the login, such as a support agent who switches the factor off on request.", control: "Hashed single-use codes, the same rate limits as login, and a notice by email.", lessons: [L.sms, L.totp] },
  { id: "link", name: "Link or unlink a provider", steps: "While logged in, alice goes through OpenID Connect with a provider. We store the pair (provider, subject).", tables: ["accounts", "sessions", "audit"],
    attack: "A provider email that was never verified is matched to an existing account, or a forged callback links the attacker's identity.", control: "Match on (provider, subject), never on email. The state and nonce checks, a unique constraint, and always one other way in.", lessons: [L.oauth, L.oidc, L.csrf] },
  { id: "delete", name: "Delete the account", steps: "Alice proves herself again and confirms. We wipe her credentials and free the email.", tables: ["users", "accounts", "sessions", "tokens", "twofactor", "recovery", "audit"],
    attack: "A stolen session deletes the account, or the sessions of a deleted account keep working.", control: "A fresh login, a cascade that removes every row that could log in, and an audit trail that stays.", lessons: [L.sessions] },
  { id: "admin", name: "Admin actions", steps: "A staff member locks or unlocks an account or ends all of its sessions.", tables: ["users", "sessions", "audit"],
    attack: "A stolen admin session, or an insider acting without a trace.", control: "Admins need a second factor, every action is an audit event, and there is no way in as another user that leaves no record.", lessons: [L.totp, L.sessions] },
]
export const flowOf = (id: string) => FLOWS.find((f) => f.id === id)!

// ---------- the break-it lab ----------
export type Control = { id: string; name: string; what: string; attack: string; blocked: string; open: string }
export const CONTROLS: Control[] = [
  { id: "unique_subject", name: "UNIQUE (provider, subject)", what: "One outside identity belongs to one user.", attack: "Alice's first \"Sign in with Google\" is sent twice (a double click).",
    blocked: "The second insert is refused. There is one user, and the login finds it.", open: "Two users now hold the same Google identity. The sign-in lands on whichever row the database returns first, and unlinking Google from one user leaves it working for the other. This one breaks integrity more than it opens a door." },
  { id: "revoke", name: "Revoke other sessions on password change", what: "A password change ends every session but the one making it.", attack: "Mallory stole alice's session cookie last week. Alice notices odd mail and changes her password.",
    blocked: "Mallory's session is deleted with the change. His next request is a stranger's.", open: "Mallory's session still works. The new password protected nothing he already had." },
  { id: "hash_ids", name: "Store a hash of the session id", what: "The table holds SHA-256 of the cookie, not the cookie.", attack: "Mallory reads the sessions table through a SQL injection hole, or a backup tape.",
    blocked: "He holds hashes. A cookie holding a hash is looked up as the hash of a hash and found nowhere.", open: "Every row is a working cookie. He logs in as every user who has a session." },
  { id: "single_use", name: "Spend a token once", what: "A reset link works one time.", attack: "The reset link sits in a mail archive, a proxy log and a browser history. Mallory finds it a day after alice used it.",
    blocked: "The row is marked used, so the link gets nothing.", open: "The link sets a new password again, while it has not yet expired." },
  { id: "foreign_keys", name: "Foreign keys switched on", what: "The connection enforces REFERENCES and ON DELETE CASCADE.", attack: "Alice deletes her account while her phone is still logged in.",
    blocked: "The cascade removes her sessions with her.", open: "Her user row is gone, but her session row is not. The phone stays logged in as a user that no longer exists, until the session expires." },
]
