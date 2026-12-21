import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  steganalysis: { term: "Steganalysis", definition: "Looking at a picture, or any carrier, to decide whether something is hidden in it. The opposite craft to steganography." },
  detector: { term: "Detector", definition: "A program that takes a picture and gives back a score, and an alarm when the score passes a line chosen in advance." },
  falsepositive: { term: "False positive", definition: "An alarm on a picture that has nothing hidden. Also called a false alarm." },
  falsenegative: { term: "False negative", definition: "No alarm on a picture that does have something hidden. A miss." },
  xor: { term: "XOR", definition: "Takes two bits and gives 1 when they differ and 0 when they are the same. Written ^ in most languages." },
  histogram: { term: "Histogram", definition: "A count of how many times each value occurs. For colour values 0 to 255 it is a list of 256 counts." },
  pair: { term: "Pair of values", definition: "Two values that differ only in their last bit: 2k and 2k+1, such as 80 and 81. Hiding by replacing last bits moves values within their pair and nowhere else." },
  chisquare: { term: "Chi-square statistic", definition: "A number that adds up how far counts are from the counts expected, each difference squared and divided by the expected count. Zero means a perfect match; big means a poor one." },
  pvalue: { term: "p", definition: "Here, the chance that a chi-square number with the given degrees of freedom is at least as big as the one measured. Near 1: the pairs are as level as hiding leaves them. Near 0: clearly unequal." },
  df: { term: "Degrees of freedom", definition: "How many numbers in a sum can vary freely. For the pairs test it is the number of pairs used, minus one." },
  rs: { term: "RS analysis", definition: "A detector that flips last bits in small groups of neighbouring values and counts how many groups get rougher (R) and smoother (S). Hiding changes those counts in a known way, which gives an estimate of how much is hidden." },
  matching: { term: "LSB matching", definition: "Hiding that, when a value's last bit is wrong, adds 1 or subtracts 1 instead of replacing the bit. The last bit is right afterwards, but the value may leave its pair." },
  adaptive: { term: "Adaptive hiding", definition: "Hiding that gives every place in the picture a cost and puts the changes where they cost least, usually in busy, noisy areas, instead of using places in order or at random." },
  sqrtlaw: { term: "Square root law", definition: "A result about hiding: for a detector to stay equally unsure, the amount hidden can grow only as the square root of the size of the cover, not in proportion to it." },
  baserate: { term: "Base rate", definition: "How common the thing you look for is among everything you look at. When it is rare, most alarms are false even for a good detector." },
  cover: { term: "Cover", definition: "The ordinary picture a message is hidden in." },
  payload: { term: "Payload", definition: "The secret that is hidden." },
  lsb: { term: "LSB (least significant bit)", definition: "The last bit of a number, the one worth 1. Changing it moves the number by 1 at most." },
}

