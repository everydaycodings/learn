import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  hash: { term: "Hash", definition: "A recipe that turns any text into a fixed-size fingerprint, the same every time, and cannot be run backwards. SHA-256 gives 32 bytes." },
  salt: { term: "Salt", definition: "A random value chosen for each user, mixed into the hash and stored in the open next to it. It makes equal passwords differ and ruins tables made in advance." },
  gpu: { term: "Graphics card (GPU)", definition: "A chip with thousands of small cores that all do the same simple job at once. Built for pictures, and very good at trying hash guesses in parallel." },
  guessrate: { term: "Guesses per second", definition: "How many passwords an attacker can test each second against a stolen hash. Every figure in this lesson says which rate it assumed and where it came from." },
  passwordhash: { term: "Password hash", definition: "A hash built for passwords: it takes a salt and a cost setting, and it is slow on purpose. PBKDF2, bcrypt, scrypt and Argon2id are password hashes. SHA-256 is not." },
  hmac: { term: "HMAC", definition: "A keyed hash: SHA-256 mixed with a secret key so that only someone with the key can compute it. PBKDF2 uses the password as the key." },
  iteration: { term: "Iteration", definition: "One more turn of the loop. PBKDF2 with 600,000 iterations calls HMAC 600,000 times, each on the result of the one before." },
  pbkdf2: { term: "PBKDF2", definition: "Password-Based Key Derivation Function 2, from RFC 8018. It chains HMAC calls a set number of times. It is slow, but it needs almost no memory." },
  bcrypt: { term: "bcrypt", definition: "A password hash from 1999 built on the Blowfish cipher. Its cost is a power of two (the work factor), and it reads only the first 72 bytes of a password." },
  scrypt: { term: "scrypt", definition: "A password hash from RFC 7914 that fills a large table of memory, then reads it in an order the data chooses. Its settings are N (table rows), r (row size) and p (parallel copies)." },
  argon2: { term: "Argon2id", definition: "The winner of the 2015 Password Hashing Competition, in RFC 9106. Three settings: memory m, passes t and lanes p. The id version is the one to use when unsure." },
  memoryhard: { term: "Memory-hard", definition: "A function that needs a lot of memory as well as time, so that special hardware with many small cores gains little." },
  workfactor: { term: "Work factor, cost", definition: "The setting that makes one hash slower: iterations for PBKDF2, a power of two for bcrypt, N for scrypt, memory and passes for Argon2id." },
  constanttime: { term: "Constant-time comparison", definition: "Comparing two values so that the time taken does not depend on where they first differ. A normal equality check can stop early and leak how many bytes matched." },
  rehash: { term: "Rehash on login", definition: "When a user logs in with the right password and the stored record is weaker than today's settings, hash the password again with the new settings and replace the record." },
  pepper: { term: "Pepper", definition: "A secret shared by all records and kept outside the database, mixed into the hash with a key. It helps when only the database leaks." },
  blocklist: { term: "Blocklist", definition: "A list of passwords known to be common or breached. A new password found on it is refused." },
  kanon: { term: "k-anonymity lookup", definition: "Checking a password against a breach list by sending only the first 5 characters of its SHA-1. The service returns every hash that starts that way and you look for yours locally." },
  nist: { term: "NIST SP 800-63B-4", definition: "The US digital identity guideline for authentication, revision 4. It sets the rules for password length, blocklists, rotation and storage that this lesson follows." },
  passkey: { term: "Passkey", definition: "A login that proves possession of a private key by signing a challenge, with no password to guess, steal or reuse. The protocols lesson covers it." },
}

