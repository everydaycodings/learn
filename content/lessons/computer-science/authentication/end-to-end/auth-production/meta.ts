import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["ts", "python"]

const glossary: Record<string, GlossaryEntry> = {
  production: { term: "production", definition: "The running copy of your service that real people use, as opposed to the copy on your laptop. Mistakes in production reach users and can be seen by attackers." },
  proxy: { term: "reverse proxy", definition: "A server in front of your app that takes the visitors' connections, ends the encryption (TLS), and passes each request on. Your app then sees the proxy as the sender, not the visitor." },
  xff: { term: "X-Forwarded-For", definition: "A request header in which each proxy adds the address it saw. It is a list, and any client can write its own values into it before the first proxy sees it." },
  env: { term: "environment variable", definition: "A named setting handed to a program by the system that starts it, such as NODE_ENV=production. It keeps settings and secrets out of the code." },
  hsts: { term: "HSTS", definition: "HTTP Strict Transport Security. A response header that tells the browser to use only https for this site for a stated time, even if someone types or follows an http address." },
  stuffing: { term: "credential stuffing", definition: "Trying email and password pairs from other sites' leaks against yours. The attacker tries each pair once or twice, on many accounts, so no single account shows many failures." },
  throttle: { term: "throttle", definition: "Make each new try wait longer than the last, instead of refusing it for good. The owner is delayed at worst and is never locked out." },
  pseudonym: { term: "pseudonym", definition: "A stand-in for a person that cannot be turned back into the person without a key. Here, a keyed hash of the email: the same email always gives the same 16 characters." },
  rotation: { term: "rotation", definition: "Replacing a secret with a new one on a schedule or after a leak, in an order that keeps everything that depended on the old one working until it has been moved." },
  migration: { term: "migration", definition: "A script that creates or changes database tables. In production it runs once, as a step of the deploy." },
  asvs: { term: "ASVS", definition: "OWASP Application Security Verification Standard, version 5.0.0 (May 2025). A numbered list of security requirements, each marked level 1, 2 or 3, that reviewers use to test an application." },
  spf: { term: "SPF", definition: "A DNS record listing which servers may send mail for your domain. Receivers check it." },
  dkim: { term: "DKIM", definition: "Your mail server signs each message, and the public key is published in DNS. Receivers check that the message was signed by the domain it claims." },
  dmarc: { term: "DMARC", definition: "A DNS record that tells receivers what to do with mail that fails SPF and DKIM checks (nothing, spam folder, reject) and where to send reports about it." },
  runbook: { term: "runbook", definition: "A written list of steps for a known bad day, such as a leaked secret, so nobody has to invent them under stress." },
}

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Say what changes when real strangers arrive, and why the address of a visitor is the first thing to get right.",
    minutes: 12,
    learned: [
      "Production differs from your laptop in four ways: strangers, a proxy in front, things you cannot take back, and defaults that follow the mode",
      "Behind a proxy, the visitor's address is a header that the visitor can write, unless you read it from the right and only from your own proxy",
      "The launch checklist has seven groups, each line with a source and a proof",
    ],
    review: [
      { id: "i1", question: "A proxy of yours adds the address it saw to the right end of X-Forwarded-For. Which part can the app trust?", options: ["The left end, because it came first", "The right end, when the connection came from our own proxy", "Either end"], answer: 1, why: "Each proxy adds its entry at the right. The left end is whatever the client wrote before the first proxy, so the right end is the only part one of our machines wrote." },
      { id: "i2", question: "Why does the throttle count wrong guesses per address and account together?", options: ["So that a stranger's wrong guesses slow only that stranger, and the real owner is never locked out", "So that accounts are closed after five mistakes", "So that passwords can be shorter"], answer: 0, why: "A count on the account alone lets anyone lock anyone out. Counting per address and account makes the attacker wait and leaves Alice, on her own address, unaffected." },
      { id: "i3", question: "NODE_ENV is set to staging. How does Better Auth 1.7.31 treat that?", options: ["As production", "As not production: it gets the development defaults, so its rate limiter stays off unless you switch it on", "It refuses to start"], answer: 1, why: "The library compares NODE_ENV with the exact word production. A child process with staging showed the limiter off." },
    ],
  },
  {
    id: "how",
    title: "How it works",
    promise: "Follow one sign-in from the internet to the log, and name what each layer must do.",
    minutes: 13,
    learned: [
      "Read the client address from the right of the header, only from our proxy",
      "Delay guesses in steps up to 15 minutes, and never lock the owner out",
      "Log fixed fields, never the link, and raise alerts on the same lines",
      "A backup brings back what you revoked, so a restore ends every session and pending token",
    ],
    review: [
      { id: "h1", question: "Alice asks for a password reset. Which log line is acceptable?", options: ["[mail to alice@example.com] reset: https://example.com/api/auth/reset-password/DbKJ...", "event=reset_requested who=571191b322b4bc77 ok=true", "the request body, with the password field replaced by stars"], answer: 1, why: "The first line is a key to Alice's account for fifteen minutes. The third still logs everything else in the body. The second has only fixed fields." },
      { id: "h2", question: "Alice's reset link was spent at 09:00. The 02:00 backup is restored at 14:00. What should the restore procedure do?", options: ["Nothing: a spent token stays spent", "End every session and every pending token", "Hash the passwords again"], answer: 1, why: "The backup has the link unspent and Alice's old sessions alive. Deleting them after a restore costs one sign-in per user and closes both doors." },
      { id: "h3", question: "You add a new secret in front of the old one in Better Auth 1.7.31. What happens to Alice's existing session cookie?", options: ["It keeps working", "It stops working: the cookie signature uses only the newest secret", "Her two-factor secret becomes unreadable"], answer: 1, why: "The test did exactly this: the old cookie got 401, while the old secret still opened the two-factor secret." },
      { id: "h4", question: "Ten different accounts fail from one address in ten minutes. Separately, Alice fails three times on her own account. Which raises the stuffing alert?", options: ["The ten accounts", "Alice's three failures", "Both"], answer: 0, why: "Stuffing tries many accounts from one source. Three typos on one account is one person, not an attack." },
    ],
  },
  {
    id: "build",
    title: "Build it",
    promise: "Write the small decisions yourself and read the three production files for both stacks.",
    minutes: 14,
    learned: [
      "The wait after the Nth failure is 2 to the power N minus 5 seconds, from the fifth, at most 900",
      "A start-up check names every unsafe setting and never prints a value",
      "Run migrations as a deploy step and only check for pending ones at start-up",
    ],
    review: [
      { id: "b1", question: "How long does the 8th wrong guess in a row make the next try wait?", options: ["3 seconds", "8 seconds", "256 seconds"], answer: 1, why: "From the fifth failure the wait is 2 to the power (failures minus 5). For 8 that is 2 to the power 3, which is 8." },
      { id: "b2", question: "Which setting does the start-up check accept?", options: ["BASE_URL=http://example.com", "TRUSTED_ORIGINS=*", "MAIL_SENDER=smtp"], answer: 2, why: "A plain http address and a wildcard origin are both refused. A real sender is what production needs." },
      { id: "b3", question: "Why does start-up only check for pending migrations instead of running them?", options: ["Migrations are slow", "Two servers starting together would both try to change the tables", "Better Auth cannot run migrations"], answer: 1, why: "Run the migration once, as a deploy step, and let every server check that nothing is pending." },
    ],
  },
  {
    id: "expert",
    title: "In production",
    promise: "Wire the pieces together, break production one way at a time, and run an incident.",
    minutes: 14,
    learned: [
      "Each production mistake in the lab has a real attack and a test that shows it",
      "What leaked decides what you rotate",
      "The launch checklist, with a proof for every line",
    ],
    review: [
      { id: "e1", question: "Someone reads a copy of your Better Auth database but does not have the secret. Can they use the session tokens in the session table as cookies?", options: ["Yes, the token is the cookie", "No: the cookie also needs a signature made with the secret", "Only for fifteen minutes"], answer: 1, why: "The test sends the raw token as a cookie and gets 401. The same token with a signature written using the secret gets 200, which is why a leaked database plus a leaked secret is far worse." },
      { id: "e2", question: "Trusted origins are set to *. An attacker's page posts a sign-in form for the attacker's own account. What does the victim's browser end up with?", options: ["Nothing: the cookie is not sent cross-site", "A session cookie for the attacker's account", "The victim's password"], answer: 1, why: "This is login CSRF: no cookie is needed to sign in, so the origin check is the only defence, and a wildcard removes it. The test shows 403 with an exact origin and 200 with a session cookie with the star." },
      { id: "e3", question: "You remove the old secret from the list before re-encrypting the two-factor secrets. What do users with two-factor see?", options: ["Nothing, the new secret decrypts everything", "Verification fails with a server error, because the stored secrets name a version that is gone", "They are asked to enrol again automatically"], answer: 1, why: "The library cannot find the key for version 1 and the code check returns 500. Re-encrypt first, then remove." },
      { id: "e4", question: "Which of these is a reason to avoid logging a request's whole URL?", options: ["URLs are long", "A reset or verification token may be in the path or the query", "URLs change between servers"], answer: 1, why: "Better Auth puts the reset token in the path and the verification token in the query. Both would be in the log." },
    ],
  },
]

const references: Reference[] = [
  { title: "OWASP Application Security Verification Standard 5.0.0", href: "https://github.com/OWASP/ASVS/tree/master/5.0/en", note: "Chapters 3 (web frontend), 6 (authentication), 7 (session management), 12, 13 (configuration), 15 and 16 (logging). Each requirement marked level 1, 2 or 3." },
  { title: "OWASP Logging Cheat Sheet", href: "https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html", note: "The list of events to log, and the data to exclude." },
  { title: "OWASP Authentication Cheat Sheet", href: "https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html", note: "Protection against automated attacks: throttling, lockout and CAPTCHA." },
  { title: "OWASP Session Management Cheat Sheet", href: "https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html", note: "Server-side session token storage and one-way verifiers." },
  { title: "OWASP Forgot Password Cheat Sheet", href: "https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html", note: "Single-use, expiring reset tokens." },
]

export const meta: LessonMeta = {
  langs,
  code: ["prodlimits", "prodaudit", "prodconfig"],
  exercises: ["throttle-delay", "client-ip", "redact-line", "check-config", "stuffing-ips", "travel-alert"],
  levels,
  glossary,
  references,
}
