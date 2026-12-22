import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  qkd: { term: "Quantum key distribution (QKD)", definition: "Ways for two people to agree on a secret key by sending single particles of light and measuring them, so that an eavesdropper leaves traces. It relies on physics, not on a hard maths problem." },
  photon: { term: "Photon", definition: "One particle of light. In QKD each photon carries one bit, written into the direction of its polarisation." },
  polarisation: { term: "Polarisation", definition: "The direction in which a photon's light wave vibrates, such as horizontal, vertical or at 45 degrees. A detector can ask a photon only one kind of question about it." },
  basis: { term: "Basis", definition: "The way a photon is prepared or measured: the plus basis (horizontal or vertical) or the cross basis (the two diagonals). Measure in the basis it was prepared in and you get its bit. Measure in the other and you get a coin flip." },
  bb84: { term: "BB84", definition: "The first QKD protocol, by Charles Bennett and Gilles Brassard in 1984: random bits in random bases, then comparing bases and a sample to find a spy." },
  sift: { term: "Sifting", definition: "Alice and Bob announce which basis they used for each photon, never the bits, and keep only the photons where the bases were the same. About half remain." },
  qber: { term: "Error rate (QBER)", definition: "The share of the kept bits where Alice and Bob disagree. Noise causes a few. An eavesdropper who measures every photon causes about one in four." },
  intercept: { term: "Intercept and resend", definition: "The simplest attack: Eve measures each photon in a basis she guesses, then sends Bob a new photon that carries what she read." },
  reconcile: { term: "Error correction", definition: "Alice and Bob find and fix the positions where their keys differ by comparing parities (sums mod 2) of groups of bits over the public channel. Each parity they say aloud tells Eve something." },
  privacy: { term: "Privacy amplification", definition: "Squeezing the corrected key into a shorter one with a randomly chosen hash function from a universal family, so that whatever Eve learned about the long key tells her next to nothing about the short one." },
  auth: { term: "Authenticated channel", definition: "A channel where each message carries a tag made with a shared secret key, so a receiver can tell that it came from the other party and was not changed. QKD needs one for everything said in public." },
  mitm: { term: "Man in the middle", definition: "An attacker who sits between two people, talks to each as if she were the other, and passes messages along so that neither notices." },
  pqc: { term: "Post-quantum cryptography (PQC)", definition: "Ordinary algorithms, running on ordinary computers, built on maths problems that quantum computers are not known to solve quickly. ML-KEM is the standard for agreeing keys." },
  trusted: { term: "Trusted node", definition: "A relay in a long QKD chain that holds the key in the clear while passing it on. Whoever controls it can read the key." },
  seed: { term: "Seed", definition: "The starting number of a pseudo-random generator. The same seed always gives the same sequence, which is what makes a simulation repeatable and what makes it unsafe for real keys." },
}

