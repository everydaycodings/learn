import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  hash: { term: "Hash", definition: "A function that turns any input into a fixed-size scramble, the same every time for the same input. SHA-256 gives 32 bytes. You cannot run it backwards, you can only guess inputs and compare." },
  salt: { term: "Salt", definition: "A random value, different for every user, hashed together with the password. It is public: it is stored in the open next to the hash. Its job is to make equal passwords hash differently and to stop one precomputed table serving everyone." },
  pepper: { term: "Pepper", definition: "A secret value shared by all records and kept outside the database, in a vault or hardware module. A password hash is combined with it by HMAC or encryption, so a stolen table alone cannot be checked." },
  dictionary: { term: "Dictionary attack", definition: "Guessing passwords from a list of likely ones, such as common passwords and their variations, hashing each guess and comparing it with the stolen hash." },
  lookup: { term: "Lookup table", definition: "A table made before any theft: every guess hashed, kept as hash then password. Cracking a stolen hash is then one lookup. It works only against hashes without a salt." },
  rainbow: { term: "Rainbow table", definition: "A lookup table made smaller by storing only the two ends of long chains of hash and reduce steps, and rebuilding the middle when needed. It trades time for memory." },
  reduction: { term: "Reduction function", definition: "In a rainbow table, a function that turns a hash into some password from the search space, so the chain can go on. It is not an inverse of the hash. A rainbow table uses a different one in each column." },
  passwordhash: { term: "Password hash", definition: "A hash built for passwords: deliberately slow, often memory-hungry, and taking the salt as an input. Argon2id, scrypt, bcrypt and PBKDF2 are the usual ones." },
  hmac: { term: "HMAC", definition: "Hash-based message authentication code: a hash mixed with a secret key so only people with the key can produce or check it." },
  nonce: { term: "Nonce", definition: "A number used once. It is public and stored with the ciphertext, and must never repeat under the same key." },
  iv: { term: "IV", definition: "Initialisation vector: the public starting value of some encryption modes, for example CBC. It is unique for each message and, for CBC, must be unpredictable." },
}

