import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  stuffing: { term: "Credential stuffing", definition: "Trying username and password pairs leaked from other sites. Each pair is tried once or twice, so a limit on failed tries per account hardly slows it. It catches the people who reuse a password." },
  breach: { term: "Breach corpus", definition: "The pile of passwords that have appeared in leaked databases. Attackers use it as their first guess list, and a site can check new passwords against it." },
  blocklist: { term: "Blocklist", definition: "A list of passwords the site refuses: common ones, breached ones and ones tied to the service. NIST requires a verifier to compare a new password against such a list." },
  sha1: { term: "SHA-1", definition: "A hash function that turns any input into 160 bits, written as 40 hex characters. The same input always gives the same 40 characters. It is broken for signatures, but here it is only an index." },
  hex: { term: "Hex", definition: "Writing a number with sixteen digits: 0 to 9 and A to F. One hex character holds four bits, so a SHA-1 hash is 40 of them." },
  prefix: { term: "Prefix and suffix", definition: "The hash is cut in two. The prefix is the first 5 characters and is sent to the service. The suffix is the other 35 and stays on your machine." },
  kanon: { term: "k-anonymity", definition: "Hiding in a crowd of k. The service sees only a group of hashes that look the same to it, so any of the k members could be the one asked about. Here k is the number of hashes that share the 5-character prefix." },
  bucket: { term: "Bucket", definition: "All the hashes in the service that start with the same prefix. The reply to a query is one whole bucket." },
  padding: { term: "Padding", definition: "Fake rows with a count of 0 added to a reply, so that its length is random and does not tell a watcher which bucket was asked for. The client throws them away." },
  observer: { term: "Passive observer", definition: "Someone who can watch a connection or a log but cannot change it: the service itself, a proxy, or a network tap. Encryption hides the content of a reply but not its size." },
  failopen: { term: "Fail open and fail closed", definition: "When a check cannot be made, failing open lets the action through and failing closed refuses it. Neither is always right: it depends on what an unchecked action costs." },
  nfc: { term: "Unicode normalisation (NFC)", definition: "Writing text in one standard form. The letter e with an accent can be one character or two, and the two would hash differently. NFC joins them so the same typing always gives the same bytes." },
}

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Explain why a site checks new passwords against leaks, and how it does so without telling anyone the password.",
    minutes: 12,
    learned: [
      "A breached password is a password an attacker already has on a list",
      "Sending the password, or its plain hash, to a checking service gives the password away",
      "Sending only 5 characters of the hash gives the service a crowd to hide in",
      "The match is made on your own machine, from the rest of the hash",
    ],
    review: [
      { id: "q1", question: "A site's own database is perfectly safe. Why can a breached password still get into an account?", options: ["Attackers try pairs leaked from other sites, and people reuse passwords", "A stolen hash can be run backwards", "Salts are not used by most sites"], answer: 0, why: "This is credential stuffing. The password was never taken from this site: it was taken somewhere else, and it works here because the person reused it." },
      { id: "q2", question: "What does the site send to the range service?", options: ["The password, over an encrypted connection", "The whole SHA-1 hash of the password", "The first 5 characters of the SHA-1 hash"], answer: 2, why: "Five characters out of forty. The service replies with every hash that starts with them and the site looks for its own in the reply." },
      { id: "q3", question: "NIST SP 800-63B-4 says what must happen when a new password is on the blocklist?", options: ["The service must require the person to choose a different secret and say why it was refused", "The service must lock the account", "The service may accept it if it is long enough"], answer: 0, why: "The wording is that the CSP SHALL require the subscriber to select a different secret and SHALL provide the reason for rejection." },
    ],
  },
  {
    id: "how",
    title: "How it works",
    promise: "Follow one check from hash to verdict with real numbers, and say what the service and a watcher can learn.",
    minutes: 13,
    learned: [
      "SHA-1 in upper-case hex, cut into a 5-character prefix and a 35-character suffix",
      "1,048,576 prefixes, and about 763 hashes in each if the service holds 800 million",
      "A reply is lines of suffix, a colon and a count; padding rows say 0",
      "Why SHA-1 is acceptable for this one job, and what hides the password",
    ],
    review: [
      { id: "q1", question: "How many different 5-character hex prefixes are there?", options: ["1,048,576", "65,536", "16,777,216"], answer: 0, why: "Each of the 5 characters has 16 values, so 16 to the 5th power, which is 1,048,576." },
      { id: "q2", question: "Why can the service not tell which password you are checking?", options: ["It forgets the request at once", "Hundreds of different hashes share your 5-character prefix, and it never sees the rest", "The connection is encrypted"], answer: 1, why: "Encryption hides the request from others, not from the service itself. What protects you from the service is that your 5 characters fit about 763 hashes (at 800 million passwords), so the query does not point at one." },
      { id: "q3", question: "SHA-1 can be broken for signatures. Why is it fine for this lookup?", options: ["Nobody has tried attacking it", "The hash is only an index into a list. Making two inputs collide gains an attacker nothing here", "The service salts it"], answer: 1, why: "A collision attack forges one document that matches another's hash. Here there is nothing to forge: a match means the password is on a list. The service cannot salt it either, since a lookup needs the same hash every time." },
      { id: "q4", question: "What is padding for?", options: ["To make the reply look the same size whichever prefix was asked for", "To encrypt the reply", "To list more breached passwords"], answer: 0, why: "A watcher cannot read the reply but can see its length. Padding makes the length random, so it does not narrow down the prefix." },
    ],
  },
  {
    id: "build",
    title: "Build it",
    promise: "Write the hash, the split, the reply parser and the match, each checked against fixed text.",
    minutes: 13,
    learned: [
      "Cutting a hash into prefix and suffix, in one case",
      "Reading a reply line by line, and skipping what is not a line",
      "Looking a suffix up, so that padding never counts as a match",
      "Deciding what to do with the count at sign-up and at login",
    ],
    review: [
      { id: "q1", question: "A reply contains a row for your suffix with a count of 0. What is it?", options: ["A padding row: your password is not breached", "A password seen zero times, which is a very weak sign", "A broken reply"], answer: 0, why: "Padding rows always have a count of 0 and can be thrown away. A real breached password has a count of at least 1." },
      { id: "q2", question: "The service answers 200 with an empty body. What should the site conclude?", options: ["The password is clean", "Nothing: the check did not work, so the answer is unknown", "The password is breached"], answer: 1, why: "A real reply always has rows. An empty one means something upstream broke, and treating it as clean would let every password through whenever the service misbehaves." },
      { id: "q3", question: "Your code hashes the password and finds nothing, but the same password is breached. What is the most likely slip?", options: ["Comparing a lower-case suffix with upper-case suffixes", "Using a salt", "Sending 6 characters"], answer: 0, why: "The suffixes in a reply are upper-case hex. Compare in one case on both sides. A salt would change the hash completely and never match, but that is a different slip, and a deliberate one." },
    ],
  },
  {
    id: "expert",
    title: "In real code",
    promise: "Put the check beside a local list, choose what happens when the service is down, and see what a watcher learns.",
    minutes: 13,
    learned: [
      "A local blocklist for the worst passwords, then the range check for the rest",
      "Accept and check again later when the service is down, or refuse for privileged accounts",
      "At login, let the person in and ask for a new password",
      "A plain-hash query gives a watcher the password, a prefix gives a crowd, padding hides the size",
    ],
    review: [
      { id: "q1", question: "The range service is down while someone signs up. What does this lesson do for an ordinary account?", options: ["Refuse every sign-up until it is back", "Accept the password, note that it was not checked, and check again later", "Accept and never check"], answer: 1, why: "Refusing makes a third party's outage your outage. Accepting and re-checking keeps sign-up working and still gets the check done. The local list still runs while the service is down." },
      { id: "q2", question: "An existing user signs in, and their correct password now appears in the breach list. What should happen?", options: ["Lock the account", "Say the password is wrong", "Sign them in and make them choose a new password"], answer: 2, why: "They typed the right password, so refusing them would only lock out a real person. NIST says a verifier shall force a change if there is evidence the password is compromised, and that is what a match is." },
      { id: "q3", question: "A watcher sees a query for the full SHA-1 hash of a password. What can it do?", options: ["Nothing: a hash cannot be reversed", "Look the hash up in its own table of hashed common passwords and read the password", "Only learn the first 5 characters"], answer: 1, why: "A fast, unsalted hash of a common password is easy to find in a table. That is why the full hash must never be sent." },
    ],
  },
]

