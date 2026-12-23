import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  factor: { term: "Factor", definition: "A kind of proof of identity: something you know (a password), something you have (a phone or key) or something you are (a fingerprint). Two-factor sign-in needs proof from two different kinds." },
  oob: { term: "Out-of-band code", definition: "A secret the server sends to alice through a second channel, such as a text message, a phone call or an email, and that she types back on the first. NIST SP 800-63B-4 calls the idea an out-of-band authenticator." },
  pstn: { term: "Phone network (PSTN)", definition: "The public switched telephone network: the ordinary carriers that carry calls and text messages. NIST SP 800-63B-4 allows codes sent over it only as a restricted authenticator." },
  restricted: { term: "Restricted authenticator", definition: "NIST's label for a method that is allowed only if the organisation accepts its risks, tells users about them and offers at least one unrestricted alternative. Today the only one is the phone network." },
  simswap: { term: "SIM swap", definition: "An attacker convinces the phone carrier to move alice's number to a SIM card the attacker holds. Texts and calls for her number then reach the attacker." },
  porting: { term: "Number porting", definition: "Moving a phone number from one carrier to another, which is a normal service. An attacker can abuse it to take the number the same way as a SIM swap." },
  ss7: { term: "SS7", definition: "The old signalling system carriers use to pass calls and texts to one another. OWASP lists interception through it as a reason SMS is restricted." },
  pumping: { term: "SMS pumping", definition: "Fraud against your bill: an attacker asks your site to text codes to numbers they control, and shares in the carrier fees. You pay for every text." },
  bombing: { term: "Prompt bombing (MFA fatigue)", definition: "An attacker who has alice's password signs in again and again, so her phone shows prompt after prompt, hoping she taps approve to make it stop." },
  matching: { term: "Number matching", definition: "The login screen shows a number, and alice must type it into the phone to approve. A bare tap does nothing, so she cannot approve a login she cannot see." },
  magiclink: { term: "Magic link", definition: "A link emailed to alice with a long random token in it. Opening it signs her in once. It is a one-time code that travels in the address." },
  bias: { term: "Modulo bias", definition: "When the number of random inputs is not a multiple of the number of outputs, some outputs get one more input than the others and so come up a little more often." },
  rejection: { term: "Rejection sampling", definition: "Throwing away random numbers that fall in the uneven leftover part of the range, and drawing again, so that every output is exactly equally likely." },
  hmac: { term: "HMAC", definition: "A keyed fingerprint: a hash that mixes in a secret key, so only someone holding the key can compute it. Used here to store codes so a stolen database cannot be used to try codes." },
  relay: { term: "Real-time relay", definition: "A phishing page that passes what alice types, or the number she sees, to the real site at once. Also called an adversary-in-the-middle proxy." },
  passkey: { term: "Passkey", definition: "A sign-in credential based on a key pair. The private key stays on the device and signs a challenge together with the site's name, so a fake site gets nothing the real site accepts." },
  ratelimit: { term: "Rate limit", definition: "A cap on how often something may happen, such as one text per 30 seconds or three per hour." },
}

