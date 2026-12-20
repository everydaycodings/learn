import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  plaintext: { term: "Plaintext", definition: "The message before it is locked." },
  ciphertext: { term: "Ciphertext", definition: "The message after it is locked." },
  key: { term: "Key", definition: "The secret that locks and unlocks. For a Caesar cipher it is one number, the shift." },
  cipher: { term: "Cipher", definition: "A fixed, public recipe for locking a message with a key and unlocking it again." },
  caesar: { term: "Caesar cipher", definition: "Move every letter the same number of places along the alphabet, wrapping from Z round to A. The number of places is the key." },
  brute: { term: "Brute force", definition: "Trying every possible key until one works. It is only practical when the number of keys is small." },
  substitution: { term: "Substitution cipher", definition: "A cipher that replaces each letter with a partner letter. The key is the list of partners, so each letter always becomes the same letter." },
  vigenere: { term: "Vigenère cipher", definition: "Lock the letters with a repeating keyword: each letter of the keyword gives a Caesar shift for one letter of the message, in turn." },
  keyword: { term: "Keyword", definition: "The key of a Vigenère cipher: a short word whose letters (A is 0, B is 1, up to Z, which is 25) set the shifts one after another." },
  ioc: { term: "Index of coincidence", definition: "The chance that two letters picked at random from a text are the same letter. About 0.066 for English and 0.0385 (one in 26) for random letters." },
  kasiski: { term: "Kasiski examination", definition: "Finding the key length of a Vigenère message from pieces of ciphertext that appear twice. Their distances tend to be multiples of the key length." },
  modulo: { term: "Modulo", definition: "The remainder after dividing. Taking a number mod 26 wraps it back into 0 to 25, like a clock with 26 hours." },
  keyspace: { term: "Key space", definition: "The number of different keys a cipher has. A key space that is too small can be searched in full." },
  crib: { term: "Known plaintext", definition: "A piece of the message the attacker already knows or can guess, such as a greeting. With the matching ciphertext it can give away the key." },
  transposition: { term: "Transposition cipher", definition: "A cipher that moves the letters around and never changes them. The letter counts stay exactly as they were." },
  kerckhoffs: { term: "Kerckhoffs's principle", definition: "A cipher should stay safe even if everything about it except the key is public." },
}

