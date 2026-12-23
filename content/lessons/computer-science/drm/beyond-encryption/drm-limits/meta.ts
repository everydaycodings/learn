import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  cdm: { term: "CDM (content decryption module)", definition: "The part of a device that holds the keys, unlocks licenses and decrypts the film. The player hands it the encrypted picture and gets nothing readable back. It can be software, or software running inside protected hardware." },
  analoghole: { term: "Analog hole", definition: "The gap that stays open whatever is done to the key. To be watched, a film must leave the device as light from a screen and sound from a speaker, and light and sound can be recorded by a camera and a microphone." },
  persistent: { term: "Persistent (offline) license", definition: "A license the device stores, so a film can play with no network. It plays until its own end day. If it has no end day, it plays for as long as the device keeps it." },
  circumvention: { term: "Circumvention", definition: "Getting around a technical measure that controls access to a work or copying of it. The laws in this lesson make some acts of circumvention, and the making or selling of tools for it, illegal. This lesson does not say how it is done." },
  triennial: { term: "Triennial rulemaking", definition: "In the United States, a review every three years in which the Copyright Office hears requests and recommends temporary exemptions from the rule against circumvention. The Librarian of Congress then decides." },
  hdcp: { term: "HDCP", definition: "High-bandwidth Digital Content Protection: encryption of the link between a device and a screen, so that what travels down the cable is not plain picture. A service can ask for it before sending high definition." },
  watermark: { term: "Forensic watermark", definition: "A mark hidden in the picture that differs for each viewing session, so a leaked copy can be traced to an account. It does not stop copying. The lesson before this one builds it." },
  window: { term: "Sales window", definition: "The stretch of days after a release in which most of a title's income comes. In this lesson it is 90 days, a made-up number." },
}

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Say in your own words what DRM can and cannot do, and what happens to a purchase when the store's license server closes.",
    minutes: 12,
    learned: [
      "DRM keeps a key on a device its owner controls, so it can raise the cost of copying but not forbid it.",
      "A purchase that needs a license depends on a server: when the server closes, a stream stops, an offline copy stops when its license ends, and a file with no DRM keeps playing.",
      "The analog hole stays open: a camera copies the picture with no key.",
    ],
    review: [
      { id: "q1", question: "A store closes its license server on day 100. Alice has a streamed film and an offline copy whose license has no end date, fetched on day 60. What happens on day 130?", options: ["Both stop: nothing plays without the server", "The stream stops and the offline copy still plays on that device", "Both still play for 30 days"], answer: 1, why: "A stream asks the server on every play, so it stops on day 100. An offline license is stored on the device and the CDM checks it alone, so with no end date it keeps working there. It cannot be moved to a new device, because only a server can issue licenses." },
      { id: "q2", question: "Why does the DRM-free file play on day 130?", options: ["It has a stronger key", "It does not need a license, so there is nothing a server could stop", "It is stored at a higher quality"], answer: 1, why: "It is not encrypted for a license. Nothing has to ask a server before it plays." },
      { id: "q3", question: "Why can a camera pointed at the screen copy a film that no key unlocks?", options: ["Because the key leaks through the screen", "Because the picture and sound must leave the device as light and sound to be watched", "Because cameras can decrypt video"], answer: 1, why: "A viewer has to see the film, so the film has to be shown. Light and sound can be recorded without any key. That is the analog hole." },
    ],
  },
  {
    id: "how",
    title: "How it works",
    promise: "Follow why one break reaches every viewer, why DRM aims for delay and cost, and read what each defence in the course stops.",
    minutes: 13,
    learned: [
      "The key is on the viewer's side of the system, and everything done there is robustness, not secrecy.",
      "One key covers a title and quality for every viewer, so one broken device can release it for all.",
      "DRM is judged on delay, cost and tracing, not on whether it can be broken.",
      "Honest viewers pay too: devices that cannot play, purchases tied to a store, and tools that get in the way of accessibility and preservation.",
    ],
    review: [
      { id: "q1", question: "A title has a sales window of 90 days and its first public break comes on day 20. How many days of the window did the DRM cover?", options: ["20", "70", "90"], answer: 0, why: "Days 0 to 19 passed before the break. The break came on day 20, so 20 days were covered, and the other 70 were not." },
      { id: "q2", question: "Why does one broken device matter to the whole audience?", options: ["The service uses the same key for every viewer of a title and quality", "A broken device breaks every other device's hardware", "The license server stops working"], answer: 0, why: "The service encrypts once and sells one content key per title and quality. A device that gives up that key gives it up for everyone." },
      { id: "q3", question: "In the threat table, which defence helps against a camera?", options: ["Encryption of the files", "HDCP on the cable", "Only the forensic watermark, and only by tracing a copy if the mark survives the recording"], answer: 2, why: "The camera sees the picture after every technical step is over, so nothing can stop it. A mark in the picture may let the service find which session it came from." },
      { id: "q4", question: "Revoking a broken device on day 50 does what?", options: ["Recalls every license it holds", "Stops new licenses for it, but licenses already issued stay valid until their end", "Deletes the film from the device"], answer: 1, why: "The license servers lesson showed that an issued license cannot be taken back, because the CDM checks it alone. Revoking limits what the device can do next." },
    ],
  },
  {
    id: "build",
    title: "Build it",
    promise: "Write the rule that decides which purchases still play after a store closes, and run it in five languages.",
    minutes: 14,
    learned: [
      "Whether a purchase plays after the shutdown is decided by three numbers: the shutdown day, the last day the device asked the server, and how long one license lasts.",
      "A stored license that would have ended before the shutdown was renewed in time, so the later of the two days wins.",
      "A model of this size leaves out most of what real stores do, and says so.",
    ],
    review: [
      { id: "q1", question: "A stored license lasts 30 days and was last renewed on day 95. The server closes on day 100. When does it stop?", options: ["Day 100", "Day 125", "Day 130"], answer: 1, why: "95 + 30 = 125. It plays on day 124 and not on day 125, because the end day is the first day it does not play." },
      { id: "q2", question: "A stored license lasts 30 days and was last renewed on day 60. The server closes on day 100. When does it stop?", options: ["Day 90", "Day 100", "Day 130"], answer: 1, why: "It would have ended on day 90, but while the server answered the player could renew it on any day. Once the server closes, nothing renews it, so it stops on day 100." },
      { id: "q3", question: "Why does the new phone, first opened on day 110, not play?", options: ["Its license ended", "It never got a license and the only thing that issues one is closed", "The film is too big for it"], answer: 1, why: "A stored license lives on the device that fetched it. A device that never fetched one has nothing to play from, and nobody is left to issue one." },
    ],
  },
  {
    id: "expert",
    title: "Use it and break it",
    promise: "Read the law and the history without hype, weigh the case for and against DRM, and test the claim that a defence can stand alone.",
    minutes: 14,
    learned: [
      "Anti-circumvention law makes the act, and often the tools, illegal on top of the technology. It has exemptions that are narrow and reviewed.",
      "Services have dropped DRM where the seller could: some music, some e-books, a store of games. Services keep it where licensing deals ask for it.",
      "Taking away any one defence leaves a gap, and nothing in the list stops a camera.",
    ],
    review: [
      { id: "q1", question: "Under US section 1201, who decides which exemptions to the rule against circumvention are in force, and how often?", options: ["The Librarian of Congress, on the Register of Copyrights' recommendation, every three years", "Each film studio, every year", "A court, case by case, with no list"], answer: 0, why: "Section 1201(a)(1)(C) sets the three-year review. The result is a list of classes of work and use, such as screen readers for e-books." },
      { id: "q2", question: "Which is a fair summary of EU Directive 2001/29/EC Article 6(1)?", options: ["Member States must give adequate legal protection against circumvention of effective technological measures, done knowing or with reasonable grounds to know", "Every device must be able to play every file", "DRM is banned in the EU"], answer: 0, why: "That is the article's own wording in short. Article 6(4) then asks Member States to make sure some exceptions can still be used, with a carve-out for on-demand services offered on agreed contract terms." },
      { id: "q3", question: "In the threat lab you switch off only the forensic watermark. What happens against a camera?", options: ["It is still stopped", "Nothing in the list helps any more", "It is made harder, not stopped"], answer: 1, why: "The watermark was the only defence in the table with any effect on a camera, and its effect was to trace a copy, not to stop it." },
      { id: "q4", question: "Which statement is supported by what Apple published in 2009?", options: ["Apple dropped DRM from its music because piracy stopped", "In January 2009 Apple said that 8 of its 10 million songs were DRM-free that day and the rest would follow by the end of March", "Apple dropped DRM from its video store"], answer: 1, why: "That is what the press release says. It does not claim anything about piracy, and it is about songs." },
    ],
  },
]