const references: Reference[] = [
  {
    title: "OWASP Password Storage Cheat Sheet",
    href: "https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html",
    note: "The current parameters for Argon2id, scrypt, bcrypt and PBKDF2, and the section on peppering.",
  },
  {
    title: "NIST SP 800-63B-4, Digital Identity Guidelines: Authentication and Authenticator Management",
    href: "https://pages.nist.gov/800-63-4/sp800-63b.html",
    note: "Section 3.1.1.2: salts of at least 32 bits, a suitable password hashing scheme, and an extra keyed hash or encryption with a separately stored key.",
  },
  {
    title: "RFC 8018: PKCS #5, Password-Based Cryptography Specification 2.1",
    href: "https://www.rfc-editor.org/rfc/rfc8018",
    note: "PBKDF2. Section 4.1 on salts (at least 64 bits, random) and 4.2 on the iteration count.",
  },
  {
    title: "RFC 5869: HMAC-based Extract-and-Expand Key Derivation Function (HKDF)",
    href: "https://www.rfc-editor.org/rfc/rfc5869",
    note: "Section 3.1 explains why HKDF takes an optional, non-secret salt.",
  },
]

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Explain why a stolen password table gives itself away, and how a salt fixes it.",
    minutes: 12,
    learned: [
      "A site stores a hash of your password, a fixed-size scramble it cannot run backwards, and not the password itself.",
      "Without a salt, equal passwords give equal hashes, and one table of hashed guesses cracks every user.",
      "A salt is a random value per user, stored in the open beside the hash. The attacker has to start again for each user.",
      "A salt does not slow down guessing for one user. That needs a deliberately slow password hash.",
    ],
    review: [
      {
        id: "why-hash",
        question: "Why does a site store a hash of your password instead of the password?",
        options: [
          "So the password can be read back when you forget it",
          "So that a stolen table does not contain the passwords themselves",
          "Because a hash is shorter than a password",
          "Because hashes can be decrypted with a key",
        ],
        answer: 1,
        why: "A hash cannot be run backwards. The site checks a login by hashing what you typed and comparing. A thief gets hashes, not passwords, and has to guess.",
      },
      {
        id: "equal-hashes",
        question: "Two rows in a stolen table have the same hash. What does that tell you?",
        options: ["The two users are the same person", "The table is corrupt", "The two users probably chose the same password", "The hash function is broken"],
        answer: 2,
        why: "A hash gives the same output for the same input. With no salt, equal hashes mean equal passwords, so cracking one cracks both.",
      },
      {
        id: "salt-secret",
        question: "Where is a salt stored, and why is that safe?",
        options: [
          "In a vault, because it is a secret key",
          "In the open next to the hash, because its job is to force separate work for each user, not to hide anything",
          "Nowhere, it is thrown away after hashing",
          "In the user's browser",
        ],
        answer: 1,
        why: "The attacker needs the salt to check a guess, and gets it from the table. That is fine: the salt still means a table built in advance is useless and each user must be attacked on their own.",
      },
      {
        id: "salt-not-slow",
        question: "Dave chose the password dragon, which is the fifth guess on a common list. Does a salt save him?",
        options: [
          "Yes, a salt makes every guess slower",
          "Yes, a salt hides the password",
          "No, a salt only stops sharing work between users, so a weak password still falls in a handful of hashes",
          "No, but only because his salt is too short",
        ],
        answer: 2,
        why: "A salt multiplies the work across users. It does not make a single guess more expensive, so a weak password is still found at once.",
      },
    ],
  },
  {
    id: "how",
    title: "How it works",
    promise: "Follow a real rainbow table through a lookup, and see where salt breaks it.",
    minutes: 14,
    learned: [
      "A lookup table answers in one step but needs memory for every possible password.",
      "A rainbow table stores only the two ends of long chains of hash, reduce, hash, reduce, and rebuilds the middle when it needs it.",
      "Each column of a chain has its own reduction function, so chains that meet in different columns stay apart.",
      "The trade is time for memory: here 1,600 bytes instead of 320,000, but a lookup costs thousands of hashes and finds about four in five PINs.",
      "A salted hash is in no chain, so a table built in advance is useless against it.",
    ],
    review: [
      {
        id: "rainbow-store",
        question: "What does a rainbow table store for each chain?",
        options: ["Every password in it", "Only its first and last password", "Only its hashes", "Only the salt"],
        answer: 1,
        why: "The start and the end. The passwords between them can be rebuilt by hashing and reducing again, which is where the saved memory is paid for in time.",
      },
      {
        id: "reduction",
        question: "What is a reduction function in a rainbow table?",
        options: [
          "The inverse of the hash, which turns a hash back into its password",
          "A function that compresses the table on disk",
          "A function that turns a hash into some password from the search space, so the chain can continue",
          "A way to shorten the salt",
        ],
        answer: 2,
        why: "A hash cannot be reversed, so the table just picks a new candidate password from the hash. It is not an inverse, only a way to keep walking.",
      },
      {
        id: "trade",
        question: "You make the chains twice as long and keep the same coverage. What changes?",
        options: [
          "Less memory is needed, and a lookup takes more hashes",
          "More memory is needed, and a lookup is faster",
          "Nothing, the two always cancel",
          "The table can crack salted hashes",
        ],
        answer: 0,
        why: "Longer chains mean fewer ends to store, but a lookup walks from every column, so it costs more hashes. It is a trade of time for memory.",
      },
      {
        id: "why-salt-breaks",
        question: "Why can a rainbow table not crack a salted hash?",
        options: [
          "The salt is encrypted",
          "The table was built from hashes without that salt, so no chain passes through the salted hash",
          "Salted hashes are longer",
          "Salted hashes cannot be reduced",
        ],
        answer: 1,
        why: "Every chain is made of unsalted hashes. A salted hash is a different value, so it sits in no chain. A table would have to be rebuilt for each salt, and then it serves one user.",
      },
    ],
  },
  {
    id: "build",
    title: "Build it",
    promise: "Write a salted hash, a record, a check, and the attack that the salt stops.",
    minutes: 15,
    learned: [
      "You hashed the salt bytes and the password bytes together, and wrote a record that carries its salt.",
      "You checked a password by reading the salt out of the record, never from a global value.",
      "You counted the hashes an attacker needs with and without a salt.",
      "You walked a rainbow chain with a reduction function.",
      "SHA-256 here is for learning. A real site uses a slow password hash.",
    ],
    review: [
      {
        id: "verify-salt",
        question: "When a user logs in, where does the salt for the check come from?",
        options: ["A constant in the source code", "The stored record for that user", "The password they typed", "A fresh random value"],
        answer: 1,
        why: "The salt is stored with the hash, so the check reads it from the record and hashes the typed password with it.",
      },
      {
        id: "join-order",
        question: "The record was made with the salt first, then the password. The check hashes the password first, then the salt. What happens?",
        options: ["It works, order does not matter", "Correct passwords are refused", "Wrong passwords are accepted", "The salt is exposed"],
        answer: 1,
        why: "Different bytes in a different order give a different hash. The check must rebuild the input exactly as it was made, so correct passwords no longer match.",
      },
      {
        id: "count",
        question: "A table has 1,000 users, each with its own salt, and the attacker has 10,024 guesses. How many hashes to try every guess on every user?",
        options: ["10,024", "1,000", "10,024,000", "1,024"],
        answer: 2,
        why: "Each salt needs its own pass over the guess list, so the cost is guesses times users: 10,024 times 1,000. Without a salt it would be 10,024.",
      },
      {
        id: "sha-wrong",
        question: "Why is SHA-256 the wrong choice for storing passwords, even with a salt?",
        options: [
          "It cannot take a salt",
          "It is too slow",
          "It is fast, so an attacker can try an enormous number of guesses per second against each user",
          "It is not a real hash",
        ],
        answer: 2,
        why: "It was built to be fast. A salt multiplies the work across users but not per guess, so a password hash that is slow on purpose is needed.",
      },
    ],
  },
  {
    id: "expert",
    title: "Use it and break it",
    promise: "Store passwords the way production does, and answer common interview questions on salts and peppers.",
    minutes: 14,
    learned: [
      "Use a real password hash (Argon2id, scrypt, bcrypt or PBKDF2) that generates and stores its own salt.",
      "A salt is public and unique per record. A pepper is secret, shared, and kept outside the database.",
      "An unsalted database can be fixed without a password reset by wrapping each old hash in a salted password hash.",
      "One global salt, the username, a short salt and a salt kept after a password change each give an attacker something back.",
    ],
    review: [
      {
        id: "pepper-where",
        question: "Where should a pepper be stored?",
        options: [
          "In the same table as the hash, like the salt",
          "In a secrets vault or hardware module, separate from the database",
          "In the user's browser",
          "Nowhere, it is derived from the username",
        ],
        answer: 1,
        why: "A pepper is useful only while it stays secret. If it sits beside the hash it adds nothing, and a leak of the database would leak it too.",
      },
      {
        id: "global-salt",
        question: "A site uses one salt for every user. What is the main problem?",
        options: [
          "Hashes are longer",
          "Users with equal passwords match again, and the attacker builds one table for that salt and uses it on every row",
          "The salt cannot be stored",
          "Logins become slower",
        ],
        answer: 1,
        why: "A single salt is the same as having no salt, except that the table is built for one value. Every row is cracked by the same table.",
      },
      {
        id: "migrate",
        question: "A database holds plain SHA-256 hashes of passwords. How do you move to a salted password hash without asking users to reset?",
        options: [
          "You cannot, resets are the only way",
          "Wrap each stored hash: hash the old hash with a salted password hash, and at login hash the typed password the old way first",
          "Salt the stored hashes with the username",
          "Encrypt the table with a pepper and keep SHA-256",
        ],
        answer: 1,
        why: "The old hash is a fixed value that stands in for the password. Treat it as the input of the new scheme, then replace it with a proper hash the next time the user logs in.",
      },
      {
        id: "salt-vs-nonce",
        question: "What do a salt, a nonce and a pepper have in common, and what separates the pepper?",
        options: [
          "All three are secret keys",
          "The salt and the nonce are public values that must be unique where they are used, and the pepper is a secret shared by every record",
          "All three must be stored in a vault",
          "All three change on every login",
        ],
        answer: 1,
        why: "Salts and nonces are public and exist so the same input does not give the same output. A pepper is a secret key, and it is the same for every record.",
      },
    ],
  },
]

export const meta: LessonMeta = {
  langs,
  code: ["salt", "saltstore"],
  exercises: ["salted-hash", "verify-record", "shared-hashes", "hashes-needed", "reduce-pin", "chain-end"],
  levels,
  glossary,
  references,
}
