import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  tag: { term: "tag", definition: "A short value that proves a message is genuine, such as the output of a message authentication code. The receiver recomputes it and compares it with the one that arrived." },
  sidechannel: { term: "side channel", definition: "Information that leaks from how a computation runs (how long it takes, how much power it uses) rather than from its answer." },
  timing: { term: "timing attack", definition: "Learning a secret from how long an operation takes. The time depends on the secret, and someone who can watch it learns something about it." },
  earlyexit: { term: "early exit", definition: "Leaving a loop as soon as the answer is known. It is a good speed-up in most code, and a leak when the answer depends on a secret." },
  branch: { term: "branch", definition: "A place where a program chooses what to do next, such as an if. If the choice depends on a secret, the choice can leak." },
  constanttime: { term: "constant time", definition: "Doing the same steps, in the same order, whatever the secret values are. It does not mean fast. It means the work does not depend on the secret." },
  noise: { term: "noise", definition: "Random variation in a reading from other work on the machine and the network. It hides small differences in a single reading, and averages out over many." },
  xor: { term: "XOR", definition: "A bit operation that gives 0 when two bits are equal and 1 when they differ. On whole bytes it gives 0 only when the bytes are equal." },
  mac: { term: "message authentication code", definition: "A tag computed from a message and a secret key. Only someone with the key can make a tag that checks out." },
}

const levels: LevelMeta[] = [
  {
    id: "idea", title: "The idea", promise: "Explain why the time a check takes can give away the secret it checks.", minutes: 11,
    learned: ["A compare that stops at the first wrong character does less work for guesses that are closer to right.", "The work done, even without the answer, tells how many leading characters match.", "Constant time means the same steps whatever the secret is."],
    review: [
      { id: "i1", question: "The secret tag is K7QZ. The early-exit compare takes 3 steps for a guess. What do you know about the guess?", options: ["It is K7QZ", "Its first two characters are K7 and its third is wrong", "Its last character is Z"], answer: 1, why: "Steps are the pairs looked at, and the loop stops at the first pair that differs. 3 steps means two pairs matched and the third did not." },
      { id: "i2", question: "Which compare takes the same number of steps for all five guesses?", options: ["The early-exit compare", "The XOR-accumulate compare", "Neither"], answer: 1, why: "XOR-accumulate looks at all four pairs every time, so it takes 4 steps whatever the guess." },
      { id: "i3", question: "Does constant time mean the compare is fast?", options: ["Yes, it is the fastest possible", "No, it means the work does not depend on the secret", "Yes, but only for short tags"], answer: 1, why: "A constant-time compare looks at every byte, so it can be slower than an early exit. What it gives up in speed it gains in not leaking." },
    ],
  },
  {
    id: "how", title: "How the leak works", promise: "Follow what a step count gives away, why noise only slows it, and where else a secret can change timing.", minutes: 13,
    learned: ["Each correct leading character adds one step, so the step count shrinks the search from the whole tag to one character at a time.", "Noise hides a gap in one reading, and averaging many readings brings it back.", "Branches, table lookups, square-and-multiply and slow instructions can all make time depend on a secret."],
    review: [
      { id: "h1", question: "A tag has 4 characters from 36 symbols. Which is the worst-case number of guesses if the attacker also learns how many leading characters are right?", options: ["1,679,616", "144", "36"], answer: 1, why: "One position at a time, 36 symbols each, 4 positions: 36 × 4 = 144. With only a yes or no it is 36 to the fourth power, 1,679,616." },
      { id: "h2", question: "Noise in one reading is 10 times bigger. About how many more readings does averaging need to see the same gap?", options: ["10 times", "100 times", "The same number"], answer: 1, why: "Averaging n readings cuts the noise by the square root of n, so ten times the noise costs 100 times the readings." },
      { id: "h3", question: "A defender adds a random pause to every compare. Does the early-exit compare stop leaking?", options: ["Yes, the times are random now", "No, the average work is the same, so averaging brings the leak back", "Yes, but only on fast networks"], answer: 1, why: "The pause adds noise to each reading and leaves the average work unchanged. More readings average the noise away." },
      { id: "h4", question: "In square-and-multiply, what depends on a secret?", options: ["The size of the numbers", "Whether an extra multiplication runs for each bit of the key", "The name of the library"], answer: 1, why: "The extra multiplication runs only for a 1 bit of the key, so the total time depends on the key." },
    ],
  },
  {
    id: "build", title: "Build the safe compare", promise: "Write a constant-time compare by hand, and know which tool to use in real code.", minutes: 14,
    learned: ["XOR each pair of bytes, OR the results, and test the total once at the end.", "A branch-free select uses a mask of all ones or all zeros.", "The length check comes first, and a length difference must never let a prefix pass."],
    review: [
      { id: "b1", question: "At the end of XOR-accumulate, what does diff equal to 0 mean?", options: ["At least one pair differed", "Every pair was equal", "The tags had different lengths"], answer: 1, why: "XOR of two bytes is 0 only when they are equal, and OR never turns a 1 bit back into 0. So diff is 0 only if every XOR was 0." },
      { id: "b2", question: "The loop of your XOR-accumulate compare runs to the shorter length and diff starts at 0. What goes wrong?", options: ["Nothing", "A tag that is a prefix of the other one is accepted", "It crashes"], answer: 1, why: "If the pairs that exist all match, diff stays 0 and the missing bytes are never looked at. Start diff from the difference in lengths." },
      { id: "b3", question: "For real code, which is better?", options: ["Your own loop", "The platform's tool", "Both are equally safe"], answer: 1, why: "A compiler or JIT can rewrite your loop, and the platform tool is written and tested to avoid that." },
    ],
  },
  {
    id: "expert", title: "Use it at work", promise: "Spot secret-dependent branches in review, use the right tool in each language, and answer interview questions.", minutes: 12,
    learned: ["Compare secrets with the platform tool, with the length checked first.", "A random delay is not a defence.", "Constant time is a property of the whole program path, not only one function."],
    review: [
      { id: "e1", question: "Which line leaks?", options: ["if a[i] != b[i]: return False", "diff |= a[i] ^ b[i]", "return diff == 0"], answer: 0, why: "Only the first leaves the loop depending on the secret data. The other two always run." },
      { id: "e2", question: "Which tool throws or panics when the lengths differ?", options: ["Node's timingSafeEqual and Rust's openssl::memcmp::eq", "Python's compare_digest", "Go's ConstantTimeCompare"], answer: 0, why: "Node throws and the Rust function panics. Python returns false (and may leak the lengths), and Go returns 0 at once." },
      { id: "e3", question: "Where is a rate limit not enough on its own?", options: ["It never helps", "It slows an attacker, but does not remove a leak", "It fixes the leak"], answer: 1, why: "A rate limit raises the cost of collecting readings. The leak is still there, and a patient attacker only pays more." },
    ],
  },
]