const references: Reference[] = [
  { title: "17 U.S. Code section 1201: Circumvention of copyright protection systems", href: "https://www.law.cornell.edu/uscode/text/17/1201", note: "The text of (a)(1)(A), (a)(1)(C), (a)(2) and (c)(1) quoted in the lesson." },
  { title: "U.S. Copyright Office: Section 1201 rulemakings", href: "https://www.copyright.gov/1201/", note: "The 2024 final rule, published 28 October 2024, and the tenth proceeding under way. The class list is in 37 CFR 201.40." },
  { title: "Directive 2001/29/EC (Copyright in the information society), Article 6", href: "https://www.wipo.int/wipolex/en/text/126976", note: "Paragraphs 1, 3 and 4 as quoted. WIPO Lex copy of the directive." },
  { title: "Apple, Changes Coming to the iTunes Store (6 January 2009)", href: "https://www.apple.com/newsroom/2009/01/06Changes-Coming-to-the-iTunes-Store", note: "Eight million of ten million songs in iTunes Plus, the rest by the end of March." },
  { title: "MovieLabs Specification for Enhanced Content Protection, version 1.3 (December 2020)", href: "https://movielabs.com/ngvideo/MovieLabs_ECP_Spec_v1.3.pdf", note: "Says each studio decides which practices are required before it distributes its content, including Ultra HD." },
]

export const meta: LessonMeta = { langs, code: ["shutdown"], exercises: ["plays-on", "first-dark", "protected-days", "strongest-effect"], levels, glossary, references }
