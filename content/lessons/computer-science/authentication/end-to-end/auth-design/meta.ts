import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["ts", "python"]

const glossary: Record<string, GlossaryEntry> = {
  table: { term: "Table, row, column", definition: "A table is a grid in a database. Each row is one thing (one user, one session) and each column is one fact about it (the email, the expiry time)." },
  hash: { term: "Hash", definition: "A fixed-length fingerprint of some data. The same input always gives the same fingerprint, and nobody can work back from the fingerprint to the input." },
  aal: { term: "Authenticator assurance level (AAL)", definition: "NIST's scale of how sure a login makes us. AAL1: one factor. AAL2: two different factors. AAL3: two factors, one of them a hardware key that cannot be copied out and resists phishing." },
  factor: { term: "Factor", definition: "One kind of proof: something you know (a password), something you have (a phone or security key), something you are (a fingerprint)." },
  subject: { term: "Subject", definition: "The provider's own stable id for a person, sent in the sub claim of an OpenID Connect ID token. Unlike an email, it never changes and is never given to anyone else." },
  provider: { term: "Provider", definition: "The site that vouches for the person in \"Sign in with\", such as Google. Also called the identity provider." },
  constraint: { term: "Constraint", definition: "A rule the database enforces by itself: this column is never empty, this value is unique, this number is above that one. A write that breaks it is refused." },
  unique: { term: "UNIQUE", definition: "A constraint that refuses a second row with the same value (or the same pair of values) in the named columns." },
  foreignkey: { term: "Foreign key", definition: "A column that holds the id of a row in another table, such as sessions.user_id pointing at users.id. The database refuses a value that points at nothing, when it is told to check." },
  cascade: { term: "ON DELETE CASCADE", definition: "A foreign key setting: when the row pointed at is deleted, the rows pointing at it are deleted too. ON DELETE SET NULL instead keeps them and empties the pointer." },
  normalise: { term: "Normalise", definition: "Rewrite different spellings of one thing into one agreed form before storing or comparing it, such as lower-casing an email." },
  statemachine: { term: "State machine", definition: "A list of states and the events that move from one to another. Anything not on the list is refused." },
  reauth: { term: "Re-authentication", definition: "Asking the person to prove who they are again, right before a sensitive action, even though they are already logged in." },
  audit: { term: "Audit event", definition: "A row that records something that happened (who, what, when, from where). Rows are only ever added, and they are read when something goes wrong." },
  session: { term: "Session", definition: "What the server remembers about one logged-in browser. The browser holds a random id and the server holds the row." },
  token: { term: "Verification token", definition: "A long random value mailed to the person as part of a link. Whoever holds it proves they can read that mailbox." },
  oidc: { term: "OpenID Connect", definition: "The standard behind \"Sign in with\": the provider tells your site, in a signed message, who the person is." },
  lockin: { term: "Lock-in", definition: "How hard it is to leave a vendor: your users, their password hashes and your code all depend on it." },
}

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Say what a real login system has to do, flow by flow, and which attack each flow must withstand.",
    minutes: 12,
    learned: [
      "A real login is eleven flows, not one form: sign-up, login, logout, password change and reset, email change, authenticator add and remove, recovery, provider link and unlink, delete, admin.",
      "Ask first who logs in, with which methods, and how sure the login must be.",
      "Every flow touches some tables and has an attack waiting for it.",
    ],
    review: [
      { id: "why-plan", question: "Why list every flow before choosing tables or a library?", options: ["It is the order the code is written in", "The flows decide which tables, checks and controls the system needs, and the forgotten ones (reset, recovery, delete) are where attackers go", "Libraries need a list of flows to start", "It makes the lesson longer"], answer: 1, why: "Sign-up and login get built because they are obvious. Reset, change email and recovery are skipped or rushed, and they are the paths that take accounts over." },
      { id: "reset-flow", question: "Which flow touches users, accounts, verification tokens, sessions and the audit log?", options: ["Log out", "Password reset", "Link a provider", "Sign up"], answer: 1, why: "A reset reads the user, spends a token, writes a new password hash into accounts, ends sessions and records the event. Log out touches sessions and audit only. Linking touches accounts, sessions and audit. Sign-up has no sessions to end." },
      { id: "aal-one", question: "example.com asks for a password and then an authenticator-app code. Which NIST level is that at best?", options: ["AAL1", "AAL2", "AAL3", "None: codes do not count"], answer: 1, why: "Two different factors (something known, something held) is AAL2. AAL3 would need a hardware key that cannot be copied out. A code from an app is a real second factor." },
    ],
  },
  {
    id: "how",
    title: "How the pieces fit",
    promise: "Read the seven tables, say why each column exists, and follow an account through its four states.",
    minutes: 13,
    learned: [
      "Users are people. Accounts are ways to log in, so one person can have a password and a provider. The email is never the key.",
      "Sessions, tokens and recovery codes are stored hashed, so a copy of the database holds nothing to send.",
      "Constraints and cascades keep the data honest even when code is wrong.",
      "An account is unverified, active, locked or deleted, and each event may also have to end sessions, tell the person or ask for the password again.",
    ],
    review: [
      { id: "email-key", question: "Why is the email a column of users and not the login key?", options: ["Emails are too long to index", "People change their email, and a login keyed on it breaks every table that points at it; the stable id is the key", "Databases cannot store emails as keys", "Providers forbid it"], answer: 1, why: "An email changes and can be reused by someone else later. Everything points at the user id instead, so a change of email changes one cell." },
      { id: "pw-change-sessions", question: "Alice changes her password. Which sessions should end?", options: ["None: she is logged in", "All of them, including hers", "All but the one making the change", "Only the oldest"], answer: 2, why: "If an attacker holds a stolen session, the new password must cut it off. The session she is using stays, so she is not thrown out of the page that just thanked her." },
      { id: "locked-reset", question: "A locked account asks for a password reset. What does the lifecycle say?", options: ["Allowed, and it unlocks the account", "Allowed, and the account stays locked", "Refused: reset is only allowed on an active account", "Allowed once"], answer: 2, why: "In this design only unlock moves out of locked, and an admin or a rule decides that. A reset from a locked state would let whoever locked the account out undo it with an email." },
      { id: "audit-null", question: "Why does audit_events use ON DELETE SET NULL while every other table uses CASCADE?", options: ["It is faster", "The record of what happened must outlive the person, so the user is blanked but the event stays", "Audit rows have no user", "NULL saves space"], answer: 1, why: "When alice deletes her account, her sessions and passwords must go. The history of what happened to the account must stay for investigating misuse." },
    ],
  },
  {
    id: "build",
    title: "Build it",
    promise: "Write the small decisions of the plan yourself, then read the schema and lifecycle that enforce them against a real database.",
    minutes: 13,
    learned: [
      "The key for an email is NFKC-normalised, trimmed and lower-cased, and nothing more.",
      "A transition is one lookup in a table, then a check of the login age, then one transaction.",
      "A token is spent by one UPDATE that also checks its purpose, its use and its expiry.",
      "SQLite checks foreign keys only when told to, per connection.",
    ],
    review: [
      { id: "select-update", question: "A reset token is checked with a SELECT and then marked used with a second statement. What can go wrong?", options: ["Nothing: both run quickly", "Two requests at the same instant can both pass the SELECT and both spend the token", "The SELECT locks the table", "The token expires in between"], answer: 1, why: "The check and the spend must be one atomic step. The UPDATE with the conditions in its WHERE clause (unused, right purpose, not expired) lets only one request win." },
      { id: "pragma", question: "A cascade is declared on sessions.user_id, yet deleting a user leaves its sessions behind in SQLite. Likely cause?", options: ["Cascades only work in Postgres", "The connection never switched foreign keys on", "The user had too many sessions", "The sessions had expired"], answer: 1, why: "SQLite enforces foreign keys per connection and only after PRAGMA foreign_keys = ON. The lesson's own test shows the orphan session without it." },
      { id: "others-null", question: "revoke 'others' is called with no current session id, and the code runs DELETE ... WHERE id_hash != NULL. What is deleted?", options: ["Every other session", "Nothing, because comparing to NULL is never true", "Every session", "An error is raised"], answer: 1, why: "In SQL a comparison with NULL is unknown, so no row matches and nothing is revoked. The listing passes an empty string instead, so a missing value ends everything." },
    ],
  },
  {
    id: "expert",
    title: "At work",
    promise: "Choose between writing it, a library and a hosted service, break the design on purpose, and answer design questions on auth.",
    minutes: 12,
    learned: [
      "Build, library and hosted differ in control, cost, lock-in, compliance and who is paged.",
      "Each control in the plan stops a specific attack, and removing it lets that attack through.",
      "Matching a provider login on (provider, subject) and never on email is what stops account merging attacks.",
    ],
    review: [
      { id: "hosted-page", question: "example.com uses a hosted login service and it has an outage. Who fixes it?", options: ["The example.com engineers", "The vendor, while example.com's login stays down", "The users", "The browser vendors"], answer: 1, why: "That is the trade: no patching, no pager for the service itself, and no way to fix it yourself either." },
      { id: "hash-dump", question: "An attacker copies the whole sessions table. With hashed session ids, what do they have?", options: ["Every user's cookie", "Fingerprints of cookies that nobody can send back as cookies", "Every user's password", "Nothing at all"], answer: 1, why: "A cookie must be the original random value. A SHA-256 of it is useless as a cookie, and the original cannot be worked out from it. They still have user ids and times, so the table is still sensitive." },
      { id: "email-link", question: "A provider says the user's email is alice@example.com but not that it was verified. What should the login do?", options: ["Log in as the existing alice", "Match only on (provider, subject), and treat the email as unverified", "Create a second alice", "Reject all providers"], answer: 1, why: "Matching on an unverified email lets anyone who can set that address at a provider walk into the account. The subject is the stable identity; the email is only a claim." },
    ],
  },
]

const references: Reference[] = [
  { title: "NIST SP 800-63B-4, Digital Identity Guidelines: Authentication and Authenticator Management", href: "https://pages.nist.gov/800-63-4/sp800-63b.html", note: "Authenticator assurance levels and reauthentication timeouts (section 2)." },
  { title: "OWASP Forgot Password Cheat Sheet", href: "https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html", note: "Same reply for known and unknown accounts, random single-use tokens, notice after a reset." },
  { title: "OWASP Authentication Cheat Sheet", href: "https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html", note: "Re-authentication for sensitive features, generic error messages, notifying the user." },
  { title: "OWASP Session Management Cheat Sheet", href: "https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html", note: "Renewing the id after a privilege change, storing a hash of the session token, timeouts." },
  { title: "Better Auth: Database concepts", href: "https://www.better-auth.com/docs/concepts/database", note: "The four core tables (user, session, account, verification) and the provider and account id pair." },
]

export const meta: LessonMeta = { langs, code: ["schema", "lifecycle"], exercises: ["normalise-email", "next-state", "revoke-which", "needs-reauth", "token-usable"], levels, glossary, references }
