import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  api: { term: "API", definition: "Application programming interface: the way one program asks another for something over the web, by sending a request and reading the reply." },
  apikey: { term: "API key", definition: "A long random secret that a program sends with each request to say which program or account is calling. It names a program, not a person at a screen." },
  bearer: { term: "Bearer secret", definition: "A secret that works for whoever holds it. The server cannot tell the real owner from a thief who copied it." },
  prefix: { term: "Prefix", definition: "Readable text at the start of a key, such as exa_live_, that says which service made it and for which environment." },
  checksum: { term: "Checksum", definition: "A short number computed from some text. If one character of the text changes, the number almost always no longer fits. It catches typos. It is not secret, so it protects against nothing else." },
  crc32: { term: "CRC-32", definition: "A common checksum that turns any text into a 32-bit number, written here as 8 hex characters. Anyone can compute it." },
  hash: { term: "Hash", definition: "A fixed-size fingerprint of some text. The same text always gives the same fingerprint, and nobody knows a way to go from the fingerprint back to the text." },
  sha256: { term: "SHA-256", definition: "A widely used hash that makes a 64-hex-character fingerprint. It is fast: one computer can do billions of them a second." },
  csprng: { term: "Secure random generator", definition: "A source of random bytes that is safe for secrets, such as the operating system's. Ordinary random functions (Math.random, Python's random) are not." },
  scope: { term: "Scope", definition: "One permission written on a key, such as invoices:read. A request is allowed only if the key lists the scope it needs." },
  leastprivilege: { term: "Least privilege", definition: "Give each key only the permissions its job needs, so a stolen key can do as little as possible." },
  rotation: { term: "Rotation", definition: "Replacing a key with a new one on a schedule or after a scare. Done well, the program never stops working." },
  revoke: { term: "Revoke", definition: "Mark a key as dead on the server, so every later request with it is refused." },
  grace: { term: "Grace period", definition: "The time during which an old key and its replacement both work, so every program has time to switch." },
  scanning: { term: "Secret scanning", definition: "A service that reads code pushed to a repository and looks for text shaped like a key. GitHub offers it, and tells the provider when it finds a key of a partner." },
  pushprotection: { term: "Push protection", definition: "A check that runs when you push code and blocks the push if it holds a secret, before the secret reaches the repository." },
  constanttime: { term: "Constant-time compare", definition: "Comparing two texts in the same time wherever they differ, so the time taken tells an attacker nothing about how much matched." },
  hmac: { term: "HMAC", definition: "A hash that mixes in a secret key, so only a holder of the key can make the output for a given input." },
  environment: { term: "Environment", definition: "A separate copy of a service: live holds real data and money, test holds pretend data. A key made for one is refused by the other." },
  hex: { term: "Hex", definition: "Writing bytes as pairs of the characters 0 to 9 and a to f. One byte is two characters." },
  bit: { term: "Bit", definition: "One yes or no. 160 bits can be arranged in 2 multiplied by itself 160 times ways, a number with 49 digits, about 1.5 × 10⁴⁸." },
}

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Explain what an API key is, when to use one and when not to, and what each piece of a good key is for.",
    minutes: 11,
    learned: [
      "An API key identifies a program or an account. Whoever holds it is let in, so it must stay on servers you control.",
      "A key is not a password (no person remembers it) and not a short-lived bearer token (it lasts until you end it).",
      "A good key has a prefix that names the service, a public id, a long random secret and a checksum.",
      "The server keeps the id and a hash of the secret, never the secret.",
    ],
    review: [
      { id: "who", question: "Alice's nightly script downloads her invoices from example.com. Which kind of sign-in fits?", options: ["Her password, typed by the script", "An API key made for that script", "A key hard-coded into a web page", "No sign-in, because it is her own data"], answer: 1, why: "A script cannot type a password or tap a phone, and a password would give it all of Alice's powers. A key made for it can be limited to reading invoices and ended without touching her password." },
      { id: "browser", question: "A developer puts a secret API key in the JavaScript of a public web page. What goes wrong?", options: ["Nothing, since the page is sent over an encrypted connection", "Anyone who opens the page can read the key and use it as the developer", "The key becomes shorter", "The browser deletes it"], answer: 1, why: "Everything sent to a browser can be read by the person using it. An encrypted connection hides the text from people on the network, not from the visitor. Keys that sit in pages or apps must be ones that are safe to publish." },
      { id: "secret-part", question: "Which piece of exa_live_7390adca_..._5ac6b09d is the secret?", options: ["exa_live_", "The 8 characters 7390adca (the id)", "The 40 characters in the middle", "The last 8 characters (the checksum)"], answer: 2, why: "The id is a public name for the row, and the prefix and checksum can be worked out from the rest. Only the long random middle part is unguessable, so only it proves anything." },
      { id: "checksum", question: "The checksum is not secret and anyone can compute it. Why is it in the key?", options: ["It makes the key harder to guess", "It lets a server or a scanner spot a typo or a cut-off copy without any database", "It encrypts the secret", "It stops a stolen key from working"], answer: 1, why: "A checksum only says whether the text is internally consistent. It adds no secrecy, so someone who steals a key can use it. What it gives is a cheap, offline test for typos and for 'does this text really look like one of our keys'." },
    ],
  },
  {
    id: "how",
    title: "How it works",
    promise: "Follow one key from the generator to the database and back, and say what scopes, limits, rotation and a leak response each add.",
    minutes: 13,
    learned: [
      "The secret is 20 bytes (160 bits) from a secure random generator, so there is nothing to guess.",
      "A random secret this long can be stored with a plain fast hash. Slow hashes are for passwords that people chose.",
      "The server finds the row by the public id, hashes the secret it received, and compares in constant time.",
      "Scopes, expiry, last-used time and limits make a stolen key small. Rotation with an overlap replaces keys without downtime.",
    ],
    review: [
      { id: "fast-hash", question: "Why is plain SHA-256 fine for storing an API key's secret, when it is wrong for a password?", options: ["SHA-256 is slower than password hashes", "The secret is 160 random bits, so trying every possibility is out of reach however fast the hash", "API keys are shorter than passwords", "The hash is encrypted afterwards"], answer: 1, why: "Password hashes are slow because people choose guessable passwords, and slowness makes each guess cost more. A random 160-bit secret has about 1.5 × 10⁴⁸ possibilities, and even a trillion guesses a second would need about 4.6 × 10²⁸ years." },
      { id: "id", question: "Why does the key contain a public id as well as the secret?", options: ["So the server can find the right row without putting the secret in a query", "So the key is longer", "Because hashes cannot be compared", "So the checksum has something to cover"], answer: 0, why: "With the id the server fetches one row and checks one hash. The secret never appears in a query, a log line or an index scan. (Some systems look up by the hash of the whole key instead, which works too.)" },
      { id: "typo", question: "A request arrives with a key whose checksum does not fit. What should the server do?", options: ["Look it up anyway, in case the checksum is wrong", "Refuse it at once, without asking the database", "Fix the last character and retry", "Lock the account"], answer: 1, why: "A key that fails its checksum was mistyped, cut off or made up. Refusing it costs nothing, and it keeps junk requests off the database." },
      { id: "overlap", question: "Why make the new key before ending the old one?", options: ["Two keys are more secure than one", "So every program can switch over while the old key still works, with no moment when requests are refused", "Because a key cannot be edited", "The server needs two rows to hash"], answer: 1, why: "A key lives in config files and environment variables on several machines. They cannot all change in the same second. A period when both work lets them switch one by one." },
    ],
  },
  {
    id: "build",
    title: "Build it",
    promise: "Write key generation, parsing, storage and verification, and refuse a wrong checksum, an unknown id, an empty key and a revoked key.",
    minutes: 13,
    learned: [
      "makeKey joins service, environment, id and secret, and puts the CRC-32 of that text on the end.",
      "checkKey refuses empty, wrong-shaped and wrong-checksum keys before any lookup.",
      "storedRow keeps the id and the SHA-256 of the secret, and verifyKey checks the secret before it tells anyone a key is revoked.",
      "During a rotation, a key works from its start up to but not including its end time, and not at all once revoked.",
    ],
    review: [
      { id: "order", question: "A key's row is revoked. A caller sends that id with the wrong secret. What should the log say, and why?", options: ["revoked, because the row says so", "wrong, because the secret is checked before the row's flags", "unknown, to hide the row", "ok, since the id matches"], answer: 1, why: "If the answer were 'revoked', anyone guessing at ids would learn which ids are real and which were revoked. Check the secret first. Only a caller who proved the secret hears about the state of the key." },
      { id: "hash-what", question: "What exactly is hashed and stored?", options: ["The whole key", "The secret piece only", "The id", "The prefix and checksum"], answer: 1, why: "Hashing the whole key would also work if the check did the same. This lesson hashes the secret piece, because that is the part that must never be written down." },
      { id: "until", question: "An old key has until = 200. At exactly second 200, does it work?", options: ["Yes, 200 is its last second", "No, 200 is the first second it no longer works", "Only if it is not revoked", "Only for GET requests"], answer: 1, why: "The solution here uses now < until, so the end time is the first moment of refusal. Whatever you choose, use the same comparison everywhere and write it down, or two servers disagree for one second." },
    ],
  },
  {
    id: "expert",
    title: "Use it and break it",
    promise: "Rotate a key in production with no downtime, answer a leak in the right order, and say what a scanner and a stolen database each do and do not give an attacker.",
    minutes: 13,
    learned: [
      "Rotate with a grace period: new key first, switch the programs, retire the old key at a set time.",
      "On a leak: revoke first, hand out the replacement, then read the last-used time and the logs. Cleaning up history comes last.",
      "A prefix and checksum let scanners find a key with almost no false alarms. A key with no prefix is invisible to them.",
      "With only a hash in the table, a stolen database holds nothing anyone can send as a key.",
    ],
    review: [
      { id: "leak-order", question: "A live key was pushed to a public repository an hour ago. What is the right first move?", options: ["Delete the commit and force-push", "Revoke the key", "Email the team", "Wait to see if anyone uses it"], answer: 1, why: "Anyone may already have a copy. Rewriting history does not touch forks, clones or cached views. Revoking is the only step that ends the key's power, and it takes effect on the next request." },
      { id: "backup", question: "Alice's key was revoked, then the database was restored from a backup taken the day before. What happens to the key?", options: ["It stays revoked", "It works again, because the restored row says it is not revoked", "It is deleted", "It becomes a test key"], answer: 1, why: "Revoking is a change to the live table, and a restore from before it undoes the change. After any restore, replay the revocations made since the backup, or keep revocations in a place the restore does not touch." },
      { id: "unprefixed", question: "A key made of 40 plain hex characters is committed to a public repository. Why will a scanner not report it?", options: ["Scanners do not read hex", "Git commit ids look the same, and without a prefix a scanner cannot tell the key from them", "The repository is public", "The key is too long"], answer: 1, why: "A scanner needs something to recognise. With a prefix and a checksum a match is almost always real. A bare run of hex also matches every SHA-1 commit id in the repository, so reporting it would bury people in false alarms." },
      { id: "stolen-db", question: "An attacker copies the whole table of keys. Each row holds an id and a SHA-256 hash of the secret. What can they do with it?", options: ["Build a working key from the id and the hash", "Nothing directly: they would have to find a secret whose hash matches, out of about 1.5 × 10⁴⁸", "Read every customer's secret", "Revoke all the keys"], answer: 1, why: "The key's secret is the thing whose hash is stored, and the hash cannot be turned back. Typing the hash as the secret fails, because the server hashes what it receives and compares that with the stored hash. The lab shows the refusal." },
    ],
  },
]

const references: Reference[] = [
  { title: "GitHub: Behind GitHub's new authentication token formats", href: "https://github.blog/engineering/platform-security/behind-githubs-new-authentication-token-formats/", note: "Prefixes, the CRC-32 checksum and why they make scanning cheaper." },
  { title: "GitHub Docs: About secret scanning", href: "https://docs.github.com/en/code-security/secret-scanning/introduction/about-secret-scanning", note: "Partner patterns, and what to do once a secret is exposed." },
  { title: "GitHub Docs: About push protection", href: "https://docs.github.com/en/code-security/secret-scanning/introduction/about-push-protection", note: "What it blocks, and what is on by default." },
  { title: "Stripe Docs: API keys", href: "https://docs.stripe.com/keys", note: "Prefixes, permissions, shown once, rotation with a grace period, access policies." },
  { title: "OWASP REST Security Cheat Sheet", href: "https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html", note: "Keys in headers and not in URLs, rate limits, and not relying on keys alone." },
]

export const meta: LessonMeta = {
  langs,
  code: ["apikey", "rotate"],
  exercises: ["key-env", "make-key", "check-key", "stored-row", "verify-key", "accepted-keys"],
  levels,
  glossary,
  references,
}
