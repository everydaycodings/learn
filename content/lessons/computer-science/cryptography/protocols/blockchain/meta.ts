import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  hash: { term: "Hash", definition: "A recipe that turns any data into a fixed-size scramble, the same every time for the same data. SHA-256 gives 32 bytes, written as 64 hex characters. Change one character of the input and the whole scramble changes. You cannot run it backwards." },
  block: { term: "Block", definition: "One page of the shared record: a batch of transactions, the hash of the block before, and a nonce. Its own hash is what the next block points at." },
  chain: { term: "Blockchain", definition: "Blocks in order, each holding the hash of the one before. Changing an old block changes its hash, so every later block would have to be rewritten." },
  tx: { term: "Transaction", definition: "One entry in a block, such as 'alice pays bob 5'. In a real system it carries a digital signature from the payer's private key." },
  signature: { term: "Digital signature", definition: "A value made with a private key that anyone with the matching public key can check. It shows the owner of the key approved this exact data." },
  root: { term: "Merkle root", definition: "One hash that stands for a whole list of transactions: hash each one, hash the hashes in pairs, and repeat until one is left. Change any transaction and the root changes." },
  nonce: { term: "Nonce", definition: "A number the block's creator changes again and again, only to change the block's hash. It carries no meaning. The search for a lucky one is the work." },
  pow: { term: "Proof of work", definition: "A block counts only if its hash starts with a required number of zero bits. The only way to find such a block is to try nonce after nonce, so a valid block is proof that someone spent the effort." },
  zerobits: { term: "Zero bits", definition: "The number of 0 bits at the start of a hash when it is written in binary. Requiring k zero bits means about 1 hash in 2 to the power k qualifies." },
  miner: { term: "Miner", definition: "Someone who searches for nonces to make new blocks. The word comes from the search for something valuable." },
  work: { term: "Work", definition: "The number of hashes tried. A block that needs k zero bits takes about 2 to the power k tries on average. A chain's work is the sum over its blocks." },
  fork: { term: "Fork", definition: "Two different blocks, or two different chains, that both extend the same earlier block. Nodes follow the one with more work and drop the other." },
  hashpower: { term: "Hash power", definition: "How many hashes per second someone can try. An attacker's share of all the hash power is the share of new blocks they would find." },
  doublespend: { term: "Double spend", definition: "Spending the same coin twice by paying one person on the chain everyone sees, then publishing a different chain in which that payment never happened." },
  attack51: { term: "51 percent attack", definition: "An attacker holding more than half the hash power. Such an attacker catches up from any number of blocks behind, given time, and so can rewrite recent history." },
  stake: { term: "Proof of stake", definition: "A way to agree on the next block without spending work. Validators lock up coins as a deposit. They are chosen to propose blocks and can lose the deposit if they cheat." },
  header: { term: "Block header", definition: "The small fixed part of a block that is hashed: in Bitcoin, 80 bytes holding version, previous block hash, Merkle root, time, target and nonce." },
  target: { term: "Target", definition: "A number the block's hash, read as a number, must not exceed. A smaller target is harder. Bitcoin stores it in a short form called bits." },
  little: { term: "Little-endian", definition: "Writing a number with its least significant byte first. The number 1 as 4 bytes is 01 00 00 00." },
  genesis: { term: "Genesis block", definition: "The first block of a chain, with no block before it." },
}