const references: Reference[] = [
  { title: "Have I Been Pwned API v3: Pwned Passwords", href: "https://haveibeenpwned.com/API/v3#PwnedPasswords", note: "The range URL, the line format, the Add-Padding header, NTLM mode, no key and no rate limit." },
  { title: "NIST SP 800-63B-4: Authenticators, section 3.1.1.2", href: "https://pages.nist.gov/800-63-4/sp800-63b/authenticators/", note: "The blocklist requirement, what must happen on a match, and the forced change when a password is compromised." },
  { title: "Troy Hunt: Understanding Have I Been Pwned's use of SHA-1 and k-anonymity", href: "https://www.troyhunt.com/understanding-have-i-been-pwneds-use-of-sha-1-and-k-anonymity/", note: "Why SHA-1, why 5 characters, and the 16^5 prefixes." },
  { title: "Cloudflare: Validating Leaked Passwords with k-Anonymity", href: "https://blog.cloudflare.com/validating-leaked-passwords-with-k-anonymity/", note: "The design of the range query and its limits: a bucket may hold one very common hash." },
  { title: "RFC 3174: US Secure Hash Algorithm 1, section 7.3", href: "https://www.rfc-editor.org/rfc/rfc3174.txt", note: "The test vectors the lesson's SHA-1 is checked against." },
]

export const meta: LessonMeta = {
  langs,
  code: ["range", "blocklist"],
  exercises: ["prefix-of", "bucket-count", "parse-line", "find-count", "is-breached", "decide"],
  levels,
  glossary,
  references,
}
