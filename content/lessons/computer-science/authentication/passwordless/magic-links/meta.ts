import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  magiclink: { term: "Magic link", definition: "A web address, sent by email, that signs you in when you open it. It carries a random token that works once and soon expires." },
  token: { term: "Token", definition: "A long random text. Whoever holds it can use it, so the server treats it as a secret." },
  hash: { term: "Hash", definition: "A fixed-size fingerprint of some text. The same text always gives the same fingerprint, and nobody knows a way to go from the fingerprint back to the text." },
  sha256: { term: "SHA-256", definition: "A widely used hash that makes a 64-hex-character fingerprint. It is fast: one computer can do billions a second, which is fine for a long random token and useless as protection for a short guessable secret." },
  csprng: { term: "Secure random generator", definition: "A source of random bytes that is safe for secrets, such as the operating system's. Ordinary random functions (Math.random, Python's random) are not." },
  bit: { term: "Bit", definition: "One yes or no. 256 bits can be arranged in 2 multiplied by itself 256 times ways, a number with 78 digits, about 1.2 × 10⁷⁷." },
  hex: { term: "Hex", definition: "Writing bytes as pairs of the characters 0 to 9 and a to f. One byte is two characters." },
  singleuse: { term: "Single use", definition: "A token that works once. The server marks it used in the same step that signs you in, so a second try is refused." },
  expiry: { term: "Expiry", definition: "The moment a token stops working. Here a link or code lives 10 minutes, and is dead from the very second its time is up." },
  get: { term: "GET", definition: "The kind of web request a browser makes when you open a link. It is meant only to fetch a page, so nothing should change because of it." },
  post: { term: "POST", definition: "The kind of web request a browser makes when you press a form button. It is meant for actions that change something, such as signing in." },
  scanner: { term: "Mail scanner", definition: "Software that opens the links in an email before a person does, to check them for danger or to make a preview. It sends GET requests." },
  cookie: { term: "Cookie", definition: "A small value the server asks the browser to keep and send back with every request. Here it is an id that says which browser asked for the link." },
  binding: { term: "Binding to a device", definition: "Tying a link to the browser that asked for it, so the link works only there. It stops a link opened somewhere else from signing that place in." },
  openredirect: { term: "Open redirect", definition: "A page that sends the visitor wherever a request parameter says. An attacker uses it to send people to a lookalike site from your real address." },
  enumeration: { term: "Account enumeration", definition: "Finding out which addresses have accounts by watching how a form answers. The cure is to answer every address the same way." },
  hmac: { term: "HMAC", definition: "A hash that mixes in a secret key, so only a holder of the key can make the output for a given input." },
  ratelimit: { term: "Rate limit", definition: "A cap on how often something may happen, such as three mails an hour for one address." },
  oob: { term: "Out-of-band authenticator", definition: "A secret sent to a device the person holds through a separate channel, such as a text message, and typed or confirmed back. NIST SP 800-63B-4 says email must not be used as one." },
}

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Explain how signing in with a link works, what the server keeps, and what the link really proves.",
    minutes: 11,
    learned: [
      "A magic link proves one thing: the person can read a mailbox right now. It replaces the password with the mailbox.",
      "The link carries a random token. The server mails it once and keeps only a hash of it.",
      "A link must work once and for a short time, so an old mail in an old mailbox opens nothing.",
      "The mailbox now guards the account, so the account is only as safe as the mailbox login.",
    ],
    review: [
      { id: "kept", question: "The server's table of links is copied by a thief. What does the thief hold?", options: ["Working links for every account", "Alice's password", "Hashes that cannot be turned back into tokens"], answer: 2, why: "The table holds a hash of each token, never the token. Nobody knows a way back from the hash to a 256-bit random token, so nothing in the table can be pasted into a link." },
      { id: "once", question: "Why must a link work only once?", options: ["So a mail that is read later, copied or left in an inbox opens nothing", "To save space in the table", "Because tokens wear out"], answer: 0, why: "The mail stays in the mailbox, in backups and on other devices. If the link kept working, any of those copies would still sign in." },
      { id: "proof", question: "What does opening a magic link prove?", options: ["Alice knows a secret", "Alice's laptop is the one she always uses", "Whoever opened the link can read Alice's mailbox"], answer: 2, why: "The link only travels to the mailbox. Opening it shows access to the mailbox, not who is sitting there, so the mailbox needs its own strong sign-in." },
    ],
  },
  {
    id: "how",
    title: "How it works",
    promise: "Follow a link through every check, say why a mail scanner breaks a careless design, and size the risk of short codes.",
    minutes: 13,
    learned: [
      "The server hashes what arrives and looks the hash up. It then checks used, expired and the browser, in that order.",
      "Mail scanners open links with GET. A GET must only show a page with a button, and only the button's POST signs in.",
      "A cookie set when the link was requested ties the link to that browser. It stops a link opened elsewhere, at the cost of cross-device sign-in.",
      "A six-digit code has a million values, so it needs a tries limit per code, and a send limit per account.",
      "The page must answer the same way for an address with and without an account.",
    ],
    review: [
      { id: "scanner", question: "A mail scanner opens every link with GET. Alice's link says 'already used' when she clicks. What is the cause?", options: ["The token was too short", "The GET signed in and used the link up", "Alice's cookie expired"], answer: 1, why: "A GET that signs in lets whoever fetches the link first use it. Showing a page with a button, and signing in only on the POST, leaves the link unused for Alice." },
      { id: "device", question: "Mallory asks for a link to her own account and sends it to Alice. If Alice opens it and the link is not tied to a browser, what happens?", options: ["Alice's browser is signed in as Mallory's account", "Nothing: it is Mallory's link", "Alice's account is deleted"], answer: 0, why: "The server signs in whoever presents a valid token. Alice then saves things into Mallory's account. A cookie set when Mallory asked is missing from Alice's browser, so a tied link is refused." },
      { id: "odds", question: "A code has 6 digits, 5 wrong guesses are allowed per code and 3 mails an hour. About how likely is a guesser to win in an hour?", options: ["1 in 66,667", "1 in 1,000,000", "1 in 5"], answer: 0, why: "3 codes with 5 guesses each is 15 guesses out of 1,000,000 possible codes, which is 1 in about 66,667. Trying every day adds up, so repeated failures should raise an alarm." },
      { id: "same", question: "Why does the sign-in form answer 'if that address has an account, we sent a link' for every address?", options: ["To save mail", "Because the server cannot tell", "So a visitor cannot find out who has an account"], answer: 2, why: "A different answer for known addresses lets anyone test a list of addresses and learn who uses the site, which feeds phishing and credential attacks." },
    ],
  },
  {
    id: "build",
    title: "Build it",
    promise: "Write the checks of a magic-link and code sign-in in two languages and read the same logic in five.",
    minutes: 14,
    learned: [
      "Expiry is now >= issued + ttl, so the last second is already dead.",
      "A code is four random bytes read as one number, modulo 1,000,000, padded to six digits.",
      "The table row holds the address, the hash of the token, the device id and the end time. Never the token.",
      "The code lock comes before the comparison: after five wrong guesses even the right code is refused.",
      "next must be one slash and then not a slash, a backslash or a control character.",
    ],
    review: [
      { id: "order", question: "Why does the code check test the tries limit before comparing the guess?", options: ["It is faster", "The compare cannot be done twice", "Otherwise a guesser can keep going and the right guess still wins"], answer: 2, why: "A limit that is checked after the comparison does not limit anything: the guesser just keeps trying until the right code is accepted." },
      { id: "burn", question: "A link is opened from the wrong browser. Should the server mark it used?", options: ["No: the real owner must still be able to finish", "Yes, to be safe", "Only if it was opened twice"], answer: 0, why: "Marking it used would let anyone who gets the link, such as a scanner or a stranger, lock Alice out of her own link. The refusal changes nothing." },
      { id: "atomic", question: "Two clicks on the same link arrive at the same instant. What makes sure only one signs in?", options: ["Checking used and then setting it, in two steps", "One update that sets used = true only where it is still false", "A longer token"], answer: 1, why: "With two separate steps both requests can read 'unused' before either writes. One conditional update lets the database decide who wins." },
    ],
  },
  {
    id: "expert",
    title: "Use it and break it",
    promise: "Pick the safe design for a real product, break each shortcut in the lab and answer interview questions, including what NIST says about email.",
    minutes: 13,
    learned: [
      "A link design is safe when the token is random and hashed, works once for minutes, signs in only on a POST, and is tied to the browser or replaced by a typed code.",
      "A GET that signs in, a link that never expires and a next= that goes anywhere are each broken in the lab.",
      "Email is as strong as the mailbox. NIST SP 800-63B-4 says email SHALL NOT be used for out-of-band authentication.",
      "Email codes for confirming an address and for account recovery are not authentication in NIST's wording, but recovery still needs a notification to the user.",
    ],
    review: [
      { id: "nist", question: "What does NIST SP 800-63B-4 say about email as an out-of-band authenticator?", options: ["It is allowed with a short expiry", "It is allowed only for recovery", "It SHALL NOT be used for out-of-band authentication"], answer: 2, why: "Section 3.1.3.1 says email must not be used for out-of-band authentication, and lists three weaknesses. Confirmation codes that validate an address, or recovery codes, are said not to be authentication and not affected." },
      { id: "cross", question: "A link tied to the requesting browser fails when a user reads mail on their phone. What is a fair fix?", options: ["Remove the binding for everyone", "Offer a short code to type back in the first browser", "Make the link last a day"], answer: 1, why: "The code keeps the binding, because it is typed where the request began. It needs a tries limit, since it is short." },
      { id: "mailbox", question: "Someone takes over Alice's mailbox. What happens to her magic-link account?", options: ["Nothing, links are tied to her laptop", "They request a link and sign in as Alice", "The link refuses to be sent"], answer: 1, why: "With a mailbox takeover the attacker can ask for a link and read it. Binding to a browser does not help when the attacker requests the link from their own browser. The mailbox must have strong sign-in, ideally a passkey or another phishing-resistant factor." },
    ],
  },
]