const references: Reference[] = [
  { title: "Paul C. Kocher, Timing Attacks on Implementations of Diffie-Hellman, RSA, DSS, and Other Systems (CRYPTO 1996)", href: "https://paulkocher.com/doc/TimingAttacks.pdf", note: "The first public timing attack on a cryptosystem, and a list of causes of timing differences." },
  { title: "David Brumley and Dan Boneh, Remote Timing Attacks are Practical (USENIX Security 2003)", href: "https://crypto.stanford.edu/~dabo/papers/ssl-timing.pdf", note: "Extracts a private key from an OpenSSL-based web server on the local network." },
  { title: "Daniel J. Bernstein, Cache-timing attacks on AES (2005)", href: "https://cr.yp.to/antiforgery/cachetiming-20050414.pdf", note: "Table lookups indexed by a secret leak through the cache." },
  { title: "Python documentation: hmac.compare_digest", href: "https://docs.python.org/3/library/hmac.html#hmac.compare_digest", note: "What it promises, and what a length mismatch can reveal." },
  { title: "OpenSSL manual: CRYPTO_memcmp", href: "https://github.com/openssl/openssl/blob/openssl-3.0/doc/man3/CRYPTO_memcmp.pod", note: "Time depends on the length, not on the contents." },
]

export const meta: LessonMeta = { langs, code: ["timing-compare"], exercises: ["xor-byte", "early-steps", "select-byte", "constant-equal"], levels, glossary, references }
