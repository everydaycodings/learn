import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  http: { term: "HTTP", definition: "The language browsers and servers speak. A request asks for something, a response answers. Each request is complete in itself: HTTP keeps nothing between two of them." },
  cookie: { term: "Cookie", definition: "A small named value the server asks the browser to keep. The browser then adds it to every later request to the same site." },
  session: { term: "Session", definition: "What the server remembers about one logged-in browser: who it is, when it started, when it was last used. The browser holds only an id that points to it." },
  sessionid: { term: "Session id", definition: "The long random value in the cookie. It is a key to the account: whoever sends it is treated as the user." },
  bit: { term: "Bit", definition: "One yes or no. 128 bits can be arranged in 2 multiplied by itself 128 times ways, a number with 39 digits, about 3.4 × 10³⁸." },
  httponly: { term: "HttpOnly", definition: "A cookie flag that hides the cookie from scripts running in the page. The browser still sends it with requests." },
  secure: { term: "Secure", definition: "A cookie flag that makes the browser send the cookie only over an encrypted https connection (localhost is the exception)." },
  samesite: { term: "SameSite", definition: "A cookie flag that says when the browser may send the cookie on a request that starts from another site: Strict never, Lax only for a click on a link that loads a page, None always (and it needs Secure)." },
  site: { term: "Site", definition: "The registrable domain, such as example.com, ignoring subdomains and ports. blog.example.com and www.example.com are the same site. example.com and evil.com are different sites." },
  prefix: { term: "__Host- prefix", definition: "A cookie name that starts with __Host-. Browsers only accept it if the cookie is Secure, has Path=/ and has no Domain, so a sibling site cannot set or replace it." },
  maxage: { term: "Max-Age", definition: "A cookie attribute: how many seconds the browser keeps the cookie. 0 deletes it. Without Max-Age or Expires the cookie is a session cookie, kept until the browser closes (browsers may restore it)." },
  xss: { term: "Cross-site scripting (XSS)", definition: "A bug that lets an attacker's script run inside your page, for example through a comment that is shown without being escaped. The script acts with the page's powers." },
  csrf: { term: "Cross-site request forgery (CSRF)", definition: "A page on another site makes the victim's browser send a request to your site. The browser adds the cookie by itself, so the request looks real." },
  fixation: { term: "Session fixation", definition: "The attacker gets a session id first, makes the victim's browser use it, waits for the victim to log in, and then uses the same id." },
  rotation: { term: "Rotating the id", definition: "Giving the same session a new id and killing the old one. Done at login and whenever the user's rights change." },
  idle: { term: "Idle timeout", definition: "The session ends after this long without a request. Every request restarts the clock." },
  absolute: { term: "Absolute timeout", definition: "The session ends this long after login, however busy the user is. Nothing restarts it." },
  hmac: { term: "HMAC", definition: "A tag computed from a message and a secret key. Anyone with the key can recompute it. Anyone without it cannot make a tag that fits a changed message." },
  csprng: { term: "Secure random generator", definition: "A source of random bytes that is safe for secrets, such as the operating system's. Ordinary random functions (Math.random, Python's random) are not." },
}

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Explain why a website needs a cookie to remember Alice, what is in it, and which flags protect it from which attack.",
    minutes: 12,
    learned: [
      "HTTP forgets every request, so a logged-in browser must show something each time.",
      "The something is a long random session id in a cookie. The server keeps the facts in a table.",
      "128 random bits cannot be guessed. The risk is in theft, tricking the browser, and planting.",
      "HttpOnly, Secure, SameSite and the __Host- prefix each block some attacks and none blocks all.",
    ],
    review: [
      { id: "stateless", question: "Alice logs in, then asks for her inbox a second later. Why does the server need a cookie to know it is her?", options: ["Browsers forget passwords", "HTTP keeps nothing between requests, so every request must carry proof of who sent it", "The password is too long to send twice", "The server only has room for one request at a time"], answer: 1, why: "Each request stands alone. Without something sent each time, the second request looks like it came from a stranger." },
      { id: "id-size", question: "Why is the session id 128 random bits and not Alice's name or a counter?", options: ["Names are not allowed in cookies", "Anyone who can guess another id is that user, so it must be unguessable", "Short ids make the table slow", "Browsers refuse short cookies"], answer: 1, why: "The id is the whole proof. A name or a counter can be guessed. With 128 random bits, one blind guess hits one of a billion live sessions with chance about 2.9 × 10⁻³⁰." },
      { id: "httponly", question: "An attacker's script runs inside an example.com page. Which flag stops it reading the cookie?", options: ["Secure", "SameSite=Strict", "HttpOnly", "The __Host- prefix"], answer: 2, why: "HttpOnly hides the cookie from scripts. Secure is about the network, SameSite about other sites, and the prefix about who may set it." },
      { id: "xss-acts", question: "With HttpOnly set, can that same script still do things as Alice?", options: ["No, it has no cookie", "Yes: it sends requests to example.com and the browser attaches the cookie", "Only on POST requests", "Only if Secure is off"], answer: 1, why: "HttpOnly stops theft, not use. The script never needs to read the cookie, because the browser adds it. The real fix is to remove the XSS hole." },
    ],
  },
  {
    id: "how",
    title: "How it works",
    promise: "Follow a cookie through login, use and expiry, read every attribute, and see how server sessions, signed cookies and the four attacks differ.",
    minutes: 14,
    learned: [
      "Set-Cookie sends the cookie down, the Cookie header sends it back. Attributes decide where, how long and from which sites.",
      "A server session has a random id, two timeouts, a new id at login, and a logout that deletes the row.",
      "A signed cookie needs no table but cannot be revoked before it expires.",
      "Fixation is stopped by a new id at login, theft by HttpOnly and Secure, and CSRF by SameSite plus a token.",
    ],
    review: [
      { id: "logout", question: "A site's logout button only deletes the cookie in the browser. What is wrong?", options: ["Nothing", "A copy of the id still works, because the row on the server is still there", "The browser keeps a second cookie", "The server forgets to send Set-Cookie"], answer: 1, why: "A cookie someone copied (from the network, a log, a backup) still names a live row. Logout must delete the row." },
      { id: "signed-revoke", question: "A signed cookie says alice, expires in 8 hours, and has a valid tag. Alice's phone is stolen. What can the server do before the 8 hours pass?", options: ["Delete the row", "Nothing on its own, since there is no row; it needs a list of banned cookies, which is a table again", "Change the tag", "Ask the browser to delete it"], answer: 1, why: "The cookie is accepted anywhere the key is. A revocation list brings back the table the design wanted to avoid. Rotating the key signs out everybody." },
      { id: "lax-post", question: "SameSite=Lax is set. A form on evil.com posts to example.com/transfer. Is the cookie sent?", options: ["Yes", "No: Lax only allows a cross-site request that is a click on a link that loads a page", "Only over http", "Only for the first request"], answer: 1, why: "A cross-site POST is not a top-level link click, so Lax keeps the cookie off it. A GET link click is let through, which is why nothing may change on a GET." },
      { id: "fixation-fix", question: "What single step defeats session fixation?", options: ["A longer id", "A new id at login, with the old one destroyed", "HttpOnly", "A shorter idle timeout"], answer: 1, why: "Fixation depends on the id staying the same across login. A new id at login makes the planted one worthless. Length and flags do not help, because the attacker did not guess the id: they chose it." },
    ],
  },
  {
    id: "build",
    title: "Build it",
    promise: "Write the session store and the Set-Cookie header from scratch, with fixed clocks, and check them against edge cases.",
    minutes: 13,
    learned: [
      "Expired means now minus last seen is at least the idle limit, or now minus created is at least the absolute limit.",
      "A lookup refuses any id that is not exactly the right shape before it reaches the table.",
      "Rotate copies created. Login destroys whatever id arrived. Logout deletes the row.",
      "A signed cookie is user, expiry and an HMAC tag, checked in constant time.",
    ],
    review: [
      { id: "edge", question: "The idle limit is 1800 s and the session was last used at t = 600. A request arrives at t = 2400. What is the answer?", options: ["Allowed: the session is under 1800 s old", "Expired: 1800 s have passed since the last use, and the limit counts as over", "Allowed once, then expired", "Expired, but only if the absolute limit is also reached"], answer: 1, why: "2400 minus 600 is 1800, and the test is greater than or equal. The idle clock alone is enough." },
      { id: "rotate-created", question: "Rotate sets created to now. What breaks?", options: ["Nothing", "A session that rotates every 20 minutes never reaches the absolute limit", "The idle clock stops", "The old id starts working again"], answer: 1, why: "The absolute clock is meant to run from login. If rotation restarts it, the limit is never reached. The probe lab in level 4 shows it: after 8 hours of rotating, a store that copies created refuses the id and one that resets it accepts." },
      { id: "maxage0", question: "How does a server remove a cookie from the browser?", options: ["Send nothing", "Send Set-Cookie with the same name, path and domain and Max-Age=0", "Send a Cookie header", "Set Secure"], answer: 1, why: "A cookie is identified by name, domain and path. A new one with Max-Age=0 replaces the old one and expires at once." },
      { id: "host-domain", question: "A server builds __Host-sid with Domain=example.com. What happens?", options: ["The browser accepts it for all subdomains", "The browser refuses it, because __Host- cookies must have no Domain", "It is accepted without Secure", "It is accepted but not sent"], answer: 1, why: "The prefix demands Secure, Path=/ and no Domain. A cookie that breaks any of the three is rejected by browsers that know the prefix, and the lesson's builder refuses to make it." },
    ],
  },
  {
    id: "expert",
    title: "Use it and break it",
    promise: "Configure the session middleware of your own stack, attack a store with fixation and odd ids, and answer the common interview questions.",
    minutes: 14,
    learned: [
      "Framework defaults differ: some set HttpOnly, few set Secure, and Chrome alone treats a missing SameSite as Lax.",
      "A new id at login and a server-side delete at logout are the two habits that matter most.",
      "Probe every store with empty, short, unknown, expired and inherited-name ids before trusting it.",
      "Deleting a row does nothing to a backup that still holds it.",
    ],
    review: [
      { id: "memorystore", question: "express-session's default store is MemoryStore. When is it right?", options: ["Production with one server", "Debugging and development only: it leaks memory and does not scale beyond one process", "When using HTTPS", "Never; it does not work"], answer: 1, why: "The express-session README says it is purposely not designed for production. Use a shared store such as a database or a cache." },
      { id: "sibling", question: "blog.example.com is under an attacker's control. Does SameSite=Strict on example.com's cookie stop its requests to example.com?", options: ["Yes, it is a different origin", "No: they are the same site, so the cookie is sent", "Only for POST", "Only if Secure is off"], answer: 1, why: "SameSite compares sites, which ignore subdomains. A sibling subdomain is same-site, so SameSite does not stop it. A CSRF token and the __Host- prefix still do." },
      { id: "backup", question: "Logout deletes the row. Last night's backup still holds it. When does that matter?", options: ["Never", "If the backup is restored, or read by someone who can use stored ids; the ids should be stored as hashes and expired rows removed after a restore", "Only for signed cookies", "Only on Windows"], answer: 1, why: "Delete and rotate act on the live store only. A restore brings back every row the backup had, including logged-out sessions, so a restore must be followed by a purge of expired sessions. Storing a hash of the id means a leaked backup holds no usable cookie." },
      { id: "prefix-empty", question: "A store finds a row by startsWith(id). Which id logs a stranger in?", options: ["A very long id", "The empty string, because every id starts with it", "An id with capital letters", "None"], answer: 1, why: "Every string starts with the empty string, so the lookup returns the first row. The probe lab shows alice behind it." },
    ],
  },
]

