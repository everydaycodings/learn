import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["ts", "python"]

const glossary: Record<string, GlossaryEntry> = {
  library: { term: "library", definition: "Code written by someone else that you call from your own program. Better Auth is a library for TypeScript. FastAPI is a framework for Python web servers, and it has no login code of its own." },
  middleware: { term: "middleware", definition: "A function that every request passes through before it reaches your route. A session check and a cross-site check are both middleware." },
  session: { term: "session", definition: "What the server remembers after a login: a row in a table, found again by a random id that the browser sends back in a cookie." },
  cookie: { term: "cookie", definition: "A small value the server asks the browser to store and send back with every request to the same site. Flags on the cookie tell the browser how careful to be with it." },
  flags: { term: "cookie flags", definition: "HttpOnly hides the cookie from page scripts. Secure sends it only over https. SameSite=Lax withholds it from most requests started by other sites. A name starting __Host- makes the browser demand Secure, Path=/ and no Domain." },
  csrf: { term: "cross-site request forgery", definition: "Another site makes the visitor's browser send a request to yours, and the browser attaches the visitor's cookie. The defence is to check where each request came from." },
  origin: { term: "origin", definition: "The scheme, host and port of a page, such as https://example.com. Browsers add an Origin header to cross-site posts, and a Sec-Fetch-Site header that says whether the request came from the same site." },
  rateLimit: { term: "rate limit", definition: "A cap on how many tries one source gets in a window of time, so a guessing program is slowed to a crawl." },
  argon2id: { term: "Argon2id", definition: "A password hash made slow and memory-hungry on purpose, so that each guess costs an attacker real time and RAM. The settings are stored inside the hash string." },
  totp: { term: "TOTP", definition: "Time-based one-time password: a six-digit code made from a shared secret and the clock, new every 30 seconds, shown by an authenticator app." },
  oidc: { term: "OpenID Connect", definition: "A way to sign in with an identity provider. The provider sends back a signed ID token that says who the person is." },
  state: { term: "state", definition: "A random value made before sending the browser to the provider and checked when it comes back. It proves the return is the answer to a login this browser started." },
  nonce: { term: "nonce", definition: "A random value placed in the login request and copied by the provider into the ID token. If the token carries a different one, it belongs to another login." },
  replay: { term: "replay", definition: "Using something that was valid once, a code or a token, a second time. One-use values must be marked spent." },
  migration: { term: "migration", definition: "A script that creates or changes database tables. Better Auth can make the tables its options need." },
}

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Say what a login library does for you, what stays your job, and follow one request through the layers.",
    minutes: 11,
    learned: [
      "A library does the hard cryptographic parts: hashing, tokens, codes. You still choose the settings and the doors.",
      "A request passes four layers: cross-site check, rate limit, the library step, and the session check.",
      "Two stacks do the same job here: Better Auth in TypeScript, and hand-assembled parts in FastAPI.",
    ],
    review: [
      { id: "q1", question: "Which of these does a login library not do for you?", options: ["Hash the password with a slow function", "Decide which of your routes need a signed-in user", "Check a TOTP code against the shared secret"], answer: 1, why: "A library cannot see your routes. A route is only protected if you put the session check in front of it, and forgetting that is the most common mistake." },
      { id: "q2", question: "Why do the tests in this lesson run the real libraries instead of mocking them?", options: ["Mocks are slower", "A mock only proves your code agrees with your own idea of the library", "Libraries cannot be mocked"], answer: 1, why: "A mocked library cannot surprise you. Running Better Auth for real is how we found that it accepts the same TOTP code twice." },
      { id: "q3", question: "A sign-up request arrives for an address that already has an account. What should the reply be?", options: ["409, that address is taken", "The same reply a new address gets", "500"], answer: 1, why: "A different reply lets anyone test which addresses have accounts. Both stacks answer the same way and send the real owner nothing new." },
    ],
  },
  {
    id: "how",
    title: "How it works",
    promise: "Follow Alice's journey and say what is in the database and the cookie jar after each step.",
    minutes: 13,
    learned: [
      "Sign-up writes a user and a hashed password but sets no cookie. Only a sign-in creates a session.",
      "The two stacks store different things: Better Auth keeps the session token, our FastAPI code keeps only a hash of it.",
      "A password reset deletes every session. A sign-out deletes one row.",
    ],
    review: [
      { id: "q1", question: "After Alice signs up and before she opens the email link, how many sessions exist?", options: ["0", "1", "It depends on the library"], answer: 0, why: "Both stacks refuse to sign her in until the address is verified, so no session row and no cookie exist yet." },
      { id: "q2", question: "Alice signs out. The cookie is copied from before she did. What does the server say to the copy?", options: ["It still works until the seven days end", "401: the row it points to is gone", "It works once more"], answer: 1, why: "The cookie is only a key to a row. Sign-out deletes the row, so the copy opens nothing." },
      { id: "q3", question: "A copy of the session table leaks. Better Auth's cookie is the stored token plus a signature made with the server secret. Ours is a random id whose SHA-256 hash is stored. What can the attacker do with the table alone?", options: ["Build working cookies for neither stack", "Build working cookies for Better Auth only", "Build working cookies for FastAPI only"], answer: 0, why: "Better Auth cookies need the signature, which needs the secret that is not in the table. Ours need an id whose hash matches, and a hash of 256 random bits cannot be reversed. If the Better Auth secret leaks too, the stored tokens become usable cookies, which is why storing only a hash is the stronger habit." },
    ],
  },
  {
    id: "build",
    title: "Build it",
    promise: "Write the small decisions around the libraries, then read the whole set-up, routes and client.",
    minutes: 15,
    learned: [
      "Six small decisions decide most of the security: cookie flags, origin check, rate window, redirect target, token state, session refresh.",
      "A default is a starting point. Three of Better Auth's defaults change with NODE_ENV.",
      "Every protected route needs the guard, and nothing secret goes in a log.",
    ],
    review: [
      { id: "q1", question: "Better Auth's rate limiter is on by default when NODE_ENV is production. What follows for your tests and your staging server?", options: ["They are protected too", "They run without it unless you set enabled: true", "The limiter cannot be turned on there"], answer: 1, why: "A setting that only exists in production is never exercised by your tests. Write enabled: true yourself and test it." },
      { id: "q2", question: "You add a route GET /billing. Where must the session check go?", options: ["Nowhere: the library protects every route", "In front of the route, in your own code", "In the database"], answer: 1, why: "The library answers 'who is this?' when you ask. Nothing asks for you." },
      { id: "q3", question: "A redirect after login is taken from the query string. Which target must be refused?", options: ["/account", "//evil.example", "https://example.com/account"], answer: 1, why: "A browser reads //evil.example as a link to another site, so a check for 'starts with a slash' lets it through." },
    ],
  },
  {
    id: "expert",
    title: "Use it and break it",
    promise: "Turn settings off one at a time, see which attack gets in, and answer the questions an interviewer asks.",
    minutes: 12,
    learned: [
      "Each protection stops its own attack, and the lab shows which one opens when you remove it.",
      "A library's silence is not safety: Better Auth's docs say nothing about replayed TOTP codes, and a test shows it accepts them.",
      "Production needs more than this lesson: secrets, backups, alerts and recovery come next.",
    ],
    review: [
      { id: "q1", question: "You turn off the origin check. What can another site now do?", options: ["Read Alice's cookie", "Make her browser send a state-changing request that carries her cookie", "Guess her password faster"], answer: 1, why: "The cookie still cannot be read. But the browser attaches it to a request the other site started, and without the check the server obeys." },
      { id: "q2", question: "A watched TOTP code is replayed ten seconds later. What stops it?", options: ["HttpOnly", "Marking each code spent for that user", "The rate limit"], answer: 1, why: "The code is valid for about 90 seconds. Only remembering that it was used makes the second use fail." },
      { id: "q3", question: "Mallory signs up with Alice's address before Alice does, then Alice signs in with the identity provider. What must happen to Mallory's password?", options: ["Nothing, both work", "It must be removed or refused, because nobody proved the mailbox when it was set", "It is copied to the provider"], answer: 1, why: "Better Auth refuses to link the accounts. Our Python code links them and deletes the unproven password first. Both end with Mallory locked out." },
    ],
  },
]

const references: Reference[] = [
  { title: "OWASP Password Storage Cheat Sheet", href: "https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html", note: "Argon2id at least 19 MiB, 2 passes, 1 lane. scrypt at least 2^17, r=8, p=1." },
  { title: "OWASP Session Management Cheat Sheet", href: "https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html", note: "__Host- prefix, Secure, HttpOnly, SameSite, and storing a one-way verifier of the session id." },
  { title: "Better Auth: Rate limit", href: "https://better-auth.com/docs/concepts/rate-limit", note: "Defaults, storage, and which client IP header to trust." },
  { title: "Better Auth: Two-factor authentication", href: "https://better-auth.com/docs/plugins/2fa", note: "Enabling TOTP, the password requirement and backup codes. It does not mention replay." },
  { title: "Better Auth: Security", href: "https://better-auth.com/docs/reference/security", note: "Password hashing, cookies, origin checks and trusted origins." },
]

export const meta: LessonMeta = {
  langs,
  code: ["authconfig", "authroutes", "authclient"],
  exercises: ["has-flag", "origin-allowed", "rate-step", "safe-redirect", "token-state", "slide-expiry"],
  levels,
  glossary,
  references,
}