const references: Reference[] = [
  { title: "Letter frequency, Wikipedia", href: "https://en.wikipedia.org/wiki/Letter_frequency", note: "The English letter frequencies used here, from Robert Lewand, Cryptological Mathematics (Mathematical Association of America, 2000), page 36." },
  { title: "Caesar cipher, Wikipedia", href: "https://en.wikipedia.org/wiki/Caesar_cipher", note: "Caesar's shift of three after Suetonius, ROT13, and breaking the cipher by trying every shift or by comparing letter frequencies. The worked example used as a test is from here." },
  { title: "Vigenère cipher, Wikipedia", href: "https://en.wikipedia.org/wiki/Vigen%C3%A8re_cipher", note: "Bellaso in 1553, the later misattribution, Babbage and Kasiski, the Kasiski examination and Friedman's index of coincidence. The ATTACKATDAWN example used as a test is from here." },
  { title: "Al-Kindi, Wikipedia", href: "https://en.wikipedia.org/wiki/Al-Kindi", note: "His Manuscript on Deciphering Cryptographic Messages, described as the oldest known description of cryptanalysis by frequency analysis." },
  { title: "Kerckhoffs's principle, Wikipedia", href: "https://en.wikipedia.org/wiki/Kerckhoffs%27s_principle", note: "The 1883 rule from La cryptographie militaire, and Shannon's 1949 restatement." },
]

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Lock a message with a Caesar wheel, and see why trying every shift breaks it.",
    minutes: 11,
    learned: [
      "A Caesar cipher moves every letter the same number of places along the alphabet, and the number is the key.",
      "There are only 25 useful shifts, so an attacker can try them all and pick the one that reads as English.",
      "Trying every key is called brute force, and it works whenever there are few keys.",
      "A lock that always treats a letter the same way leaves the pattern of the language in the message.",
    ],
    review: [
      {
        id: "shifts",
        question: "How many shifts of a Caesar cipher change the message, so are worth trying?",
        options: ["13", "25", "26", "Too many to try"],
        answer: 1,
        why: "Shift 0 and shift 26 leave the message as it was. That leaves the 25 shifts 1 to 25.",
      },
      {
        id: "brute",
        question: "Why does brute force break a Caesar cipher in seconds?",
        options: [
          "Computers are faster than Caesar was",
          "There are only 25 keys, so trying them all is quick and exactly one reads as English",
          "The key is printed on the message",
          "Every message has the same key",
        ],
        answer: 1,
        why: "Speed hardly matters. With so few keys even a person with a pencil can try them all.",
      },
      {
        id: "wrap",
        question: "With a shift of 3, what does the letter X become?",
        options: ["A", "Z", "B", "There is no such letter"],
        answer: 0,
        why: "X, Y, Z are 23, 24, 25. Adding 3 gives 26, which wraps round to 0, the letter A.",
      },
    ],
  },
  {
    id: "how",
    title: "How it works",
    promise: "See why counting letters breaks a substitution cipher, why Vigenère flattens the counts, and how the key length shows.",
    minutes: 14,
    learned: [
      "Letters are numbers from 0 to 25, and taking the remainder after dividing by 26 makes them wrap.",
      "A substitution cipher has 26! keys, far too many to try, but each letter keeps its count, so counting breaks it.",
      "Vigenère is several Caesar ciphers in turn. It flattens the counts, but every n-th letter is still one Caesar.",
      "The index of coincidence or repeated pieces show the key length n. Then each of the n columns is cracked like a Caesar.",
    ],
    review: [
      {
        id: "counts",
        question: "A substitution cipher has 26! keys. Why does it still fall?",
        options: [
          "26! is a small number",
          "Each letter is always replaced by the same letter, so the counts of the language survive",
          "The key is always shorter than the message",
          "Attackers try every key",
        ],
        answer: 1,
        why: "The tallest bar is still the tallest bar, only under a new name. Counting needs no key search.",
      },
      {
        id: "flat",
        question: "Why does Vigenère make the letter counts flatter than a Caesar cipher?",
        options: [
          "It adds extra letters",
          "The same plain letter becomes different cipher letters depending on where it is, so the peaks are spread out",
          "It uses a longer alphabet",
          "It sorts the letters",
        ],
        answer: 1,
        why: "E is locked by R in one place and by V in another. Its count is shared among several cipher letters.",
      },
      {
        id: "length",
        question: "You guess a key length of 5 and the average coincidence index of the 5 columns is high (about 0.067). What does that tell you?",
        options: [
          "Each of the 5 columns was locked with a single shift, so the true key length is 5 (or 1)",
          "The text is random",
          "The key is RIVER",
          "The message has 5 words",
        ],
        answer: 0,
        why: "A high value means each column was locked with one shift, so it looks like English. That happens when the length you guessed is the true one or a multiple of it. 5 is a multiple only of 1 and 5, so check length 1, then take 5.",
      },
      {
        id: "e",
        question: "In a Caesar-locked English text of a few hundred letters, the tallest cipher letter is probably which plain letter?",
        options: ["Q", "E", "A space", "Z"],
        answer: 1,
        why: "E is the most common English letter, about 12.7 in a hundred (Lewand). The tallest bar is E moved by the shift.",
      },
    ],
  },
  {
    id: "build",
    title: "Build it",
    promise: "Write a Caesar and a Vigenère cipher, and the counting that cracks them, one small function at a time.",
    minutes: 15,
    learned: [
      "You wrote: shift one letter, a Caesar cipher that leaves spaces alone, a letter counter, a score against English, a Caesar cracker, Vigenère both ways, and the column split.",
      "The key advances only on letters, never on spaces.",
      "Negative shifts need care in languages where the remainder keeps its minus sign.",
      "These ciphers are for learning. Never use them to protect anything.",
    ],
    review: [
      {
        id: "key-advance",
        question: "Your Vigenère output is right until the first space, then wrong. What is the likely bug?",
        options: [
          "The key advances on spaces as well as letters",
          "The alphabet has 27 letters",
          "The shift is too big",
          "The message is too long",
        ],
        answer: 0,
        why: "The key must line up with the letters. If a space uses up a key letter, every later letter gets the wrong shift.",
      },
      {
        id: "negative",
        question: "In TypeScript, (1 - 3) % 26 gives what, and why does it matter for decrypting?",
        options: ["-2, so a negative remainder breaks the wrap unless you add 26", "24", "2", "26"],
        answer: 0,
        why: "JavaScript keeps the sign of the first number. Add 26 and take % 26 again to land in 0 to 25.",
      },
      {
        id: "ties",
        question: "In crackCaesar you use > and not >= when keeping the best score. Why?",
        options: [
          "It is faster",
          "On a tie the lower shift stays, so the answer is the same every run",
          "It avoids dividing by zero",
          "It counts more letters",
        ],
        answer: 1,
        why: "With >=, a later shift of equal score would replace the earlier one. Either rule works, but picking one makes the result predictable.",
      },
    ],
  },
  {
    id: "expert",
    title: "Use it and break it",
    promise: "Crack a Vigenère message yourself, learn what it needs, and carry the lessons over to modern ciphers.",
    minutes: 14,
    learned: [
      "The crack needs only the ciphertext: the key length from the coincidence index, then each column as a Caesar.",
      "It needs enough text. For a 5-letter key it worked about half the time at 100 letters, nine times in ten at 200, and every time at 300 in our test.",
      "A big key space is necessary but not enough. A cipher whose output keeps the pattern of the message can be broken by counting.",
      "Keep the method public and only the key secret (Kerckhoffs). ROT13 is not protection. Never use these ciphers for real secrets.",
    ],
    review: [
      {
        id: "enough",
        question: "Why does a Vigenère crack get unreliable on a short message?",
        options: [
          "The key gets longer",
          "Each column has only a few letters, so its counts are too noisy to show the shift",
          "Short messages use a different alphabet",
          "Counting never works",
        ],
        answer: 1,
        why: "With a 5-letter key and 50 letters each column has 10 letters. Ten letters do not make a reliable bar chart.",
      },
      {
        id: "kerckhoffs",
        question: "What does Kerckhoffs's principle say?",
        options: [
          "Keep the algorithm secret as well as the key",
          "A cipher should stay safe when everything except the key is public",
          "Keys must be at least 26 letters",
          "Never publish ciphertext",
        ],
        answer: 1,
        why: "Secrets leak. A design that survives its method being known, with only a small key secret, is safer and easier to replace after a leak.",
      },
      {
        id: "rot13",
        question: "Is ROT13 a way to protect a password?",
        options: ["Yes, it is a strong cipher", "No, it is a Caesar shift of 13 with no key, so anyone can undo it", "Yes, if applied twice", "Only for short passwords"],
        answer: 1,
        why: "ROT13 has no secret. It hides text from a casual glance, and that is all.",
      },
      {
        id: "known",
        question: "You know the message starts with MEET and the ciphertext starts DMZX. What does Vigenère give away?",
        options: [
          "Nothing, Vigenère is secure",
          "Each ciphertext letter minus its plaintext letter is a key letter, so R, I, V, E appear",
          "Only the key length",
          "Only the last letter",
        ],
        answer: 1,
        why: "D minus M is 17 (R), M minus E is 8 (I), Z minus E is 21 (V), X minus T is 4 (E). That is how known plaintext attacks work.",
      },
    ],
  },
]

export const meta: LessonMeta = {
  langs,
  code: ["vigenere", "crack"],
  exercises: ["shift-letter", "caesar", "count-letters", "score-shift", "crack-caesar", "vigenere", "columns"],
  levels,
  glossary,
  references,
}
