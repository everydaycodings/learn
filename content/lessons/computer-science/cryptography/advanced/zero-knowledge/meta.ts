import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  prover: { term: "Prover", definition: "The one who knows the secret and wants to prove it. Pia in this lesson." },
  verifier: { term: "Verifier", definition: "The one who must be convinced, without being told the secret. Vic in this lesson." },
  completeness: { term: "Completeness", definition: "If the prover really knows the secret and follows the rules, the verifier always accepts." },
  soundness: { term: "Soundness", definition: "If the prover does not know the secret, the verifier accepts only with a tiny chance." },
  zeroknowledge: { term: "Zero knowledge", definition: "The verifier learns nothing from the proof except that the statement is true. Anything he sees, he could have made up himself." },
  dlog: { term: "Discrete logarithm problem", definition: "Given g and y = g^x on a clock, find x. Easy to state, and no fast method is known for well-chosen big clocks on an ordinary computer." },
  nonce: { term: "One-time number (nonce)", definition: "A fresh random number used once in a round and then thrown away. It is called r here. If it is repeated or guessed, the secret leaks." },
  commitment: { term: "Commitment", definition: "A number the prover sends first (here t = g^r) that fixes her one-time number without showing it." },
  challenge: { term: "Challenge", definition: "The random number c the verifier sends after the commitment, or a hash that stands in for him." },
  response: { term: "Response", definition: "The number s = r + c * x, on a clock with q hours, that the prover sends last." },
  simulator: { term: "Simulator", definition: "A machine with no secret that makes transcripts which look exactly like real ones. It is the test for zero knowledge." },
  hash: { term: "Hash", definition: "A recipe that turns any input into a fixed-size scramble. The same input always gives the same scramble, a tiny change gives a different one, and nobody can steer the result. SHA-256 gives 256 bits." },
  fiatshamir: { term: "Fiat-Shamir transform", definition: "A way to remove the verifier: the challenge is a hash of the commitment and the public information, so the proof is one object that anyone can check later." },
  snark: { term: "zk-SNARK", definition: "A zero-knowledge succinct non-interactive argument of knowledge: a short proof, quick to check, that a large calculation was done correctly. Many need a one-time trusted setup." },
  stark: { term: "zk-STARK", definition: "A zero-knowledge scalable transparent argument of knowledge. Transparent means no trusted setup is needed." },
}

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Explain how someone can prove they know a secret without showing it, and name what a good proof must do.",
    minutes: 12,
    learned: [
      "In the cave story, Vic calls a side after Pia is inside, and twenty rounds leave a bluffer 1 chance in 1,048,576.",
      "A good proof is complete, sound and zero-knowledge.",
      "The same idea runs on numbers: a public number made from a secret, and three messages that hide it.",
    ],
    review: [
      {
        id: "q1",
        question: "A bluffer without the word faces 10 rounds of the cave game. How likely is it that she passes all of them?",
        options: ["1 in 10", "1 in 20", "1 in 1,024", "1 in 100,000"],
        answer: 2,
        why: "Each round is a coin flip, and the flips multiply: 2 multiplied by itself 10 times is 1,024.",
      },
      {
        id: "q2",
        question: "What does the zero-knowledge property say?",
        options: [
          "The proof is short",
          "A bluffer is always caught",
          "Vic learns nothing he could not have made up himself",
          "Pia never forgets the secret",
        ],
        answer: 2,
        why: "That is the property: a film of the rounds could be faked by two friends who agreed on the calls beforehand. Being caught is soundness, and always being accepted when honest is completeness.",
      },
      {
        id: "q3",
        question: "Why must Vic choose his call after Pia is already inside the cave?",
        options: [
          "So the proof takes longer",
          "Otherwise Pia could go in on the side he will call, and pass without the word",
          "So Vic does not hear the word",
          "Because the door only opens after the call",
        ],
        answer: 1,
        why: "If Pia knew the call first, she could always go in on that side. The order of the messages is what makes a pass mean something.",
      },
    ],
  },
  {
    id: "how",
    title: "How it works",
    promise: "Follow one round with numbers: commit, challenge, respond, check, and see why it is complete, sound and zero-knowledge.",
    minutes: 13,
    learned: [
      "The check g^s = t * y^c holds because powers add when you multiply.",
      "Two answers to one commitment give the secret away, which is soundness. It is also why r must never repeat.",
      "A simulator picks c and s first and makes a matching t, so a transcript proves nothing.",
      "Fiat-Shamir replaces Vic with a hash of g, t, y and the message.",
    ],
    review: [
      {
        id: "q1",
        question: "In the lesson's group, a bluffer fixes t and s before hearing c. Out of the 11 possible challenges, how many does her pair survive?",
        options: ["None", "Exactly 1", "About half", "All 11"],
        answer: 1,
        why: "The right side t * y^c takes a different value for every c, so only one c matches her fixed g^s. In the figure it is c = 3.",
      },
      {
        id: "q2",
        question: "Pia uses the same one-time number r for two proofs, with c = 3 (s = 4) and c = 8 (s = 6). What does (4 - 6) divided by (3 - 8) give, on a clock with 11 hours?",
        options: ["3", "5", "7", "8"],
        answer: 2,
        why: "The difference of responses is the difference of challenges times x, so the division returns x = 7, the secret.",
      },
      {
        id: "q3",
        question: "A simulator makes accepted transcripts without the secret. Why does that not break soundness?",
        options: [
          "It makes too few of them",
          "It picks c first, which a real prover cannot do, because Vic chooses c after seeing t",
          "Its transcripts are all refused",
          "It uses the secret in disguise",
        ],
        answer: 1,
        why: "The simulator works in the wrong order, choosing c and s before t. A real prover must commit to t first. The order is the whole difference.",
      },
      {
        id: "q4",
        question: "In Fiat-Shamir, what goes wrong if the hash covers only the message, and not t?",
        options: [
          "Nothing: t is not secret",
          "Anyone can pick s first, compute the t that fits, and forge a proof without the secret",
          "The proof gets longer",
          "The verifier can no longer check g^s",
        ],
        answer: 1,
        why: "With c fixed by the message alone, the simulator's trick works for a forger: choose s, compute t = g^s / y^c, and the check passes.",
      },
    ],
  },
  {
    id: "build",
    title: "Build it",
    promise: "Write the response, the power on a clock, the verifier, the simulator and the secret-recovery attack, and run the whole protocol.",
    minutes: 13,
    learned: [
      "The response is r + c * x on the clock with q hours, and the check is g^s = t * y^c.",
      "A verifier refuses s outside 0 to q - 1, a t or y outside the group, and y = 1.",
      "The simulator and the nonce attack are a few lines each.",
    ],
    review: [
      {
        id: "q1",
        question: "A verifier receives s = 15 with q = 11. The equation g^s = t * y^c holds. What should it do?",
        options: [
          "Accept, since the equation holds",
          "Refuse, because s must be below q and 15 is a second form of 4",
          "Reduce s to 4 and accept",
          "Ask the prover for the secret",
        ],
        answer: 1,
        why: "The equation cannot tell s from s + q. Refusing the out-of-range form keeps every proof in one shape, so a proof cannot be copied with a small change.",
      },
      {
        id: "q2",
        question: "An attacker can guess the one-time number r used in a proof (c, s). What do they compute?",
        options: ["Nothing useful", "x = (s - r) divided by c", "x = s times c", "Only y"],
        answer: 1,
        why: "s = r + c * x, so subtracting r and dividing by c gives x. A guessable r is as bad as a repeated one.",
      },
      {
        id: "q3",
        question: "Why does the exercise's verifier reject y = 1?",
        options: [
          "1 is not a number on the clock",
          "With y = 1 the check is true for t = 1 and s = 0 whatever the prover knows",
          "Because the secret would be 0",
          "To make the proof longer",
        ],
        answer: 1,
        why: "g^0 = 1 * 1^c holds for every c, so a prover with no knowledge passes. A public number of 1 means the 'secret' is 0, and anyone can claim to know it.",
      },
    ],
  },
  {
    id: "expert",
    title: "Use it for real",
    promise: "Run a proof in the 2048-bit group, know how it breaks, and say where zero-knowledge proofs are used today.",
    minutes: 12,
    learned: [
      "The real group is RFC 3526 group 14, and a proof is two numbers of 256 bytes.",
      "The one-time number, the hash input and the range checks are where real code goes wrong.",
      "zk-SNARKs and zk-STARKs prove whole computations, and Schnorr's proof is not post-quantum.",
    ],
    review: [
      {
        id: "q1",
        question: "Which attack runs at 2048 bits exactly as it does with 11 powers?",
        options: [
          "Trying every secret",
          "Dividing the difference of two responses made with one r by the difference of the challenges",
          "Guessing the hash",
          "Adding 1 to p",
        ],
        answer: 1,
        why: "It is one division, not a search, so the size of the group does not help. Only a fresh r does.",
      },
      {
        id: "q2",
        question: "What does 'succinct' mean in zk-SNARK?",
        options: [
          "The proof reveals nothing",
          "The proof is short and quick to check, however large the calculation is",
          "It needs no setup",
          "It runs without a computer",
        ],
        answer: 1,
        why: "Succinct is about size and checking time. Hiding is zero knowledge, and 'no setup' is the transparent in STARK.",
      },
      {
        id: "q3",
        question: "A rollup publishes a validity proof of its transactions. Does that by itself make the transactions confidential?",
        options: ["Yes, always", "No: a proof of validity and keeping the data private are separate", "Only on Tuesdays", "Yes, if the proof is a STARK"],
        answer: 1,
        why: "ethereum.org says using validity proofs for scaling does not, by itself, make a rollup's transactions confidential. They are separate properties.",
      },
    ],
  },
]