const references: Reference[] = [
  {
    title: "OWASP Password Storage Cheat Sheet",
    href: "https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html",
    note: "The Argon2id, scrypt, bcrypt and PBKDF2 settings in level 4, the 72-byte advice and the pepper advice. Read December 2026.",
  },
  {
    title: "NIST SP 800-63B-4: Digital Identity Guidelines, Authentication and Authenticator Management",
    href: "https://pages.nist.gov/800-63-4/sp800-63b.html",
    note: "Section 3.1.1.2 for password length, blocklists, composition rules, rotation and storage, and section 3.2.2 for rate limiting (no more than 100 consecutive failed attempts).",
  },
  {
    title: "RFC 9106: Argon2, the Memory-Hard Function for Password Hashing and Proof-of-Work Applications",
    href: "https://www.rfc-editor.org/rfc/rfc9106",
    note: "The three settings, the types and the two recommended parameter sets in section 4.",
  },
  {
    title: "RFC 7914: The scrypt Password-Based Key Derivation Function",
    href: "https://www.rfc-editor.org/rfc/rfc7914",
    note: "The algorithm the memory figure follows, and the PBKDF2 and scrypt test vectors in sections 11 and 12 that the code here is checked against.",
  },
  {
    title: "Hashcat v6.2.6 benchmark on the NVIDIA RTX 4090, by Chick3nman",
    href: "https://gist.github.com/Chick3nman/32e662a5bb63bc4f51b847bb422222fd",
    note: "The source of every guess rate in this lesson. Have I Been Pwned documents the range lookup used in level 4 at haveibeenpwned.com/API/v3.",
  },
]

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Explain why a fast hash is the wrong tool for passwords, and what makes a guess expensive.",
    minutes: 12,
    learned: [
      "A salt makes the thief start again for each user, but it does not slow one guess down.",
      "What decides how long a password lasts is the thief's guesses per second.",
      "One graphics card makes 21,975,500,000 SHA-256 guesses a second, so 8 random lowercase letters last about 5 seconds.",
      "A password hash is slow on purpose: one login pays the cost once, and a thief pays it for every guess.",
      "The four to know are PBKDF2, bcrypt, scrypt and Argon2id.",
    ],
    review: [
      {
        id: "salt-limit",
        question: "Every user has a salt, and the database is stolen. What does the salt not protect against?",
        options: [
          "A table of hashes made in advance",
          "Two users with the same password having the same hash",
          "One user's weak password being guessed quickly",
          "The thief sharing the work between users",
        ],
        answer: 2,
        why: "The salt makes each user cost separately. It does not make one guess slower, so a weak password such as dragon, which is guess number 5, still falls at once.",
      },
      {
        id: "fast-bad",
        question: "Why is a hash that is very fast a problem for passwords?",
        options: [
          "It makes the login page load slowly",
          "The thief tests guesses at the same speed, so more guesses fit into each second",
          "Fast hashes are always shorter",
          "They cannot be salted",
        ],
        answer: 1,
        why: "The site hashes once per login, and the thief once per guess. Speed helps the side that hashes the most, and that is the thief.",
      },
      {
        id: "cost-who",
        question: "A site makes its password hash 1,000 times slower. Who pays the extra cost?",
        options: [
          "Only the thief",
          "Only the site",
          "Both, but the thief pays it once for every guess and the site once for every login",
          "Nobody, the work is free on a graphics card",
        ],
        answer: 2,
        why: "A login is one hash, and cracking is millions or billions of hashes. The same slowdown is a small cost for one and a huge one for the other.",
      },
      {
        id: "rate-eight",
        question: "8 random lowercase letters, stored as one pass of SHA-256, against one RTX 4090. About how long on average?",
        options: ["About 5 seconds", "About 5 days", "About 5 years", "About 5 million years"],
        answer: 0,
        why: "26 choices in 8 places is 208,827,064,576 passwords. On average half are tried, at 21,975,500,000 a second: 4.8 seconds.",
      },
    ],
  },
  {
    id: "how",
    title: "How it works",
    promise: "Follow PBKDF2 round by round, and see why memory beats iterations against graphics cards.",
    minutes: 14,
    learned: [
      "PBKDF2 calls HMAC again and again, each call on the result of the one before, and XORs the results together.",
      "Iterations add time but need almost no memory, so a graphics card still runs thousands at once.",
      "scrypt fills a table, then reads it in an order the data chooses, so a cheaper attacker pays in time.",
      "Argon2id has three settings: memory m, passes t and lanes p.",
      "bcrypt reads only the first 72 bytes of a password.",
    ],
    review: [
      {
        id: "pbkdf2-chain",
        question: "In PBKDF2, why can an attacker not compute iteration 600,000 without doing the 599,999 before it?",
        options: [
          "Each HMAC call takes the result of the one before as its input",
          "The iterations are encrypted",
          "The salt changes in every iteration",
          "A graphics card cannot count that high",
        ],
        answer: 0,
        why: "U2 is the HMAC of U1, U3 of U2 and so on. The chain is sequential, so the time is added up. The attacker can still run many different guesses side by side.",
      },
      {
        id: "gpu-iter",
        question: "Why do graphics cards gain so much on PBKDF2?",
        options: [
          "PBKDF2 has a weak salt",
          "Each guess needs only a few hundred bytes, so thousands of cores can each run their own guess",
          "Graphics cards know the password",
          "Iterations are skipped by the hardware",
        ],
        answer: 1,
        why: "The work per guess is small and the state is tiny, which is exactly what thousands of small cores are good at. Memory-hard hashes take that advantage away.",
      },
      {
        id: "lean",
        question: "An attacker keeps one row in every 4 of the scrypt table in the figure (N = 16). What happens?",
        options: [
          "The answer is wrong",
          "The same answer comes out, using 4 of 16 rows and about twice the block mixes (61 instead of 32)",
          "The attacker saves time and memory",
          "The table cannot be rebuilt",
        ],
        answer: 1,
        why: "Dropped rows are rebuilt from the kept ones when a read needs them. The answer is identical, and the price is time: 61 block mixes against 32.",
      },
      {
        id: "bcrypt-72",
        question: "A site hashes passwords with bcrypt. Two users have passwords that share the same first 72 bytes and differ afterwards. What happens?",
        options: [
          "Both passwords are rejected",
          "They get different hashes",
          "Either password opens either account, because bcrypt reads only 72 bytes",
          "The login is slower",
        ],
        answer: 2,
        why: "bcrypt ignores everything after byte 72. The lesson shows this with a real bcrypt run, where 72 a's, 73 a's and 80 a's all give the same hash.",
      },
    ],
  },
  {
    id: "build",
    title: "Build it",
    promise: "Write PBKDF2 from scratch on top of HMAC and match the published test vector.",
    minutes: 15,
    learned: [
      "You wrote one PBKDF2 block, the loop that makes longer keys, the guess-time formula, the rehash test, the breach lookup, the constant-time compare and the length policy.",
      "You matched RFC 7914's test vector and the platform's own PBKDF2.",
      "Block numbers start at 1, and the block number is part of the first HMAC input.",
      "Never ask a stored hash for more than the hash size: the attacker needs only the first block.",
    ],
    review: [
      {
        id: "block-number",
        question: "Your PBKDF2 gives the right first 32 bytes but the second 32 bytes repeat the first. What did you forget?",
        options: [
          "The salt",
          "To increase the block number for the second block",
          "To XOR the iterations",
          "To use HMAC",
        ],
        answer: 1,
        why: "The block number is part of the first HMAC input. If it stays at 1, every block comes out equal.",
      },
      {
        id: "xor-all",
        question: "Your block comes out as U2 for two iterations. What is wrong?",
        options: [
          "You must XOR all the U values together, not return the last",
          "You need more iterations",
          "The salt is too short",
          "HMAC is the wrong function",
        ],
        answer: 0,
        why: "PBKDF2 returns the XOR of every U. The last one alone is a different value.",
      },
      {
        id: "extra-block",
        question: "A site stores 64 bytes from PBKDF2-HMAC-SHA-256 instead of 32. Who is hurt?",
        options: [
          "The attacker, who now has more to compute",
          "Nobody",
          "The site, which pays for two blocks, while the attacker can test a guess with the first block alone",
          "The user, whose password becomes longer",
        ],
        answer: 2,
        why: "The two blocks are computed one after the other. The attacker compares only the first 32 bytes of each guess, so the second block costs the defender and not the attacker.",
      },
      {
        id: "compare-early",
        question: "Why must stored hashes be compared with a constant-time function?",
        options: [
          "Because equality does not work on bytes",
          "Because an early exit makes a wrong guess answer faster when its first bytes are wrong, and the time leaks how many bytes matched",
          "Because hashes are secret",
          "Because it is faster",
        ],
        answer: 1,
        why: "A normal comparison stops at the first difference. Measured over many tries, the time tells an attacker how many leading bytes were right.",
      },
    ],
  },
  {
    id: "expert",
    title: "Use it and break it",
    promise: "Store passwords with the settings in use today, upgrade them at login, and answer common interview questions.",
    minutes: 15,
    learned: [
      "Use Argon2id with at least 19 MiB, 2 passes and 1 lane. If it is missing, scrypt N = 2^17, bcrypt work factor 10 or more, or PBKDF2 with 600,000 iterations.",
      "Pick the cost by measuring on your own server, and upgrade old records at the next successful login.",
      "NIST SP 800-63B-4 asks for 15 or more characters, a blocklist check, no composition rules and no forced rotation.",
      "A login must take the same time for names that exist and names that do not, and slow hashes make a login flood expensive for you too: rate-limit.",
      "Passkeys remove the password altogether, and a password manager makes long random passwords easy.",
    ],
    review: [
      {
        id: "upgrade-login",
        question: "You raise the cost setting. When can old records be re-hashed with it?",
        options: [
          "Straight away, for everyone, in one batch",
          "At the next successful login, when the real password is in hand",
          "Never, because the hash cannot be changed",
          "Only when the user resets the password",
        ],
        answer: 1,
        why: "A hash cannot be recomputed without the password. At login the site holds it for a moment and can hash it again with the new settings.",
      },
      {
        id: "no-rotation",
        question: "According to NIST SP 800-63B-4, how often must users be made to change a password?",
        options: ["Every 90 days", "Every year", "Never on a schedule: only when there is evidence of compromise", "Every time they log in"],
        answer: 2,
        why: "Verifiers must not require periodic changes. They must force one if the password may be compromised.",
      },
      {
        id: "unknown-name",
        question: "A login page answers instantly for a name that does not exist, and after 130 ms for one that does. What is the problem?",
        options: [
          "Nothing, speed is good",
          "An attacker can tell which names have accounts by timing",
          "The server cannot hash",
          "The pepper leaks",
        ],
        answer: 1,
        why: "The slow answer comes from the password hash. If the site skips the hash for unknown names, timing gives them away. Hash a dummy record anyway.",
      },
      {
        id: "kanon",
        question: "What does a breached-password check send to the service?",
        options: [
          "The password",
          "The whole SHA-1 of the password",
          "The first 5 characters of the SHA-1 of the password",
          "The user's e-mail address",
        ],
        answer: 2,
        why: "The service returns every hash that starts with those 5 characters, and the site looks for the rest of its own hash in the answer. The service never learns the password.",
      },
    ],
  },
]

export const meta: LessonMeta = {
  langs,
  code: ["pbkdf2", "pwstore"],
  exercises: ["pbkdf2-block", "pbkdf2-derive", "crack-seconds", "needs-rehash", "same-bytes", "check-password", "breach-count"],
  levels,
  glossary,
  references,
}
