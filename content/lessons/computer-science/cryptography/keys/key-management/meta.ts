import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  byte: { term: "Byte", definition: "Eight bits, so a number from 0 to 255. Text, images and keys are all rows of bytes." },
  key: { term: "Key", definition: "The secret value that locks and unlocks data. The recipe (the cipher) is public, so everything depends on keeping the key secret." },
  dek: { term: "Data key (DEK)", definition: "A key that locks the data itself, here one file. DEK stands for data-encryption key. A new one for each file keeps a leak small." },
  kek: { term: "Main key (KEK)", definition: "A key that locks other keys and never locks data directly. KEK stands for key-encryption key. It is kept in a safer place than the data, and it has versions." },
  wrap: { term: "Wrapping a key", definition: "Locking one key with another key so it can be stored next to the data. Unwrapping is the reverse. The result is called a wrapped key." },
  envelope: { term: "Envelope encryption", definition: "Locking data with a data key, then locking the data key with a main key, and storing both locked pieces together. The data key is the letter's key, and the main key opens the envelope." },
  nonce: { term: "Nonce", definition: "A number used once with a key. For AES-GCM it is 12 bytes, it is public, it is stored next to the locked bytes, and it must never repeat under the same key." },
  aad: { term: "Associated data", definition: "Public data that is not locked but is checked: change one byte of it and the tag no longer matches. Here it is the key version and the context." },
  context: { term: "Context", definition: "A short public text that says what a locked thing belongs to, such as cust=ana;file=1. It is bound as associated data, so a locked thing moved to another owner is refused." },
  aead: { term: "Authenticated encryption", definition: "Encryption that also detects tampering. Opening fails unless the key, the nonce, the associated data and every locked byte are exactly what was sealed. AES-GCM is the usual choice." },
  ring: { term: "Key ring", definition: "The list of main key versions a system holds. One version is the primary, used for new work. The others are kept to open older things." },
  primary: { term: "Primary", definition: "The one version in the key ring that new work is locked with. Older versions are decrypt only." },
  rotate: { term: "Rotation", definition: "Starting to use a new key version for new work, and moving the old things over, so that no single key is used for ever." },
  rewrap: { term: "Rewrapping", definition: "Unwrapping a data key with an old main key version and wrapping it again with the primary. It does not touch the locked file." },
  retire: { term: "Retiring a version", definition: "Taking an old key version out of the ring, and then destroying it. Safe only when nothing stored still needs it." },
  cryptoperiod: { term: "Cryptoperiod", definition: "The time span in which one key is allowed to be used. NIST SP 800-57 suggests periods for each kind of key." },
  kms: { term: "KMS", definition: "Key management service: a service (often in a cloud) that keeps main keys and does the locking and unlocking for you, so the key never reaches your own program." },
  hsm: { term: "HSM", definition: "Hardware security module: a tamper-resistant device that holds keys and does cryptography inside itself, so the key bytes cannot be read out." },
  secretzero: { term: "Secret zero", definition: "The first secret a program needs to reach all its other secrets, such as the password to the vault. Something has to hold it, and that something has to be protected some other way." },
  shredding: { term: "Crypto-shredding", definition: "Making data unreadable by destroying the key that locks it, instead of finding and erasing every copy of the data." },
  escrow: { term: "Key escrow", definition: "Keeping a recovery copy of a key with someone trusted, so that losing the original does not mean losing the data." },
  leastprivilege: { term: "Least privilege", definition: "Giving each person and each program only the access it needs for its own job, and nothing more." },
  tag: { term: "Tag", definition: "The 16-byte check value AES-GCM adds to every locked message. It is recomputed on opening, and a mismatch means something changed." },
}