const levels: LevelMeta[] = [
  {
    id: "idea", title: "The idea", promise: "Say how codes by text and push approvals work, how each is attacked, and why number matching helps against one attack only.", minutes: 12,
    learned: ["A text code is a secret sent to a phone number, so whoever controls the number gets it", "SIM swaps, number porting, network interception, malware and fake pages each reach the code", "Push approval is attacked by repetition: prompt bombing until alice taps yes", "Number matching makes a blind tap useless, but a live fake page can still show alice the number"],
    review: [
      { id: "q1", question: "A prompt arrives on alice's phone at 3 a.m. for a sign-in she did not start. What should she do?", options: ["Tap approve so it stops", "Deny it, report it, and change her password", "Ignore it, it will go away"], answer: 1, why: "A prompt she did not start means someone already has her password. Approving lets them in, and ignoring it leaves the password in their hands. Denying and reporting it, then changing the password, deals with the real problem." },
      { id: "q2", question: "Why does a text code not help if an attacker has done a SIM swap on alice's number?", options: ["The code is too short", "The text goes to the number, and the number now reaches the attacker's SIM", "SIM swaps delete the code"], answer: 1, why: "The server texts a number, not a person. The attacker's SIM now answers to that number, so the code arrives on the attacker's phone." },
      { id: "q3", question: "What does number matching change about a push prompt?", options: ["The prompt becomes longer", "Alice must type a number that is shown on the screen where the sign-in started", "The prompt is sent by text instead"], answer: 1, why: "Approving needs a number that only the person at the login screen can see. A tap on a prompt she did not start no longer works, because she does not have the number." },
    ],
  },
  {
    id: "how", title: "How it works", promise: "Follow a code from creation to check, and place each method on the NIST scale and against a fake page.", minutes: 12,
    learned: ["The server stores a keyed hash of the code, its expiry and the tries left, and sends the code through an SMS provider", "NIST SP 800-63B-4: at most 10 minutes, one use, a limit on failures, and restricted status for the phone network", "Email codes and magic links have the same shape, with the inbox as the factor", "None of these resist a live fake page, and a passkey does"],
    review: [
      { id: "q1", question: "NIST SP 800-63B-4 says an out-of-band authentication is invalid unless completed within how long?", options: ["1 minute", "10 minutes", "1 hour"], answer: 1, why: "The text says 'the authentication SHALL be considered invalid unless completed within 10 minutes'. This lesson uses 5 minutes, which is allowed." },
      { id: "q2", question: "Why is the code stored as a keyed hash and not a plain SHA-256 of the six digits?", options: ["A plain hash is too long", "There are only a million codes, so anyone with a stolen plain hash tries all of them in a moment", "SHA-256 cannot hash digits"], answer: 1, why: "Hashing six digits hides nothing if the attacker can hash all one million of them. With a key kept outside the database, a stolen record is not enough." },
      { id: "q3", question: "A fake page forwards alice's code to the real site 8 seconds after she types it. Does the five-minute expiry help?", options: ["Yes, the code is too old", "No, the code is still fresh and unused", "Only on Sundays"], answer: 1, why: "Expiry limits how long a stolen code lives, but a live relay uses it within seconds." },
      { id: "q4", question: "What does NIST SP 800-63B-4 say about email for out-of-band authentication?", options: ["It must not be used", "It is required at the lowest level", "It is fine if the code is short"], answer: 0, why: "It says 'Email SHALL NOT be used for out-of-band authentication', because email can be reached with only a password, intercepted or rerouted. A code sent to confirm an address or for recovery is a different job." },
    ],
  },
  {
    id: "build", title: "Build it", promise: "Write an unbiased six-digit code, the resend limits and the full check, with time and random bytes passed in.", minutes: 13,
    learned: ["A number from 3 bytes taken mod 1,000,000 favours the lowest 777,216 codes: 17 inputs against 16", "Four bytes with a cut-off at 4,294,000,000 give every code exactly the same number of inputs", "Refuse empty, used, expired and too many tries before comparing, and compare hashes", "NIST also wants a count of failures that a new code does not reset"],
    review: [
      { id: "q1", question: "A random byte is turned into a digit with byte % 10. Which digits come up more often, and by how many inputs?", options: ["Digits 6 to 9, by one input", "Digits 0 to 5, 26 inputs against 25", "None, all are equal"], answer: 1, why: "256 = 25 x 10 + 6. The six leftover bytes 250 to 255 land on digits 0 to 5, so those have 26 inputs and digits 6 to 9 have 25." },
      { id: "q2", question: "The tries check runs before the comparison. Why?", options: ["It is faster", "A locked code must not reveal whether a guess was right", "The comparison needs the tries"], answer: 1, why: "If the comparison ran first, a guess after the tries were used up would still be answered right or wrong, which lets an attacker keep testing guesses." },
      { id: "q3", question: "Alice asks for a new code after two wrong tries. What does NIST SP 800-63B-4 say about the failure count?", options: ["It resets, since the code is new", "Generating a new secret must not reset it", "It is deleted after an hour"], answer: 1, why: "The text says 'Generating a new authentication secret SHALL NOT reset the failed authentication count'. A per-code counter alone is not enough: add one per account." },
    ],
  },
  {
    id: "expert", title: "Use it for real", promise: "Pick a provider or library, watch prompt bombing and a relay in a lab, and say where each method stands.", minutes: 13,
    learned: ["Hosted code services handle sending and some fraud checks, but you still own limits and recovery", "Number matching, prompt limits, app and place on the prompt and a report button together blunt prompt bombing", "Number matching does not stop a fake page that shows alice the number", "Passkeys are the fix for both texts and prompts, and SMS stays the weakest option"],
    review: [
      { id: "q1", question: "Number matching is on. The attacker runs a live fake page that logs in to the real site. Alice reads the number from the fake page and types it. What happens?", options: ["The login is refused", "The attacker is signed in, because the number was real", "Alice is locked out"], answer: 1, why: "The fake page is signing in to the real site at that moment, so the number it shows is the real one. Number matching stops a blind tap. It does not stop a relay." },
      { id: "q2", question: "Who pays for SMS pumping fraud?", options: ["The attacker", "The site that sends the texts", "The user whose number was used"], answer: 1, why: "The attacker asks your site to text numbers they control, and shares the carrier fees. The bill goes to the site that sent them." },
      { id: "q3", question: "Which of these is phishing-resistant according to NIST SP 800-63B-4?", options: ["A code typed from a text message", "A push prompt with number matching", "A passkey that signs together with the site name"], answer: 2, why: "NIST says methods with manual entry of an output, such as out-of-band and one-time codes, are not phishing-resistant. Phishing resistance needs cryptographic authentication bound to the channel or the verifier name, as a passkey is." },
      { id: "q4", question: "With 3 tries per code and 3 codes an hour, what is a blind guesser's chance per hour?", options: ["About 9 in 1,000,000", "About 1 in 2", "About 1 in 1,000"], answer: 0, why: "Nine guesses against one million possible codes is 9 in 1,000,000. The hourly send limit is what keeps it small." },
    ],
  },
]