const references: Reference[] = [
  { title: "RFC 8235: Schnorr Non-interactive Zero-Knowledge Proof (Hao, 2017)", href: "https://www.rfc-editor.org/rfc/rfc8235.txt", note: "The three messages, the check, and what the Fiat-Shamir hash must cover" },
  { title: "RFC 3526: More Modular Exponential (MODP) Diffie-Hellman groups for IKE", href: "https://www.rfc-editor.org/rfc/rfc3526.txt", note: "Group 14, the 2048-bit prime used in level 4" },
  { title: "Quisquater and others: How to Explain Zero-Knowledge Protocols to Your Children (CRYPTO 1989)", href: "https://link.springer.com/chapter/10.1007/0-387-34805-0_60", note: "The cave story" },
  { title: "Groth: On the Size of Pairing-based Non-interactive Arguments (2016)", href: "https://eprint.iacr.org/2016/260", note: "A zk-SNARK with a proof of 3 group elements" },
  { title: "Ben-Sasson and others: Scalable, transparent, and post-quantum secure computational integrity (2018)", href: "https://eprint.iacr.org/2018/046", note: "The zk-STARK paper" },
]

export const meta: LessonMeta = {
  langs,
  code: ["zk-schnorr", "zk-fiat-shamir"],
  exercises: ["respond", "modpow", "verify-proof", "simulate", "recover-secret"],
  levels,
  glossary,
  references,
}
