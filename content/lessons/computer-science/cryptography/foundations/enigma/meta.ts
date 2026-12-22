import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  polyalphabetic: { term: "Polyalphabetic cipher", definition: "A cipher that uses more than one substitution alphabet, so the same plain letter can come out as different cipher letters. Vigenère does it with a repeating keyword. Enigma changes the alphabet at every key press." },
  rotor: { term: "Rotor", definition: "A wheel with 26 contacts on each face, joined by 26 wires in a scrambled order. A signal that enters at one contact leaves at another. Turning the wheel changes which letter meets which wire." },
  reflector: { term: "Reflector", definition: "A fixed disc at the end of the rotors that joins the 26 letters in 13 pairs. It sends the signal back through the rotors on a different wire, and it never joins a letter to itself." },
  plugboard: { term: "Plugboard", definition: "A panel at the front of the military Enigma. Each cable swaps two letters, both on the way in and on the way out. Ten cables was the usual number." },
  notch: { term: "Notch", definition: "A ring on a rotor with a notch at one letter. When the rotor shows that letter, a pawl can catch the notch and carry the rotor to its left forward by one step." },
  doublestep: { term: "Double step", definition: "The quirk of the stepping: when the middle rotor sits on its notch, it steps on the next key press even though the right rotor is not on its notch, and takes the left rotor with it. So the middle rotor moves on two key presses in a row." },
  window: { term: "Window", definition: "The three letters visible on top of the machine, one per rotor. They tell you how far each rotor has turned. Setting the starting window is part of the key." },
  involution: { term: "Self-reciprocal", definition: "A substitution that undoes itself: if it turns A into Q, it turns Q into A. Applying it twice gives back the start. Enigma, at any one setting, is self-reciprocal, so one machine both encrypts and decrypts." },
  crib: { term: "Crib", definition: "A guess at a piece of the plaintext, such as a word every weather report starts with. A crib is slid along the ciphertext to find where it could sit." },
  keyspace: { term: "Key space", definition: "The number of different keys a system has. Enigma's was about 1.6 × 10²⁰, or 67 bits. A large key space does not make a cipher strong if the cipher has a shortcut." },
  kerckhoffs: { term: "Kerckhoffs's principle", definition: "A cryptosystem should stay secure even if everything about it except the key is public. Auguste Kerckhoffs wrote it in 1883. Claude Shannon put it as: the enemy knows the system." },
  bombe: { term: "Bombe", definition: "The electromechanical machines Alan Turing and others designed at Bletchley Park to find Enigma settings from a crib. The Polish Cipher Bureau had built an earlier machine, the bomba, in 1938." },
}

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Explain how a rotor machine gives every letter its own cipher, why one setting both encrypts and decrypts, and why no letter can map to itself.",
    minutes: 12,
    learned: [
      "A Caesar cipher uses one substitution for the whole message. Enigma changes the substitution at every key press.",
      "The rotors turn like an odometer, so the substitution repeats only after 16,900 key presses.",
      "The reflector makes the machine self-reciprocal: the same setting encrypts and decrypts.",
      "The same reflector means a letter can never be encrypted as itself.",
    ],
    review: [
      {
        id: "idea-1",
        question: "You type HELLO into a machine and the lamps show a five-letter ciphertext. How do you get HELLO back?",
        options: ["Build a second machine with the wiring reversed", "Type the ciphertext into the same machine, set to the same starting window", "Type the ciphertext backwards"],
        answer: 1,
        why: "The reflector makes every setting its own undo: if a key lights Q, then Q at the same window lights that key. So the same machine, reset to the same start, turns the ciphertext back into the message.",
      },
      {
        id: "idea-2",
        question: "Why can a letter never light for itself?",
        options: ["The operators were told to skip such letters", "The reflector joins each letter to a different letter, so the signal comes back on a different wire than it went in on", "The rotors have no wire from a key to its own lamp"],
        answer: 1,
        why: "The signal passes the same rotors in both directions. To arrive at the lamp of the key you pressed, it would have to leave the reflector on the wire it came in on, and the reflector never does that.",
      },
      {
        id: "idea-3",
        question: "What changes inside the machine between one key press and the next?",
        options: ["The wiring inside every rotor", "How far the rotors have turned, so the substitution is different", "The plugboard cables"],
        answer: 1,
        why: "The wires are fixed. The right rotor turns one step before every lamp, and now and then it carries the next rotor with it. The same wires, turned differently, make a different substitution.",
      },
    ],
  },
  {
    id: "how",
    title: "How it works",
    promise: "Follow a letter through the plugboard, three rotors and the reflector, predict how the rotors step, and count the settings of the key.",
    minutes: 13,
    learned: [
      "A turned rotor reads the wire at position letter + turn, then shifts the answer back by the turn.",
      "The signal goes right to left through the rotors, hits the reflector, and comes back left to right.",
      "The right rotor steps every press, the middle one when the right is on its notch, and the double step makes the middle one also step on its own notch.",
      "The plugboard swaps letters at both ends. Ten cables have about 1.5 × 10¹⁴ settings, far more than the rotor order and windows together, about a million.",
    ],
    review: [
      {
        id: "how-1",
        question: "Rotors I, II and III show AEW. You press a key. What do the windows show before the lamp lights?",
        options: ["AEX", "AFX", "BFX"],
        answer: 2,
        why: "The middle rotor E is on its own notch, so it steps to F and takes the left rotor to B. The right rotor steps from W to X. That is the double step: the middle rotor moved on this press and on the one before.",
      },
      {
        id: "how-2",
        question: "Which part of the Enigma key has the most possibilities?",
        options: ["Choosing and ordering three rotors out of five (60 ways)", "The three starting window letters (17,576 ways)", "Ten plugboard cables (about 150 trillion ways)"],
        answer: 2,
        why: "The rotor choices and windows together give 60 × 17,576 = 1,054,560. Ten cables give 150,738,274,937,250, which is about 143 million times as many.",
      },
      {
        id: "how-3",
        question: "A plugboard cable joins A and M. You press A. Where does the signal go first?",
        options: ["Straight into the right rotor as A", "Into the right rotor as M", "To the reflector"],
        answer: 1,
        why: "The cable swaps the two letters before the signal reaches the rotors, and swaps again after it leaves them. The plugboard is its own undo, so the machine still decrypts with the same setting.",
      },
    ],
  },
  {
    id: "build",
    title: "Build it",
    promise: "Write the rotor pass, the stepping, a key press and a whole message in code, and check it against a published result.",
    minutes: 13,
    learned: [
      "Four small functions are the whole machine: one pass through a rotor, the step, one key press and the message loop.",
      "The rotors must step before the lamp lights, not after.",
      "The way back through a rotor reads its wiring in reverse: find which wire ends at this letter.",
      "A published result (AAAAA gives BDZGO) catches the common mistakes before anything else does.",
    ],
    review: [
      {
        id: "build-1",
        question: "In the message loop, you press the first key with the rotors at AAA and they do not move until after the lamp. What goes wrong?",
        options: ["Nothing, the cipher is the same", "Every lamp is one position behind, so AAAAA no longer gives BDZGO", "The machine cannot decrypt"],
        answer: 1,
        why: "The rotors turn before the lamp lights, so the first letter is encrypted at AAB. Stepping afterwards gives the output for the previous window. It would still decrypt with the same mistake, which is why only a published result shows it.",
      },
      {
        id: "build-2",
        question: "How does the way back through a rotor find its letter?",
        options: ["It reads the wiring string at the letter, the same as on the way in", "It finds the position in the wiring string where the letter is, the opposite lookup", "It reverses the wiring string and reads that"],
        answer: 1,
        why: "On the way in you read the wire at a position. On the way back the current runs the other way, so you look for the position whose wire ends at this letter. That is wiring.indexOf(letter). Reversing the whole string would give a different thing.",
      },
      {
        id: "build-3",
        question: "You encrypt HELLOWORLD with the starting window AAA and then type the result back with the window at AAA again. What must be true for it to work?",
        options: ["The rotors step the same way both times", "The plugboard must be empty", "The second machine needs a different reflector"],
        answer: 0,
        why: "Decrypting is encrypting again from the same start. It works with a plugboard too. What it needs is the same rotors, the same reflector, the same start, and the same stepping.",
      },
    ],
  },
  {
    id: "expert",
    title: "Expert",
    promise: "Use a crib to rule out places where a guess cannot sit, tell how Poland and Bletchley Park broke the machine, and say what its design teaches about modern ciphers.",
    minutes: 13,
    learned: [
      "Because no letter becomes itself, any offset where a crib meets the same letter is impossible.",
      "Poland broke Enigma in 1932 from the way the message key was sent, not by trying keys. Bletchley's bombes used cribs.",
      "A large key space is not security: Enigma had 67 bits and fell to structure and operator habits.",
      "Kerckhoffs's principle: assume the enemy has the machine, so the only secret should be the key.",
    ],
    review: [
      {
        id: "expert-1",
        question: "A 5-letter crib sits above the ciphertext at some offset, and the third crib letter equals the ciphertext letter under it. What do you conclude?",
        options: ["The guess is right at that offset", "The guess cannot sit at that offset", "Nothing: letters can match by chance"],
        answer: 1,
        why: "No letter is ever encrypted as itself, so a crib letter and a ciphertext letter at the same place can never be the same. One match rules the offset out for good.",
      },
      {
        id: "expert-2",
        question: "All five crib letters differ from the ciphertext letters below them. What do you know?",
        options: ["The crib is correct at that offset", "The offset is possible, but not confirmed", "The offset is impossible"],
        answer: 1,
        why: "The test can only rule offsets out. For a 13-letter crib about 60 in 100 offsets survive by chance alone, so a survivor needs more checking.",
      },
      {
        id: "expert-3",
        question: "Which of these did the Polish Cipher Bureau exploit in 1932?",
        options: ["The message key was sent twice at the start of every message", "The plugboard had only two cables", "Every operator used the same rotor order"],
        answer: 0,
        why: "Sending the message key twice gave links between the letters of the indicator, from which Rejewski could work out permutations without knowing the wiring or the plugboard.",
      },
      {
        id: "expert-4",
        question: "Which statement about Enigma and Kerckhoffs's principle is right?",
        options: ["Enigma kept its wiring secret, so it followed the principle", "A secure system should survive the enemy owning the machine, which Enigma could not", "The principle says to keep the algorithm secret as well as the key"],
        answer: 1,
        why: "Enigma was only safe while its wiring and its habits stayed secret, and both leaked. Modern designs publish the algorithm and keep only the key secret.",
      },
    ],
  },
]

