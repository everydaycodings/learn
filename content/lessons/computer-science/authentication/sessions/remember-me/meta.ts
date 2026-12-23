import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  cookie: { term: "Cookie", definition: "A small named value the server asks the browser to keep. The browser then adds it to every later request to the same site." },
  session: { term: "Session", definition: "What the server remembers about one logged-in browser. It is kept short on purpose: here, 8 hours." },
  remember: { term: "Remember-me cookie", definition: "A second, long-lived cookie (30 days here). It can do one thing: start a new short session. It is not a login by itself." },
  selector: { term: "Selector", definition: "The first half of the remember cookie: 12 hex characters that only say which row of the table to look at. It is a label, not a secret." },
  validator: { term: "Validator", definition: "The second half of the remember cookie: 64 hex characters (256 bits) of random bytes. This is the secret. The server keeps only its hash." },
  hash: { term: "Hash (SHA-256)", definition: "A fixed-size fingerprint of some input. The same input always gives the same 64 hex characters, and nobody can work backwards from the fingerprint to the input." },
  hex: { term: "Hex", definition: "A way to write bytes with the characters 0 to 9 and a to f: two characters per byte." },
  bit: { term: "Bit", definition: "One yes or no. 256 bits can be arranged in 2 multiplied by itself 256 times ways, a number with 78 digits, about 1.2 × 10⁷⁷." },
  constanttime: { term: "Constant-time compare", definition: "A comparison that looks at every byte and takes the same time whether the values differ at the first byte or the last, so the clock tells an attacker nothing." },
  rotation: { term: "Rotation", definition: "Swapping the secret for a new one each time it is used. The old one stops working, except for a few seconds of grace." },
  theft: { term: "Theft detection", definition: "A known selector arrives with a validator that is not the current one. Only a copy of an old cookie can do that, so the device's row is deleted." },
  grace: { term: "Grace period", definition: "A short window (10 seconds here) in which the validator that was just replaced is still accepted once, so two tabs that sent the same cookie are not mistaken for a thief." },
  revoke: { term: "Revoke", definition: "Delete a row so that its cookie finds nothing. Whatever copies of the cookie exist stop working." },
  reauth: { term: "Re-authentication", definition: "Asking for the password (or another proof) again, in the middle of a session, before something sensitive such as paying or changing the email address." },
  aal: { term: "Authentication assurance level (AAL)", definition: "NIST's word for how strong a login was: AAL1 is the weakest of three, AAL3 the strongest. Higher levels allow shorter times before the user must prove themselves again." },
  csprng: { term: "Secure random generator", definition: "A source of random bytes that is safe for secrets, such as the operating system's. Ordinary random functions (Math.random, Python's random) are not." },
}

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Explain why a long login needs its own cookie, and what a thief with a copy can do.",
    minutes: 12,
    learned: [
      "A 30-day session is a stolen cookie that works for 30 days.",
      "The remember cookie is separate and can only start a new short session.",
      "Four designs that look fine and fail: the user id, the password hash, a plain token and a leaky compare.",
      "With no rotation, a copy of the cookie works until the 30 days end.",
    ],
    review: [
      {
        id: "q1",
        question: "Why not just make the normal session last 30 days?",
        options: [
          "Browsers refuse cookies that last that long.",
          "A copied session cookie would work for 30 days, with no password needed.",
          "The server cannot store a session for more than a day.",
        ],
        answer: 1,
        why: "A cookie is a key, and a long-lived one is a long-lived stolen key. Browsers and servers handle 30 days without trouble: the risk is the length, not a limit.",
      },
      {
        id: "q2",
        question: "What can the remember-me cookie do?",
        options: [
          "Only start a new short session.",
          "Everything the password can do, for 30 days.",
          "Nothing: it is only a label.",
        ],
        answer: 0,
        why: "It is a way to get a new short session without typing the password. A sensitive action still asks for the password again, as level 2 shows.",
      },
      {
        id: "q3",
        question: "In the calendar with swapping turned off, a thief who copied the cookie on day 9 gets in on days 10, 15, 20 and 25. Why does day 30 stop him?",
        options: [
          "The server notices the copy on day 30.",
          "The cookie was issued for 30 days, and day 30 is the end of them.",
          "Alice changes her password on day 30.",
        ],
        answer: 1,
        why: "Nothing in that design can tell the thief from Alice. Only the expiry, 2,592,000 seconds after the login, ends the copy. (Alice types her password on day 30 for the same reason.)",
      },
    ],
  },
  {
    id: "how",
    title: "How it works",
    promise: "Follow a remember cookie from issue to rotation to theft detection, and say what a remembered login may not do.",
    minutes: 12,
    learned: [
      "The cookie is selector:validator. The table holds only the hash of the validator.",
      "Every use swaps the validator. An old one coming back means a copy.",
      "Two tabs can send the same cookie, so the old validator is forgiven for a few seconds.",
      "A remembered login is a lower assurance: sensitive actions ask for the password.",
    ],
    review: [
      {
        id: "q1",
        question: "Why does the table store a hash of the validator and not the validator?",
        options: [
          "To save space.",
          "So that a copy of the table is not a set of working cookies.",
          "Because the browser needs the hash to find its row.",
        ],
        answer: 1,
        why: "The server only needs to check that an offered validator matches. A hash lets it do that without holding anything that works as a cookie. The hash is 64 characters, the same size as the validator, so space is no reason.",
      },
      {
        id: "q2",
        question: "A request arrives with a known selector and a validator that matches neither the current hash nor the one just replaced. What does the server do?",
        options: [
          "Treat it as a typing mistake and ignore it.",
          "Assume the cookie was copied, delete the device's row, and make the user log in.",
          "Give it a new cookie anyway.",
        ],
        answer: 1,
        why: "Only a holder of an earlier cookie, or someone who guessed (a chance of 1 in a number with 78 digits), can send that. Either way the row should not stay.",
      },
      {
        id: "q3",
        question: "Why is the old validator forgiven for 10 seconds?",
        options: [
          "Two tabs can send the same cookie before the first reply arrives.",
          "Cookies take 10 seconds to reach the server.",
          "A thief needs 10 seconds to copy a cookie.",
        ],
        answer: 0,
        why: "Both requests carry the old cookie. The first swaps it, the second then looks like a copy. Forgiving it for a short window, with no new cookie, avoids locking out an honest user.",
      },
      {
        id: "q4",
        question: "Alice is logged in through the remember cookie and asks to change her email address. What should the site do?",
        options: [
          "Allow it: she is logged in.",
          "Ask for her password again, because a remembered login is weaker evidence than a fresh one.",
          "Log her out for 30 days.",
        ],
        answer: 1,
        why: "Whoever holds the cookie is treated as Alice. Asking for a password within the last few minutes separates her from a thief with a copy.",
      },
    ],
  },
  {
    id: "build",
    title: "Build it",
    promise: "Write issue and redeem with rotation, and refuse expired, unknown and malformed cookies.",
    minutes: 13,
    learned: [
      "Parse strictly: 12 hex, a colon, 64 hex, or refuse.",
      "Hash the offered validator and compare in constant time.",
      "Check the validator before the expiry. At exactly the expiry second the cookie is expired.",
      "Rotation keeps the selector and the expiry and changes the validator and its hash.",
    ],
    review: [
      {
        id: "q1",
        question: "The row's expiry is 2,592,000 and the cookie is redeemed at exactly 2,592,000. What happens?",
        options: [
          "It works: the time has not passed.",
          "It is expired: the check is now >= expires.",
          "It is a theft, because the times are equal.",
        ],
        answer: 1,
        why: "A cookie issued for 30 days is dead at the 30-day mark. The listing prints this case as exactly 30 days later: expired.",
      },
      {
        id: "q2",
        question: "After rotation, does the cookie get another 30 days?",
        options: [
          "Yes: every use restarts the clock.",
          "No: the expiry was fixed at issue time, so a copy cannot be kept alive by using it.",
          "Only if the user ticks Remember me again.",
        ],
        answer: 1,
        why: "In this design the 30 days are an upper limit. Every rotation keeps the same expiry, so Alice types her password at least once every 30 days.",
      },
      {
        id: "q3",
        question: "What is wrong with comparing the offered validator to the stored hash with ==, without hashing it first?",
        options: [
          "Nothing, they are the same size.",
          "They are never equal, and a stored hash offered as the validator would be accepted by a naive fix.",
          "It is slower.",
        ],
        answer: 1,
        why: "The table holds a hash, so the validator must be hashed before the comparison. The exercise's second mistake shows what happens when the stored hash is accepted as the cookie: the table works as a key.",
      },
    ],
  },
  {
    id: "expert",
    title: "Use it, and break it",
    promise: "Run a devices page, revoke on password change, and explain what frameworks do and what a thief gets with and without rotation.",
    minutes: 13,
    learned: [
      "A devices page lists name, label and times, and revokes one device, all others, or all.",
      "A password change must revoke every remembered device.",
      "Without rotation a copy lasts until the expiry. With rotation the second to come back triggers revocation.",
      "A leaked table of hashes is useless as cookies. Deleting rows does nothing to a backup that still holds them.",
    ],
    review: [
      {
        id: "q1",
        question: "Mallory sends a request to revoke the selector of Alice's phone. What stops it?",
        options: [
          "The selector is secret.",
          "Revoke only deletes a row whose user matches the person asking.",
          "Nothing needs to: revoking is harmless.",
        ],
        answer: 1,
        why: "A selector is a label, and it can leak (a screenshot, a log). The ownership check is what makes a guess useless. The lab's Mallory button shows it refused.",
      },
      {
        id: "q2",
        question: "A thief copied the cookie, and the server rotates on every use. Alice uses it first, then the thief. What happens?",
        options: [
          "Both get in.",
          "The thief is refused and the row is deleted, so Alice types her password at her next visit.",
          "The thief gets in and Alice is refused.",
        ],
        answer: 1,
        why: "The thief's copy is one step behind. His request deletes the row, and Alice's next cookie finds nothing. The thief is out, and Alice types her password once.",
      },
      {
        id: "q3",
        question: "Alice deletes a device row. A backup of the table from last week still holds it. What does that mean?",
        options: [
          "The device can log in again.",
          "Nothing, as long as the live table never loads that backup. Restoring it would bring revoked rows back.",
          "The backup is deleted too.",
        ],
        answer: 1,
        why: "Revoking changes the live table only. After a restore, every revoked row that was in the backup is alive again, so a restore must be followed by a sweep that re-applies revocations (or simply deletes all remember rows).",
      },
    ],
  },
]