const references: Reference[] = [
  { title: "Satoshi Nakamoto: Bitcoin, a Peer-to-Peer Electronic Cash System (2008)", href: "https://bitcoin.org/bitcoin.pdf", note: "Section 4 (zero bits, nonce, redoing the work), section 5 (the longest chain, which has the most proof-of-work), section 10 (privacy) and section 11 (the attacker's chance and its table, which the lesson reproduces)." },
  { title: "Bitcoin developer reference: block chain", href: "https://developer.bitcoin.org/reference/block_chain.html", note: "The 80-byte header layout, byte order (hashes in internal order, other values little-endian) and the nBits form of the target." },
  { title: "Block 0 as served by the Blockstream explorer API", href: "https://blockstream.info/api/block/000000000019d6689c085ae165831e934ff763ae46a2a6c172b3f1b60a8ce26f", note: "The published version, Merkle root, time, bits and nonce of the first Bitcoin block, and its hash." },
  { title: "ethereum.org: The Merge", href: "https://ethereum.org/en/roadmap/merge/", note: "The date (15 September 2022) and the change from proof of work to proof of stake. It also gives an estimated 99.95 percent cut in energy use and does not say where the estimate comes from." },
  { title: "ethereum.org: Proof-of-stake", href: "https://ethereum.org/en/developers/docs/consensus-mechanisms/pos/", note: "Validators stake 32 ETH, one is chosen at random to propose each block, and cheating can destroy some or all of the stake." },
]

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Explain why changing an old entry in a chain of hashed blocks breaks everything after it.",
    minutes: 13,
    learned: [
      "Each block holds the hash of the block before it. A hash is a fingerprint: change anything and it changes completely.",
      "Edit an old block and its hash changes, so the next block no longer matches.",
      "To hide the edit you must rewrite the next block, which changes its hash, which breaks the one after, and so on to the end.",
      "Links alone are cheap to rewrite. Making blocks costly to create, and agreeing which copy to trust, are what the next level adds.",
    ],
    review: [
      { id: "links-edit", question: "A chain has four blocks. Someone edits block 2 and changes nothing else. How many blocks point at a hash that no longer exists?", options: ["None", "One: block 3", "Two: blocks 3 and 4", "All four"], answer: 1, why: "Block 3 holds the old hash of block 2, which is now different. Block 4 holds the hash of block 3, and block 3 was not touched, so its hash has not changed." },
      { id: "hide", question: "The editor wants block 2's change to go unnoticed. They also fix block 3's pointer. What breaks now?", options: ["Nothing", "Block 4, because block 3's hash changed", "Block 1", "Only block 2"], answer: 1, why: "Fixing block 3's pointer changes block 3, so its hash changes, and block 4 still holds the old one. Every block after the edit has to be fixed in turn." },
      { id: "enough", question: "Every link in a chain matches. What does that tell you?", options: ["Nobody ever changed anything", "The blocks agree with each other, but someone could have rewritten all of them", "The payments are genuine", "The chain is the one everyone else holds"], answer: 1, why: "Matching links only show the blocks are consistent. Anyone can recompute the whole chain in a moment, so links alone prove nothing about history." },
    ],
  },
  {
    id: "how",
    title: "How it works",
    promise: "Describe what is in a block, what proof of work asks for, and which chain wins.",
    minutes: 13,
    learned: [
      "A block holds signed transactions, one Merkle root that stands for all of them, the previous block's hash and a nonce.",
      "Proof of work: find a nonce so the block's hash starts with k zero bits. That takes about 2 to the power k tries and one hash to check.",
      "Nodes follow the chain with the most total work, not the one with the most blocks.",
      "Rewriting a block means redoing its work and the work of every block after it, faster than the rest of the network keeps adding blocks.",
    ],
    review: [
      { id: "twok", question: "A network raises the difficulty from 8 zero bits to 12. About how many times more tries does a block take on average?", options: ["4 times", "12 times", "16 times", "256 times"], answer: 2, why: "Each extra zero bit halves the chance, so it doubles the tries. Four more bits is 2 × 2 × 2 × 2 = 16 times." },
      { id: "verify-cost", question: "Finding a block with 20 zero bits takes about a million tries. How many hashes does it take to check it?", options: ["About a million", "About a thousand", "20", "One"], answer: 3, why: "Checking means hashing the block once and counting zero bits. That asymmetry, hard to find and easy to check, is what makes the proof useful." },
      { id: "heavier", question: "Chain A has three blocks of 8 zero bits. Chain B has two blocks of 12 zero bits. Which has more work?", options: ["A, it has more blocks", "B: 2 × 4,096 is more than 3 × 256", "They are equal", "It cannot be told"], answer: 1, why: "A block of 12 bits takes about 4,096 tries and a block of 8 bits about 256. So B is about 8,192 against 768 for A." },
      { id: "rewrite-cost", question: "Why does rewriting an old block cost more than rewriting a recent one?", options: ["Old blocks have harder puzzles", "More blocks sit on top, and each must be redone", "Old blocks are stored in more places", "Signatures expire"], answer: 1, why: "Changing a block changes its hash, which breaks the next block's pointer. Every block after it has to be mined again, so the work grows with the number of blocks on top." },
    ],
  },
  {
    id: "build",
    title: "Build it",
    promise: "Write the zero-bit count, the block hash, the nonce search, the chain check and the work comparison, then run the whole thing in five languages.",
    minutes: 13,
    learned: [
      "A block's hash is SHA-256 of the previous hash, the Merkle root and the nonce, joined in a fixed order.",
      "Mining is a loop over nonces from 0. Valid means at least k zero bits, not exactly k.",
      "A checker walks the blocks in order, and for each one tests its link and its work. The difficulty comes from the checker, never from the block.",
      "Editing a block and mining it again alone only moves the break to the next block. Hiding an edit costs the mining of every block after it.",
    ],
    review: [
      { id: "exact", question: "A miner's loop stops when the hash has exactly k zero bits. What is wrong with it?", options: ["Nothing", "It skips valid hashes that have more than k zero bits, so it can run longer and give a nonce that a normal checker would not have picked first", "It never stops", "It finds blocks that fail the check"], answer: 1, why: "A hash with more than k zero bits meets the rule. Stopping only at exactly k ignores those, and the nonce it returns is not the smallest valid one." },
      { id: "own-k", question: "A checker reads the required difficulty from each block. Why is that a hole?", options: ["It is slower", "An attacker writes difficulty 0 into their block and every hash passes", "Blocks have no room for it", "It breaks the link check"], answer: 1, why: "With difficulty 0 any hash has enough zero bits. The checker must hold the rule itself." },
      { id: "first-link", question: "Why must the checker test that the first block points at 64 zeros?", options: ["Zeros are faster to hash", "Otherwise anyone can start a different history from a block of their choosing and have it accepted", "The nonce depends on it", "It is not needed"], answer: 1, why: "Every other block is tied to the one before it. The first is tied to a fixed starting point, or it is tied to nothing." },
    ],
  },
  {
    id: "expert",
    title: "In practice",
    promise: "Recompute a real Bitcoin block header, size up an attack, and say what a blockchain does and does not guarantee.",
    minutes: 13,
    learned: [
      "Bitcoin's first block header is 80 bytes. Its double SHA-256, bytes reversed, is the published block hash, and the hash is at most the target.",
      "An attacker with a share q of the hash power below half has a chance of catching up from z blocks behind that falls off fast with z. At half or more it is certain.",
      "Proof of stake replaces spent work with locked-up coins that can be destroyed. Ethereum moved to it on 15 September 2022.",
      "A chain makes history hard to rewrite. It does not hide payments, and it cannot tell whether a fact written into it is true.",
    ],
    review: [
      { id: "reversed", question: "Bitcoin's block hash is written with leading zeros, but the raw SHA-256 output of the header ends in zero bytes. Why?", options: ["The hash is computed backwards", "The digest's bytes are reversed for display", "The nonce is stored backwards", "The zeros are added"], answer: 1, why: "The raw output of the double hash has its zero bytes at the end (6fe28c0a…0000000000). Bitcoin shows the hash with the bytes in reverse order, so the zeros come first." },
      { id: "bury", question: "An attacker holds 30 percent of the hash power and wants to undo a payment. By the Bitcoin paper's table, how deep must the payment be buried for the attacker's chance of ever catching up to drop below 1 percent?", options: ["6 blocks", "10 blocks", "15 blocks", "20 blocks"], answer: 3, why: "The paper's table for 30 percent gives 13.2 percent at 6 blocks, 4.2 percent at 10, 1.01 percent at 15 (still just above 1 percent) and 0.25 percent at 20." },
      { id: "offchain", question: "A shipping company writes 'container delivered' to a blockchain. What does the chain guarantee?", options: ["That the container was delivered", "That this text was written at about this time and has not been altered since", "That the company is honest", "That nobody else can see it"], answer: 1, why: "The chain makes the record hard to change. It cannot check the outside world. Whoever writes the fact is trusted for its truth." },
    ],
  },
]

export const meta: LessonMeta = { langs, code: ["chain-blocks", "chain-header"], exercises: ["zero-bits", "block-hash", "mine", "first-bad", "heavier"], levels, glossary, references }
