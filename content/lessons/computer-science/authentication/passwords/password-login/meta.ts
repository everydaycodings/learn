import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  verifier: { term: "Verifier", definition: "The part of a site that checks what a user typed against what is stored. NIST uses this word. In this lesson it is the sign-in code." },
  hash: { term: "Hash", definition: "A function that turns any input into a fixed-size scramble, the same every time for the same input, and that you cannot run backwards. You can only guess inputs and compare." },
  salt: { term: "Salt", definition: "A random value, different for every user, hashed together with the password. It is public and is stored in the record. It makes equal passwords hash differently and stops one precomputed table working on every user." },
  pbkdf2: { term: "PBKDF2", definition: "Password-Based Key Derivation Function 2: it feeds a password and salt through HMAC-SHA-256 again and again, so that every guess costs an attacker the same repeated work. The number of repeats is the cost." },
  cost: { term: "Cost (iterations)", definition: "How many times PBKDF2 repeats its inner step. OWASP's current figure for PBKDF2 with SHA-256 is 600,000. A higher cost slows an attacker and your own sign-in by the same factor." },
  record: { term: "Record", definition: "The one line stored for each user: the algorithm, its cost, the salt and the hash. It holds everything needed to check a password later, except the password." },
  constanttime: { term: "Constant-time comparison", definition: "Comparing two byte strings so that the time taken does not depend on where they first differ. A normal comparison stops at the first difference, and that early stop can be measured." },
  enumeration: { term: "Account enumeration", definition: "Learning which names have accounts, from a difference in what the site says or how long it takes. The list then feeds guessing, phishing and credential stuffing." },
  dummy: { term: "Dummy hash", definition: "A hash computed for a name that does not exist, at today's cost, and thrown away. It makes an unknown name take as long as a known one." },
  throttle: { term: "Throttling", definition: "Slowing down repeated failures, for example by making the wait longer after each one. The account stays usable, but guessing gets slow." },
  lockout: { term: "Lockout", definition: "Refusing all sign-ins to an account for a while, or until it is unlocked, after too many failures. It stops guessing and also lets an attacker lock a real user out." },
  stuffing: { term: "Credential stuffing", definition: "Trying username and password pairs leaked from other sites. Each pair is tried once or twice, so a per-account limit hardly slows it. People who reuse a password are the ones it catches." },
  blocklist: { term: "Blocklist", definition: "A list of passwords the site refuses: common ones, breached ones and ones tied to the service. NIST requires a verifier to check new passwords against such a list." },
  nfc: { term: "Unicode normalisation (NFC)", definition: "Writing text in one standard form. The letter e with an accent can be one character or two (e, then a combining accent). NFC joins them, so both spellings give the same password bytes." },
  token: { term: "Reset token", definition: "A random value emailed in a reset link. Whoever holds it can set a new password, so it must be unguessable, used once and short-lived." },
  csprng: { term: "Secure random source", definition: "A random number generator meant for secrets, fed by the operating system. Use it for salts and tokens, never an ordinary random function." },
}

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Explain what a site keeps for each user, what it checks at sign-in, and why it answers so little.",
    minutes: 12,
    learned: [
      "A site stores one record per user and never the password itself",
      "Today's sign-up rules ask for length and a blocklist, not capitals and symbols",
      "A failed sign-in must look the same whatever went wrong",
      "A password reset is a second way in, so it needs the same care",
    ],
    review: [
      { id: "q1", question: "Which sign-up rule does NIST SP 800-63B-4 say a verifier must not impose?", options: ["A minimum length of 15 characters", "A mix of capitals, digits and symbols", "A check against a list of breached passwords"], answer: 1, why: "Composition rules are on the list of things a verifier SHALL NOT impose. A minimum length and a blocklist check are both required." },
      { id: "q2", question: "Mallory types a name that has no account. Alice's friend types alice with a wrong password. What should each of them be told?", options: ["Mallory: no such user. The friend: wrong password.", "The same words to both: wrong user or password.", "Mallory: nothing. The friend: wrong password."], answer: 1, why: "Different words let an attacker list the names that exist. One sentence for every failure leaks nothing." },
      { id: "q3", question: "Why does each stored record carry its own cost?", options: ["So the cost can be raised for new records while old ones still check correctly", "So an attacker can read the password from it", "So the salt can be shorter"], answer: 0, why: "The record says how it was made, so sign-in reads the cost from it. That lets a site raise the cost over time without breaking anyone." },
    ],
  },
  {
    id: "how",
    title: "How it works",
    promise: "Follow a sign-up, a sign-in, a throttled run of guesses and a reset, with the real numbers.",
    minutes: 13,
    learned: [
      "The five steps of a sign-in, and where each leak hides",
      "Why an unknown name needs a dummy hash, and why old records need a top-up",
      "How throttling and lockout change the guesses an attacker gets",
      "What a reset link is made of, and the six ways it can fail",
    ],
    review: [
      { id: "q1", question: "Bob signs in with the right password. His record has a cost of 100,000 and today's is 600,000. What does the site store?", options: ["A new record made from the password he just typed", "A new record made from his old stored hash", "Nothing: old records are never changed"], answer: 0, why: "Only the typed password can be hashed again at the new cost, and only once it has been checked. Hashing the stored hash would make the stored hash the thing that signs you in." },
      { id: "q2", question: "After 5 free tries, the wait doubles: 1 second, 2, 4 and so on, up to an hour. How many guesses does an attacker get in the first hour?", options: ["5", "16", "35"], answer: 1, why: "5 at once, then the 6th after 1 second, the 7th after 3 seconds in all, and so on, up to the 16th at about 34 minutes. The 17th would come after 68 minutes. 35 is the number for a ten-minute lockout." },
      { id: "q3", question: "What is the dummy hash for?", options: ["To store spare passwords", "To make a sign-in for an unknown name take as long as one for a real name", "To speed up the check for real users"], answer: 1, why: "Without it, an unknown name returns at once and a real name takes the cost of a hash. The difference is easy to measure and names the accounts." },
      { id: "q4", question: "Why does the database keep only a hash of the reset token?", options: ["So that a leaked table does not hand out working reset links", "Because the token is too long to store", "So the token can be emailed twice"], answer: 0, why: "Whoever holds a live token can set a new password. Storing its hash means a thief of the table cannot use it. A fast hash is enough because the token is 32 random bytes and cannot be guessed." },
    ],
  },
  {
    id: "build",
    title: "Build it",
    promise: "Write sign-up, sign-in with an upgrade, a throttle and a reset, and check each against its attack.",
    minutes: 13,
    learned: [
      "Sign-up checks and the stored record",
      "A sign-in with one reply, one amount of work and a constant-time compare",
      "Counting failures for every name, so refusals leak nothing",
      "A reset that is single-use, short-lived, hashed and silent about who exists",
    ],
    review: [
      { id: "q1", question: "A sign-in returns at once when the name is not in the database. What leaks?", options: ["The salt of every user", "Which names exist, from how long the reply takes", "The password of the unknown user"], answer: 1, why: "A real name costs a full hash and an unknown one costs almost nothing. A client measuring the reply times can tell them apart, even if the words are the same." },
      { id: "q2", question: "The throttle counts failures only for names that exist. What leaks?", options: ["Which names exist, because only they ever answer 'try again later'", "The hash of alice's password", "Nothing: it is a good design"], answer: 0, why: "After five bad tries a real name changes its answer and an invented one does not. Count every name that is typed, real or not." },
      { id: "q3", question: "The upgrade stores a new record only after the password checked out. Why not before?", options: ["It would be slower", "Until the check passes, the typed text is not known to be the user's password, and anyone could overwrite the record", "The salt would repeat"], answer: 1, why: "Before the check, the text is just something a stranger typed. Writing a record from it would let a wrong guess change a real user's password." },
    ],
  },
  {
    id: "expert",
    title: "In real code",
    promise: "Choose a maintained library, and attack a naive login to see each fix close a hole.",
    minutes: 12,
    learned: [
      "Which algorithm OWASP prefers, and why a listing may use another",
      "What a good library does for you, and what it leaves to you",
      "How credential stuffing differs from guessing, and what stops it",
      "How to answer the usual interview questions on logins and resets",
    ],
    review: [
      { id: "q1", question: "OWASP's order of preference for new password storage starts with:", options: ["PBKDF2, because it is the oldest", "Argon2id, then scrypt, then bcrypt for old systems", "SHA-256 with a salt"], answer: 1, why: "Argon2id is first. PBKDF2 is the choice when FIPS-140 approval is needed, and is what the listings here use because every language can run it without extra packages." },
      { id: "q2", question: "Which defence helps most against credential stuffing, where each stolen pair is tried once or twice?", options: ["Locking an account after five failures on that account", "Refusing breached passwords at sign-up, and a second factor", "A longer salt"], answer: 1, why: "A per-account limit never triggers on one try. Refusing passwords that appear in breaches and requiring a second factor stop the pairs from working." },
      { id: "q3", question: "A site locks an account for good after 5 failures. What can an attacker do with that?", options: ["Lock any user out, by failing 5 times on purpose", "Read the user's password", "Nothing"], answer: 0, why: "The attacker needs no password to cause the lockout. That is why OWASP suggests letting the forgot-password flow unlock, and why waits that grow are used." },
    ],
  },
]