const references: Reference[] = [
  {
    title: "NIST SP 800-57 Part 1 Revision 5: Recommendation for Key Management, General",
    href: "https://csrc.nist.gov/pubs/sp/800/57/pt1/r5/final",
    note: "Section 5.3.6 and Table 1 suggest cryptoperiods for each kind of key. A revision 6 is a draft (initial public draft of 5 December 2025).",
  },
  {
    title: "NIST SP 800-38D: Recommendation for GCM and GMAC",
    href: "https://csrc.nist.gov/pubs/sp/800/38/d/final",
    note: "Section 8.3 limits a key to 2^32 uses of AES-GCM with random nonces, and section 8 gives the uniqueness requirement behind it.",
  },
  {
    title: "RFC 3394: Advanced Encryption Standard (AES) Key Wrap Algorithm",
    href: "https://www.rfc-editor.org/rfc/rfc3394",
    note: "The key wrap used by many hardware modules, with published test vectors in section 4.",
  },
  {
    title: "AWS Key Management Service Developer Guide: Rotate AWS KMS keys",
    href: "https://docs.aws.amazon.com/kms/latest/developerguide/rotate-keys.html",
    note: "Rotation keeps the old key material, and it does not re-encrypt data or rotate data keys. The default period is 365 days.",
  },
  {
    title: "GitHub Docs: Removing sensitive data from a repository",
    href: "https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository",
    note: "Revoke or rotate a leaked secret first. Rewriting history does not make the old commits disappear everywhere.",
  },
]

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Explain why a key is not kept next to the data it locks, and why every file gets its own key.",
    minutes: 12,
    learned: [
      "A key has a life: it is made, stored, used, replaced, retired and destroyed. The hard part of cryptography in practice is that whole life, not the locking.",
      "Lock each file with its own data key (DEK), and lock the data keys with one main key (KEK) kept in a safer place.",
      "What a thief gets depends on where each piece sits. Files and wrapped keys without the main key open nothing.",
      "Put a version number on every stored thing, so that the main key can be replaced without locking yourself out.",
    ],
    review: [
      {
        id: "thief-disk",
        question: "A thief copies the whole disk: the locked files and their wrapped data keys. The main key is in a key vault the thief never reached. What can the thief read?",
        options: ["Every file", "Nothing, because every data key is locked by a key the thief does not have", "Only the smallest files", "Only the data keys"],
        answer: 1,
        why: "A wrapped data key is locked bytes, and the key that unlocks it is in the vault. Without it the data keys stay locked and so do the files.",
      },
      {
        id: "key-beside",
        question: "The main key is stored on the same disk as the files and the wrapped keys. What does wrapping the data keys still protect?",
        options: ["Everything, wrapping always protects", "Nothing against a thief who copies the disk, because the key to the wrapping is beside it", "Only the main key", "Only the newest files"],
        answer: 1,
        why: "Wrapping is only as good as the place the main key is kept. A lock whose key hangs on the same hook protects nothing.",
      },
      {
        id: "why-per-file",
        question: "Why does each file get its own data key instead of one key for all files?",
        options: [
          "It makes the locking faster",
          "If one data key leaks, only that file is exposed, and the main key has fewer things to protect",
          "Files cannot share a key",
          "The main key would be too short",
        ],
        answer: 1,
        why: "A leaked key exposes whatever it locks. With one key per file, a leak costs one file. The main key then protects a few small keys instead of every byte.",
      },
      {
        id: "why-version",
        question: "Why does every stored record carry a version number for the main key that wrapped it?",
        options: [
          "To count how many records exist",
          "So the reader knows which main key to fetch, and a new main key can be added without making old records unreadable",
          "Because the cipher needs a counter",
          "To make the records longer",
        ],
        answer: 1,
        why: "After a rotation records exist under several versions. The version tells the reader which key opens each one.",
      },
    ],
  },
  {
    id: "how",
    title: "How it works",
    promise: "Follow one file through envelope encryption and a full rotation, with the real bytes.",
    minutes: 14,
    learned: [
      "Envelope encryption: lock the file with a new data key, wrap the data key with the main key, store the key id, the wrapped key, the nonce, the locked file and the tag.",
      "The key id and the context are bound to the wrap as associated data. A record moved to another customer, or a wrapped key swapped in from another record, is refused.",
      "Rotation is five steps: add v2 everywhere, make it primary, rewrap the records, check nothing names v1, and only then retire v1.",
      "Rewrapping is cheap and replaces only the main key. It does nothing about a data key that already leaked: that needs the file locked again under a new data key.",
      "A key needs limits too: with random nonces, NIST allows at most 2^32 uses of one AES-GCM key.",
    ],
    review: [
      {
        id: "swap-record",
        question: "Ana's whole record is copied into Ben's row. The app opens Ben's row with Ben's context. What happens, and which part notices first?",
        options: [
          "Ben sees Ana's file, because the key id is valid",
          "It is rejected when the wrapped key is opened, because the context is bound to the wrap",
          "It is rejected because the file is too long",
          "It opens but shows garbage",
        ],
        answer: 1,
        why: "The wrap was locked with Ana's context as associated data. Opened with Ben's context the tag does not match, so no data key comes out.",
      },
      {
        id: "rewrap-leak",
        question: "An attacker copied a data key from a log last year. You rotate the main key and rewrap every record. Is that file safe now?",
        options: [
          "Yes, the data key is wrapped again",
          "No, the attacker's copy of the data key still opens the unchanged locked file",
          "Yes, the nonce changed",
          "No, but only after 2^32 more files",
        ],
        answer: 1,
        why: "Rewrapping changes what locks the data key. The locked file did not change, so the old data key still opens it. That file needs a new data key and a new locking.",
      },
      {
        id: "rotation-order",
        question: "Which step has to come before making version 2 the primary?",
        options: [
          "Retiring version 1",
          "Every reader holding version 2, so it can open what the writers start to write",
          "Rewrapping every record",
          "Deleting the old logs",
        ],
        answer: 1,
        why: "When a writer starts wrapping under version 2, a reader without it cannot open the new records. Add the key everywhere first, switch the primary after.",
      },
      {
        id: "gcm-limit",
        question: "With random 96-bit nonces, why does NIST limit one AES-GCM key to 2^32 uses?",
        options: [
          "The key wears out after that many uses",
          "Beyond it the chance that two uses draw the same nonce becomes too large, and a repeated nonce breaks the guarantees",
          "The tag runs out of values",
          "The nonce is only 32 bits long",
        ],
        answer: 1,
        why: "Repeating a nonce under one key is the failure to avoid. At 2^32 uses, the estimated chance of a repeat is about 2^-33, and it grows with the square of the number of uses.",
      },
    ],
  },
  {
    id: "build",
    title: "Build it",
    promise: "Write the pieces of a key ring yourself: the record, the key choice, wrapping, rewrapping and the retire check.",
    minutes: 14,
    learned: [
      "You built the associated data for a wrap, the parser of a stored record, the choice of key, key wrapping, rewrapping and the check that says whether a version may be retired.",
      "A record is 1 byte of key id, a 44-byte wrapped key, a 12-byte nonce, the locked file and a 16-byte tag, at least 73 bytes.",
      "Writing uses the primary, reading uses the version named in the record, and retiring needs three yeses: held, not primary, unused.",
      "The AES-GCM call is borrowed from a library. Everything around it is yours, and that is where the mistakes are.",
    ],
    review: [
      {
        id: "rewrap-unreadable",
        question: "Your rewrap runs without errors, but afterwards the rewrapped records cannot be opened. What is the most likely cause?",
        options: [
          "The AES key is too short",
          "The first byte still names the old version, while the wrapped key is under the new one",
          "The file was locked twice",
          "The nonce is public",
        ],
        answer: 1,
        why: "A reader picks the key from the first byte. If it still says 1, the reader tries version 1 on a key wrapped under version 2.",
      },
      {
        id: "retire-first",
        question: "Your can-retire function looks only at the first stored record. What goes wrong?",
        options: [
          "Nothing, records are all the same",
          "It can say yes while a later record still names the version, and retiring then locks that file",
          "It always says no",
          "It uses too much memory",
        ],
        answer: 1,
        why: "Every record has to be checked, because one record that names the version is enough to need it.",
      },
      {
        id: "no-aad",
        question: "Your wrap_key passes no associated data. Which attack does that allow that the exercise's version stops?",
        options: [
          "Guessing the main key",
          "A wrapped key moved to another customer's record still unwraps, because nothing ties it to its owner",
          "Reading the nonce",
          "Making the record longer",
        ],
        answer: 1,
        why: "The context in the associated data makes the tag depend on who the key belongs to. Without it a moved wrapped key unwraps anywhere the main key is the same.",
      },
      {
        id: "short-record",
        question: "A stored value is 72 bytes. What should parse_record return, and why?",
        options: [
          "A record with an empty file",
          "Nothing (null or None): the fixed parts take 57 bytes and the tag needs 16 more, so 73 is the shortest possible record",
          "An error only if it is over 100 bytes",
          "The first 72 bytes as the file",
        ],
        answer: 1,
        why: "57 bytes come before the locked file, and the 16-byte tag comes after it, so even an empty file needs 73 bytes.",
      },
    ],
  },
  {
    id: "expert",
    title: "Use it and break it",
    promise: "Keep real keys in the right places, run a key ring, and answer common key management interview questions.",
    minutes: 15,
    learned: [
      "Keys live in a vault, a KMS or a hardware module, not in code, not in git and not in a plain config file. Each place has a cost, and the program that may call the KMS can still be abused.",
      "A key that reached git, a log or a chat is compromised: revoke and rotate. Deleting the commit is not enough, because copies and clones exist.",
      "Use least privilege, separate duties, keep audit logs, and plan recovery before you need it. Test restores from backups, which hold old key versions.",
      "Zeroing memory shortens the time a key sits there. It does not protect against an attacker who can read the live process, and some languages cannot do it reliably.",
      "Destroying a key can destroy data, and that is useful: crypto-shredding. It only works if no copy of the key survives, backups included.",
    ],
    review: [
      {
        id: "git-key",
        question: "A developer committed a key and then force-pushed to remove the commit. What do you do?",
        options: [
          "Nothing, the commit is gone",
          "Treat the key as compromised: revoke it, rotate to a new one, and look for use of the old one",
          "Only change the repository name",
          "Wait to see whether anyone used it",
        ],
        answer: 1,
        why: "Clones, forks, caches and pull requests can still hold the commit. Only a revoked key is safe, because it no longer works.",
      },
      {
        id: "kms-abuse",
        question: "Your program may call the KMS to unwrap data keys. An attacker takes over the program. What does the KMS protect?",
        options: [
          "Everything, the key never leaves the KMS",
          "The key bytes cannot be copied out, but the attacker can ask the KMS to unwrap while the program is controlled, and any data key unwrapped that way stays known to them",
          "Nothing at all",
          "Only the audit log",
        ],
        answer: 1,
        why: "A KMS keeps the key from leaving. It cannot tell the real program from a program an attacker controls. That is why access rules, narrow permissions and audit logs matter, and why you revoke access at once and then re-encrypt the files whose data keys were unwrapped.",
      },
      {
        id: "zeroing",
        question: "What does overwriting a key buffer with zeros after use give you?",
        options: [
          "Protection against any attacker on the machine",
          "A shorter time in which a memory dump, a swap file or a crash report holds the key, but not protection from copies you did not know about",
          "Nothing, it is always removed by the compiler",
          "A new key",
        ],
        answer: 1,
        why: "It reduces exposure to later reads of memory. Copies made by a runtime or made before the zeroing stay, and an attacker reading the live process sees the key while it is in use.",
      },
      {
        id: "shred-backup",
        question: "You destroy a customer's key to make their data unreadable. A key backup from last month exists. Is the data gone?",
        options: [
          "Yes, destruction is final",
          "No, anyone who can restore that key backup can read the data again",
          "Yes, after 30 days",
          "Only the newest files are gone",
        ],
        answer: 1,
        why: "Crypto-shredding works only when every copy of the key is destroyed. A backup of the key is a copy.",
      },
    ],
  },
]

export const meta: LessonMeta = {
  langs,
  code: ["keywrap", "keyring"],
  exercises: ["wrap-aad", "parse-record", "choose-key", "wrap-key", "rewrap", "can-retire"],
  levels,
  glossary,
  references,
}