const references: Reference[] = [
  { title: "Paragon Initiative Enterprises: Secure Authentication in PHP with Long-Term Persistence", href: "https://paragonie.com/blog/2015/04/secure-authentication-php-with-long-term-persistence", note: "The selector and validator design: the selector is looked up, only the SHA-256 hash of the validator is stored, the compare is constant time, and there is an expiry." },
  { title: "NIST SP 800-63B-4, Authentication Assurance Levels", href: "https://pages.nist.gov/800-63-4/sp800-63b/aal/", note: "Reauthentication timeouts: at most 30 days (SHOULD) at AAL1, 24 hours at AAL2, 12 hours (SHALL) at AAL3." },
  { title: "NIST SP 800-63B-4, Session Management", href: "https://pages.nist.gov/800-63-4/sp800-63b/session/", note: "\"Remember my browser\" features SHALL NOT be used instead of authentication, with one AAL2 exception." },
  { title: "OWASP Session Management Cheat Sheet", href: "https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html", note: "Absolute and idle timeouts, renewal, and reauthentication after high-risk events such as a password or email change." },
  { title: "Spring Security: PersistentTokenBasedRememberMeServices", href: "https://docs.spring.io/spring-security/site/docs/current/api/org/springframework/security/web/authentication/rememberme/PersistentTokenBasedRememberMeServices.html", note: "A series and a token per login, a new token with the same series on each use, and CookieTheftException when the series is known but the token differs." },
]

export const meta: LessonMeta = {
  langs,
  code: ["remember", "devices"],
  exercises: ["split-cookie", "parse-cookie", "matches", "decide", "redeem"],
  levels,
  glossary,
  references,
}