const references: Reference[] = [
  { title: "NIST SP 800-63B-4: Authentication and Authenticator Management, section 3.1.1.2 and 3.2.2", href: "https://pages.nist.gov/800-63-4/sp800-63b/authenticators/", note: "Length, composition, blocklist, paste, NFC, salt, and the limit of 100 consecutive failures." },
  { title: "OWASP Password Storage Cheat Sheet", href: "https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html", note: "Argon2id first; PBKDF2-HMAC-SHA256 at 600,000 iterations; upgrading on the next login." },
  { title: "OWASP Authentication Cheat Sheet", href: "https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html", note: "One generic message, equal response time, throttling and lockout, credential stuffing." },
  { title: "OWASP Forgot Password Cheat Sheet", href: "https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html", note: "Reset tokens: random, single use, expiring, same reply, sessions." },
  { title: "RFC 7914, section 11: test vectors for PBKDF2-HMAC-SHA-256", href: "https://www.rfc-editor.org/rfc/rfc7914.txt", note: "The vectors the lesson's PBKDF2 is checked against." },
]

export const meta: LessonMeta = {
  langs,
  code: ["login", "reset"],
  exercises: ["same-reply", "check-new", "needs-upgrade", "work-for", "redeem-token", "login"],
  levels,
  glossary,
  references,
}