const references: Reference[] = [
  { title: "Cookies: HTTP State Management Mechanism (draft-ietf-httpbis-rfc6265bis)", href: "https://datatracker.ietf.org/doc/draft-ietf-httpbis-rfc6265bis/", note: "Revision 22 of 1 December 2025, in the RFC Editor queue to replace RFC 6265: SameSite, the prefixes, the 400 day cap, size limits." },
  { title: "OWASP Session Management Cheat Sheet", href: "https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html", note: "Id length, timeouts, rotation, cookie attributes, logout, fixation, hashed storage." },
  { title: "OWASP Cross-Site Request Forgery Prevention Cheat Sheet", href: "https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html", note: "Synchronizer token, signed double submit, Fetch Metadata, and why SameSite is defence in depth." },
  { title: "MDN: Set-Cookie header", href: "https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie", note: "Every attribute, the prefix rules and the SameSite behaviour." },
  { title: "RFC 4231: HMAC-SHA test vectors", href: "https://www.rfc-editor.org/rfc/rfc4231.html", note: "Test case 1 is used to check the HMAC code behind the signed cookie." },
]

export const meta: LessonMeta = {
  langs,
  code: ["session", "signed"],
  exercises: ["is-expired", "well-formed", "lookup", "host-prefix", "set-cookie", "run-ops"],
  levels,
  glossary,
  references,
}