const references: Reference[] = [
  { title: "NIST SP 800-63B-4, section 3.1.3: Out-of-Band Authenticators", href: "https://pages.nist.gov/800-63-4/sp800-63b/authenticators/", note: "Email SHALL NOT be used for out-of-band authentication; confirmation and recovery codes are not authentication." },
  { title: "NIST SP 800-63B-4, section 4.2: Account Recovery", href: "https://pages.nist.gov/800-63-4/sp800-63b/events/", note: "Issued recovery codes go to a claimant-chosen address, and recovery always causes a notification." },
  { title: "OWASP Forgot Password Cheat Sheet", href: "https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html", note: "Same response for every account, random single-use tokens that expire, per-account rate limits." },
  { title: "OWASP Unvalidated Redirects and Forwards Cheat Sheet", href: "https://cheatsheetseries.owasp.org/cheatsheets/Unvalidated_Redirects_and_Forwards_Cheat_Sheet.html", note: "Reject non-local return URLs; allow-list the rest." },
  { title: "WHATWG URL Standard, 4.4 URL parsing", href: "https://url.spec.whatwg.org/", note: "The parser removes ASCII tab and newline from its input, which is why a tab inside next= matters." },
]

export const meta: LessonMeta = {
  langs,
  code: ["magic-link", "magic-verify"],
  exercises: ["expired", "make-code", "stored-row", "confirm", "code-verdict", "can-send", "safe-next"],
  levels,
  glossary,
  references,
}