const references: Reference[] = [
  { title: "NIST SP 800-63B-4: Authenticators (revision 4, final August 2025)", href: "https://pages.nist.gov/800-63-4/sp800-63b.html", note: "Out-of-band authenticators, the restricted status of the phone network, push limits, phishing resistance and authentication intent." },
  { title: "OWASP Multifactor Authentication Cheat Sheet", href: "https://cheatsheetseries.owasp.org/cheatsheets/Multifactor_Authentication_Cheat_Sheet.html", note: "SMS and phone calls, MFA fatigue, relay phishing and SIM swap mitigations." },
  { title: "Uber: Security update (September 2022)", href: "https://www.uber.com/newsroom/security-update/", note: "Uber's own account of an attacker who repeated sign-in attempts until a contractor accepted a two-factor request." },
  { title: "Microsoft Learn: How number matching works in Authenticator push notifications", href: "https://learn.microsoft.com/en-us/entra/identity/authentication/how-to-mfa-number-match", note: "Number matching is enabled for all Authenticator push notifications. The additional-context page covers app name and location." },
  { title: "Twilio: Preventing toll fraud (SMS pumping) with Verify", href: "https://www.twilio.com/docs/verify/preventing-toll-fraud", note: "What SMS pumping is and the defences a provider recommends: guards, per-number limits, carrier lookup and monitoring." },
]

export const meta: LessonMeta = {
  langs,
  code: ["otp-sms", "push-verify"],
  exercises: ["is-expired", "chances", "code-from-bytes", "can-send", "check-code", "answer-prompt"],
  levels,
  glossary,
  references,
}