const references: Reference[] = [
  { title: "Enigma rotor details (Wikipedia)", href: "https://en.wikipedia.org/wiki/Enigma_rotor_details", note: "The five Enigma I wirings, notch letters, reflector B, the double-step example and the test vectors AAAAA gives BDZGO and EWTYX." },
  { title: "Enigma machine (Wikipedia)", href: "https://en.wikipedia.org/wiki/Enigma_machine", note: "Key-space numbers (60, 17,576, 150,738,274,937,250 and their product) and the no-self-encipherment flaw." },
  { title: "Cryptanalysis of the Enigma (Wikipedia)", href: "https://en.wikipedia.org/wiki/Cryptanalysis_of_the_Enigma", note: "Rejewski's method of 1932, the bomba, Zygalski sheets, Turing's bombe and operator failures." },
  { title: "Crypto Museum: how the Enigma works", href: "https://www.cryptomuseum.com/crypto/enigma/working.htm", note: "Stepping with the double step, the reflector and the plugboard." },
  { title: "Kerckhoffs's principle (Wikipedia)", href: "https://en.wikipedia.org/wiki/Kerckhoffs%27s_principle", note: "The principle as Kerckhoffs wrote it in La cryptographie militaire, 1883, and Shannon's wording." },
]

export const meta: LessonMeta = {
  langs,
  code: ["enigma-machine"],
  exercises: ["through-rotor", "step-rotors", "press-key", "encrypt-message", "plugboard-count", "crib-offsets"],
  levels,
  glossary,
  references,
}