const references: Reference[] = [
  { title: "Position Paper on Quantum Key Distribution (ANSSI, BSI, NLNCSA and the Swedish authority, January 2024)", href: "https://www.bsi.bund.de/SharedDocs/Downloads/EN/BSI/Crypto/Quantum_Positionspapier.pdf?__blob=publicationFile&v=4", note: "Four national agencies on what QKD can provide, the need for an authenticated classical channel, distance and trusted nodes, and why post-quantum cryptography is the priority." },
  { title: "NCSC: Quantum security technologies", href: "https://www.ncsc.gov.uk/whitepaper/quantum-security-technologies", note: "The UK agency's page (published 5 August 2025): it will not support QKD for government or military use and names post-quantum cryptography as the best mitigation." },
  { title: "Shor and Preskill: Simple Proof of Security of the BB84 Quantum Key Distribution Protocol", href: "https://arxiv.org/abs/quant-ph/0003004", note: "A security proof of BB84. The error rate of about 11 percent where the key rate reaches zero comes from this line of work." },
  { title: "Lydersen et al.: Hacking commercial quantum cryptography systems by tailored bright illumination", href: "https://arxiv.org/abs/1008.4593", note: "Nature Photonics 4, 686 (2010). Bright light takes over the detectors of two commercial systems, and the attacker can read the key without being noticed." },
  { title: "UK Government: Quantum key distribution research report (10 June 2026)", href: "https://www.gov.uk/government/publications/quantum-key-distribution-research-report/quantum-key-distribution-research-report", note: "Interviews and findings on where QKD might fit, and on the NCSC's advice that post-quantum cryptography is preferred." },
]

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Explain why measuring a photon in the wrong way gives a coin flip, and how that lets two people notice a spy.",
    minutes: 11,
    learned: [
      "A photon carries one bit in its polarisation, and it can be prepared and measured in two ways, the plus basis and the cross basis.",
      "Measure in the basis it was prepared in and you get its bit. Measure in the other and you get a coin flip, and the original bit is gone.",
      "A spy has to measure, so she must guess a basis. When she guesses wrong she changes the photon and Bob may read something Alice did not send.",
    ],
    review: [
      { id: "q1", question: "Alice sends a photon carrying the bit 1 in the plus basis. Bob sets his detector to the cross basis. What does he read?", options: ["Always 1", "Always 0", "0 or 1, each about half the time", "Nothing, the photon is lost"], answer: 2, why: "A detector in the wrong basis gives a fair coin flip. The photon does not carry an answer to a question asked in the other basis." },
      { id: "q2", question: "Why does a spy leave a trace?", options: ["She must measure the photon, and when she guesses the basis wrong her photon no longer matches what Alice sent", "She slows the photon down", "She keeps a copy that Alice can find", "She changes the plus basis into the cross basis for good"], answer: 0, why: "Measuring is the only way to learn the bit, and a wrong-basis measurement gives a random result. The new photon she sends on is prepared from that result, so Bob can read a bit Alice did not send." },
      { id: "q3", question: "Alice and Bob each choose a basis at random for every photon. About how many of 2000 photons will they have used the same basis for?", options: ["About 500", "About 1000", "About 1500", "All 2000"], answer: 1, why: "Each basis is a fair coin, so the two agree half the time. The simulation in this lesson keeps 988 of 2000." },
    ],
  },
  {
    id: "how",
    title: "How BB84 works",
    promise: "Follow the five steps of BB84, derive the one-in-four error rate of a spy, and say why the public channel must be authenticated.",
    minutes: 13,
    learned: [
      "Alice sends random bits in random bases, Bob measures in random bases, and they keep the photons with the same basis (sifting).",
      "They read a sample of the kept bits aloud. A spy who measures every photon makes one in four of them wrong, so the sample gives her away.",
      "Error correction and privacy amplification turn the kept bits into a shorter key that the spy knows nothing about.",
      "All the talking happens in public, so it has to be authenticated. Otherwise a man in the middle can run two separate sessions.",
    ],
    review: [
      { id: "q1", question: "Eve measures every photon. Of the bits Alice and Bob keep, what share does she make wrong?", options: ["None", "One in four", "One in two", "Three in four"], answer: 1, why: "She picks the right basis half the time and changes nothing. In the other half Bob, who is in Alice's basis, reads a coin flip and is wrong half the time. Half of a half is a quarter." },
      { id: "q2", question: "Alice and Bob announce their bases but never their bits. Why is announcing the bases safe?", options: ["Bases are encrypted", "By the time Eve hears them the photons are long gone, and a basis alone tells her nothing about the bit", "Eve cannot hear the public channel", "Bases are the same as bits"], answer: 1, why: "A basis says how a photon was written, not what was written. And Eve must have measured before she heard it, so she had to guess." },
      { id: "q3", question: "Eve measures only one photon in four. About what error rate do Alice and Bob see?", options: ["About 6 percent", "About 12 percent", "About 25 percent", "None"], answer: 0, why: "One quarter of 25 percent is about 6 percent. The simulation gives 5.4 percent at 20 in 100 and 9.2 percent at 30 in 100." },
      { id: "q4", question: "Why are the bits in the compared sample thrown away?", options: ["They were corrupted", "They have been said aloud, so Eve knows them", "The sample is stored for later", "They are used as the authentication key"], answer: 1, why: "Anything said on the public channel is known to Eve. A bit used for checking cannot be part of the secret key." },
    ],
  },
  {
    id: "build",
    title: "Build a simulation",
    promise: "Write the sifting, the error count and an intercept-and-resend attack, then run a seeded simulation in your language.",
    minutes: 13,
    learned: [
      "The quantum rule needs only one function: same basis gives the bit, other basis gives a coin.",
      "Eve is one more measure call between Alice and Bob, using her own basis for the photon she sends on.",
      "Seeded coins make a simulation repeatable, so the same photons can be compared with and without Eve.",
    ],
    review: [
      { id: "q1", question: "bits = [1,0,1,1], Alice's bases = [0,1,0,1], Bob's bases = [0,0,0,1]. What does sift keep?", options: ["[1, 1, 1]", "[0]", "[1, 0, 1, 1]", "[]"], answer: 0, why: "The bases agree at positions 0, 2 and 3, which hold 1, 1 and 1. Position 1 differs, so the 0 is dropped." },
      { id: "q2", question: "Alice and Bob compared 100 kept bits and 12 disagreed. With a limit of 110 per thousand, what does decide return?", options: ["keep, 12 is less than 110", "abort, 120 per thousand is above 110", "keep, because 100 bits is a large sample", "abort, because any error means a spy"], answer: 1, why: "12 of 100 is 120 per thousand, over the limit of 110. Comparing 12 with 110 directly would be the mistake." },
      { id: "q3", question: "Why does the simulation draw six coins for every photon, even without Eve?", options: ["To use more of the generator", "So that the same seed gives the same photons whether Eve listens or not", "Because Bob needs six", "To make the output longer"], answer: 1, why: "Always drawing in the same order keeps every later photon the same in both runs, so the comparison is fair." },
    ],
  },
  {
    id: "expert",
    title: "QKD in practice",
    promise: "Say what real QKD does and does not give you, why agencies prefer post-quantum cryptography, and answer interview questions on both.",
    minutes: 13,
    learned: [
      "QKD is physics, post-quantum cryptography is maths. They answer the same question, how to agree a key, in different ways.",
      "Real devices are not the ideal ones in the proofs. Bright light has taken over commercial detectors, and distance and trusted nodes limit where QKD can be used.",
      "The agencies named here prefer post-quantum cryptography, and QKD still needs authentication that is itself classical.",
    ],
    review: [
      { id: "q1", question: "A spy shines bright light on the detectors and controls what they click. What kind of weakness is this?", options: ["A flaw in the BB84 protocol", "A flaw in a real device, outside the ideal model the proof assumes", "A flaw in the one-in-four maths", "A flaw in post-quantum cryptography"], answer: 1, why: "The protocol is not broken. The device does not behave like the ideal detector the proof assumes." },
      { id: "q2", question: "Which sentence about QKD and post-quantum cryptography (PQC) is correct?", options: ["QKD runs on any laptop, PQC needs special hardware", "PQC runs on ordinary computers and networks, QKD needs special hardware such as single-photon detectors", "They are two names for the same thing", "QKD replaces the need to authenticate"], answer: 1, why: "PQC is software on classical computers. QKD needs photon sources and detectors, and still needs an authenticated classical channel." },
      { id: "q3", question: "Eve intercepts 40 in every 100 photons in the lab. Alice and Bob see 11.3 percent errors. With a limit of 11 percent what happens?", options: ["They keep the key, and Eve knows nothing", "They throw the key away", "They keep the key, and Eve's knowledge was removed for free", "The lab cannot say"], answer: 1, why: "11.3 percent is above 11, so they abort. At 30 in 100 the rate is 9.2 percent, below the limit, and Eve holds part of the raw key. Privacy amplification exists for that case." },
    ],
  },
]

export const meta: LessonMeta = { langs, code: ["qkd-bb84"], exercises: ["measure", "sift", "count-errors", "intercept-resend", "decide"], levels, glossary, references }