const references: Reference[] = [
  {
    title: "A. Westfeld and A. Pfitzmann, Attacks on Steganographic Systems, Information Hiding 1999 (LNCS 1768)",
    href: "https://users.ece.cmu.edu/%7Eadrian/487-s06/westfeld-pfitzmann-ihw99.pdf",
    note: "The pairs-of-values chi-square attack on last-bit replacement, applied to growing parts of the picture.",
  },
  {
    title: "J. Fridrich, M. Goljan and R. Du, Detecting LSB Steganography in Color and Gray-Scale Images, IEEE Multimedia, 2001",
    href: "https://www.cs.uaf.edu/2015/spring/cs463/lecture/04_06_stego/stego_detection_2001.pdf",
    note: "RS analysis, and the earlier raw quick pairs test for colour pictures.",
  },
  {
    title: "NIST/SEMATECH e-Handbook of Statistical Methods, upper critical values of the chi-square distribution",
    href: "https://www.itl.nist.gov/div898/handbook/eda/section3/eda3674.htm",
    note: "The published values the lesson's p-value code is checked against (for example 3.841 at one degree of freedom for 0.05).",
  },
  {
    title: "A. D. Ker, T. Pevný, J. Kodovský and J. Fridrich, The Square Root Law of Steganographic Capacity, ACM Multimedia and Security Workshop 2008",
    href: "https://researchconnect.suny.edu/en/publications/the-square-root-law-of-steganographic-capacity/",
    note: "Under the right conditions the capacity of one cover is proportional to the square root of its size; the paper measures it with four detectors.",
  },
  {
    title: "V. Holub, J. Fridrich and T. Denemark, Universal distortion function for steganography in an arbitrary domain, EURASIP Journal on Information Security, 2014",
    href: "https://doi.org/10.1186/1687-417X-2014-1",
    note: "S-UNIWARD, and a description of how it relates to HUGO and WOW, the adaptive schemes named in this lesson.",
  },
]

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Say what a detector is, why it can be wrong in two ways, and find the message in a picture by looking at it the right way.",
    minutes: 12,
    learned: [
      "Steganalysis is deciding, for a picture, whether something is hidden in it. The program that decides is a detector.",
      "A detector can be wrong two ways: a false positive (alarm on a clean picture) and a false negative (a miss). Moving its line trades one for the other.",
      "To the eye, last-bit hiding is invisible. Drawn another way, such as where the last bits of red and green differ, the message of our picture shows.",
      "That works because our picture has a rule that hiding breaks. A detector is only as good as what it knows about clean pictures.",
    ],
    review: [
      {
        id: "meaning",
        question: "What does a steganalysis detector do?",
        options: ["Decodes the hidden message", "Decides whether a picture has something hidden in it", "Encrypts the picture", "Makes the picture smaller"],
        answer: 1,
        why: "A detector answers only yes or no, with a score. Reading the message needs the method and, often, a key.",
      },
      {
        id: "false-positive",
        question: "A detector raises an alarm on a picture that has nothing hidden. What is that called?",
        options: ["A false negative", "A false positive", "A payload", "A cover"],
        answer: 1,
        why: "An alarm that should not have happened is a false positive. A miss, where there is something and no alarm, is a false negative.",
      },
      {
        id: "line",
        question: "You lower the score at which a detector raises its alarm. What happens?",
        options: [
          "More hidden messages are caught and more clean pictures are flagged",
          "Fewer clean pictures are flagged and fewer messages are caught",
          "Nothing, the line does not matter",
          "It always becomes more accurate",
        ],
        answer: 0,
        why: "A lower line lets more scores through. That catches more hidden messages and also flags more clean pictures. No line gets both right when the scores of the two overlap.",
      },
      {
        id: "why-view",
        question: "Why did the red-against-green view show the message when the lowest bit of red alone did not?",
        options: [
          "Red is a special colour",
          "In our picture the last bits of red and green always follow a rule, and hiding breaks it, while the last bit of red alone is noise either way",
          "The view adds new bits to the picture",
          "The message is stored in green",
        ],
        answer: 1,
        why: "All three colours of a pixel get the same noise, so the XOR of two last bits depends only on the scene. Hiding writes random bits into red and green separately, which breaks that.",
      },
    ],
  },
  {
    id: "how",
    title: "How it works",
    promise: "Follow the pairs-of-values attack: why hiding makes counts equal, what the chi-square number says, and how a scan finds the length.",
    minutes: 13,
    learned: [
      "A histogram counts each value. Values 2k and 2k+1 form a pair, and replacing last bits moves values only within their pair.",
      "Random bits make the two counts of every pair equal. The chi-square statistic and its p measure how level the pairs are.",
      "The test works when a clean picture has unequal pairs, as the quiet one does. On the lesson's noisy picture the clean pairs are already nearly level, so it says little.",
      "Running the test on growing windows finds where a message from the top ends. RS analysis estimates how much is hidden, even when it is spread out.",
      "Small payloads are hardest: 88 bits is under 2% of the picture's values.",
    ],
    review: [
      {
        id: "pair",
        question: "Which two values are a pair, in the sense of this lesson?",
        options: ["80 and 81", "81 and 82", "80 and 90", "80 and 255"],
        answer: 0,
        why: "A pair is 2k and 2k+1: values that differ only in the last bit. Replacing a last bit can turn 80 into 81 or back, and can never turn 81 into 82.",
      },
      {
        id: "equal",
        question: "In a pair of values, 28 values are 80 and none are 81. Random bits now replace the last bit of all 28. About what are the two counts afterwards?",
        options: ["28 and 0", "14 and 14, give or take chance", "0 and 28", "56 and 56"],
        answer: 1,
        why: "Each of the 28 values becomes 80 or 81 by a coin flip, so about half go each way. The total stays 28.",
      },
      {
        id: "p-high",
        question: "The pairs test gives p near 1 on a picture. What does that say?",
        options: [
          "The pairs are as level as hiding would leave them, which means hiding or a naturally level picture",
          "The picture is certainly clean",
          "The message is 1 byte long",
          "The test failed",
        ],
        answer: 0,
        why: "p near 1 only says the pairs are level. A message does that, and so does a picture whose pairs were level to begin with, as the lesson's noisy picture is.",
      },
      {
        id: "window",
        question: "Why test the first n values for several n, and not only the whole picture?",
        options: [
          "A message from the top makes the first part level and leaves the rest as it was, so the whole picture dilutes it, and the window where p drops shows the length",
          "Small pictures run faster",
          "The test only works on 16 values",
          "To use more memory",
        ],
        answer: 0,
        why: "A short message changes only the first part. Tested over everything, the untouched part hides it. Tested on a window that ends inside the message, the result is strong, and p falls once the window passes the end.",
      },
    ],
  },
  {
    id: "build",
    title: "Build it",
    promise: "Write the pieces of the detectors yourself, then read the full pairs test and RS analysis in five languages.",
    minutes: 15,
    learned: [
      "You wrote the red-green relation picture and counted isolated bits in it.",
      "You wrote the histogram, the mean of each pair and the pairs statistic, leaving out pairs that hardly occur.",
      "You wrote hiding by adding or subtracting 1, with its edge cases at 0 and 255.",
      "The full listings give p from the chi-square tail and an RS estimate, and print what each detector says for replacement and for matching.",
    ],
    review: [
      {
        id: "skip-small",
        question: "Why does the pairs statistic leave out pairs whose mean count is below 4?",
        options: [
          "A pair that hardly occurs gives a number that jumps about by chance and says nothing",
          "They are always equal",
          "Four is the number of colours",
          "To make the code shorter",
        ],
        answer: 0,
        why: "With tiny counts one value more or less changes the term a lot. The chi-square distribution is only a good model when the expected counts are not tiny.",
      },
      {
        id: "divide",
        question: "In the statistic, why divide each squared difference by the mean?",
        options: [
          "So a difference of 2 counts a lot when the mean is 4 and little when it is 400",
          "To make the sum smaller",
          "Because the mean is always 2",
          "To avoid negative numbers",
        ],
        answer: 0,
        why: "Squaring already avoids negatives. Dividing by the mean makes the term relative to the size of the counts.",
      },
      {
        id: "edge",
        question: "Hiding by +1 or -1 meets the value 0 and the bit 1. What must it do?",
        options: ["Subtract 1 to get -1", "Add 1 to get 1", "Leave it as 0", "Set it to 255"],
        answer: 1,
        why: "-1 is not a colour value. At 0 the only move is up, and at 255 the only move is down.",
      },
      {
        id: "isolated",
        question: "In a row of bits 0 0 1 0 0, which bits are isolated?",
        options: ["None", "The 1 in the middle", "The two 0s next to the 1", "All five"],
        answer: 1,
        why: "An isolated bit differs from both its left and right neighbour. The middle 1 does. The 0 next to it has a 0 on its other side, so it does not.",
      },
    ],
  },
  {
    id: "expert",
    title: "Use it and break it",
    promise: "Know what each detector can and cannot see, why +1 and -1 hiding and adaptive schemes are harder, and what a defender should conclude from an alarm.",
    minutes: 14,
    learned: [
      "Detection depends on payload size and on the cover. In the lab and the measured table, small payloads are missed and large ones caught, and the answer changes with the picture.",
      "Hiding by adding or subtracting 1 defeats the pairs test and RS analysis at most payloads, though other detectors catch it.",
      "Adaptive schemes such as HUGO, WOW and S-UNIWARD put changes where they cost least, and modern detectors are learned programs trained on many pictures.",
      "The square root law: the safe amount grows only as the square root of the cover size.",
      "When hidden pictures are rare, even a good detector gives mostly false alarms. An alarm is a reason to look, not proof.",
    ],
    review: [
      {
        id: "matching",
        question: "Why does the pairs test struggle against hiding by adding or subtracting 1?",
        options: [
          "A value that must change can move to the neighbouring pair, so the two counts of a pair are not forced to become equal",
          "It adds a key",
          "It changes the top bit",
          "It uses a different picture",
        ],
        answer: 0,
        why: "Replacement keeps every value inside its pair, so the counts level out. With +1 or -1, a value such as 80 that needs a 1 may become 81 or 79, and 79 is in another pair.",
      },
      {
        id: "sqrt",
        question: "A cover becomes 100 times larger. By the square root law, about how much more can be hidden at the same risk?",
        options: ["100 times", "10 times", "2 times", "The same"],
        answer: 1,
        why: "The square root of 100 is 10. The law is about growth: the safe payload grows as the square root of the cover size, under the conditions of its models.",
      },
      {
        id: "base-rate",
        question: "One picture in 10,000 carries a hidden message. A detector catches 95% of them and flags 1% of clean pictures. Of all alarms, about how many are real?",
        options: ["95%", "Under 1%", "50%", "99%"],
        answer: 1,
        why: "Among 10,000 pictures, about 0.95 real messages are caught and about 100 clean pictures are flagged. Real alarms are about 0.94% of all alarms.",
      },
      {
        id: "defender",
        question: "What is a fair conclusion from one alarm of a statistical detector on one picture?",
        options: [
          "The picture has a message",
          "It is worth a closer look, with other evidence, because alarms are often false when hiding is rare",
          "The message can be read",
          "Nothing at all",
        ],
        answer: 1,
        why: "The alarm changes the odds and does not settle them. The base rate decides how much.",
      },
    ],
  },
]

export const meta: LessonMeta = {
  langs,
  code: ["chisquare", "rsdetect"],
  exercises: ["relation-plane", "isolated-bits", "histogram", "pair-means", "pairs-statistic", "match-value"],
  levels,
  glossary,
  references,
}
