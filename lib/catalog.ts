// SAMPLE CONTENT — placeholder catalog for home page variants. Replace with MDX-derived data.

export type Lesson = {
  slug: string
  title: string
  summary: string
  minutes: number
  added: string // ISO date
  langs: string[]
}
export type Subtopic = { slug: string; title: string; blurb?: string; lessons: Lesson[] } // blurb: why this part comes here, shown on the topic's learning path
export type Topic = { slug: string; title: string; blurb: string; subtopics: Subtopic[] }
export type Subject = {
  slug: string
  title: string
  symbol: string // two-letter short mark, e.g. "Cr"
  icon: string // Phosphor icon name, resolved by variants
  blurb: string
  topics: Topic[]
}

const L = (
  slug: string,
  title: string,
  summary: string,
  minutes: number,
  added: string,
  langs = ["python", "ts", "go", "rust"]
): Lesson => ({ slug, title, summary, minutes, added, langs })

// Hierarchy: subject → topic → subtopic → lesson.
export const subjects: Subject[] = [
  {
    slug: "computer-science",
    title: "Computer Science",
    symbol: "Cs",
    icon: "Cpu",
    blurb: "How the machines, networks and secrets of computing actually work.",
    topics: [
      {
        slug: "cryptography",
        title: "Cryptography",
        blurb: "How secrets survive a hostile network.",
        subtopics: [
          {
            slug: "foundations",
            title: "Foundations",
            blurb: "What a secret message is, the old ways to make one, and the words the rest of the course uses.",
            lessons: [
              L("encode-hash-encrypt", "Encoding, hashing and encryption are different", "Three things that all turn text into gibberish, and only one that keeps a secret. Learn to tell them apart, and what each is for.", 55, "2026-12-19", ["python", "c", "rust", "go", "ts"]),
              L("classical-ciphers", "Classical ciphers and how to crack them", "Caesar, substitution and Vigenère: lock a message the old way, then break it by counting letters.", 54, "2026-12-19", ["python", "c", "rust", "go", "ts"]),
              L("enigma", "The Enigma machine: rotors and the flaw that broke it", "How a typewriter with turning wheels made a new cipher for every letter, and how one rule (no letter becomes itself) helped break it.", 51, "2026-12-22", ["python", "c", "rust", "go", "ts"]),
              L("one-time-pad", "The one-time pad: a perfect cipher nobody uses", "The only cipher that can never be broken, why it is proven safe, and what happens when its key is used twice.", 55, "2026-12-19", ["python", "c", "rust", "go", "ts"]),
            ],
          },
          {
            slug: "symmetric",
            title: "Symmetric ciphers",
            blurb: "One shared key locks and unlocks. The workhorse that protects nearly all data.",
            lessons: [
              L("aes-rounds", "How AES rounds work", "How a message is locked with a key, from bytes and XOR up to a working AES you write yourself.", 55, "2026-12-10", ["python", "c", "rust", "go", "ts"]),
              L("block-modes", "ECB, CBC, CTR, GCM", "Electronic codebook, cipher block chaining, counter and Galois/counter mode: why a penguin leaks through the first, and how the others fix it.", 18, "2026-12-02", ["python", "c", "rust", "go", "ts"]),
              L("chacha20", "ChaCha20 in a nutshell", "A cipher made of only add, rotate and XOR: how quarter-rounds turn a key and a counter into a stream that hides your message.", 55, "2026-12-19", ["python", "c", "rust", "go", "ts"]),
            ],
          },
          {
            slug: "hashing",
            title: "Hashing",
            blurb: "Fingerprints for data: how they are made, and how to store passwords with them.",
            lessons: [
              L("sha256-steps", "SHA-256 step by step", "How any file becomes one 32-byte fingerprint: padding, the message schedule and 64 rounds of mixing.", 55, "2026-12-19", ["python", "c", "rust", "go", "ts"]),
              L("salting", "Salt, pepper and rainbow tables", "Why two people with the same password must not have the same hash, and how one random value per user ruins an attacker's shortcuts.", 55, "2026-12-19", ["python", "c", "rust", "go", "ts"]),
              L("password-hashing", "Storing passwords safely", "Why a fast hash is the wrong tool for passwords, and how bcrypt, scrypt and Argon2 make every guess expensive.", 56, "2026-12-19", ["python", "c", "rust", "go", "ts"]),
              L("sha3-sponge", "SHA-3 and the sponge", "A hash built in a completely different way: soak the message up, squeeze the fingerprint out.", 55, "2026-12-19", ["python", "c", "rust", "go", "ts"]),
              L("merkle-trees", "Merkle trees: prove one piece of a million", "How a tree of hashes lets you check one file, one block or one transaction with only a handful of fingerprints.", 54, "2026-12-19", ["python", "c", "rust", "go", "ts"]),
            ],
          },
          {
            slug: "message-auth",
            title: "Message authentication",
            blurb: "Prove that a message was not changed. Built from the hashes you just met, then joined with encryption.",
            lessons: [
              L("hmac", "HMAC: proof that a message is untouched", "Hash-based message authentication codes: how a shared key turns a hash into a seal that nobody else can forge.", 54, "2026-12-19", ["python", "c", "rust", "go", "ts"]),
              L("authenticated-encryption", "Authenticated encryption: secret and untampered", "Why encryption alone lets an attacker edit your message, and how AEAD (authenticated encryption with associated data) stops it.", 55, "2026-12-19", ["python", "c", "rust", "go", "ts"]),
            ],
          },
          {
            slug: "keys",
            title: "Keys and randomness",
            blurb: "Every lock so far needed a key. Where good keys come from, how one becomes many, and how to look after them.",
            lessons: [
              L("secure-random", "Random numbers an attacker cannot guess", "Why an ordinary random function gives your keys away, and how a secure generator is seeded, stretched and used.", 54, "2026-12-19", ["python", "c", "rust", "go", "ts"]),
              L("key-derivation", "Key derivation: one secret, many keys", "How HKDF, a key derivation function built from HMAC, turns one raw shared secret into separate, safe keys.", 54, "2026-12-19", ["python", "c", "rust", "go", "ts"]),
              L("key-management", "Looking after keys: storage, wrapping and rotation", "Where keys live, how envelope encryption works, and how to replace a key without locking yourself out.", 55, "2026-12-19", ["python", "c", "rust", "go", "ts"]),
            ],
          },
          {
            slug: "public-key",
            title: "Public-key crypto",
            blurb: "How two people who have never met can share a secret in public.",
            lessons: [
              L("rsa-by-hand", "RSA by hand with tiny primes", "Pick two primes, make a public and a private key, and encrypt a word on paper. Then see what real RSA adds.", 55, "2026-12-19", ["python", "c", "rust", "go", "ts"]),
              L("diffie-hellman", "Diffie–Hellman paint mixing", "How two strangers agree on a secret while everyone watches: paint, then powers on a clock, then X25519, the man in the middle and the quantum-safe hybrid.", 56, "2026-12-19", ["python", "c", "rust", "go", "ts"]),
              L("elliptic-curves", "Elliptic curves: adding points", "How bouncing between points on a curve gives the same one-way street as RSA, with keys a twelfth of the size.", 55, "2026-12-19", ["python", "c", "rust", "go", "ts"]),
              L("hybrid-encryption", "Hybrid encryption: lock a file for someone", "How to encrypt a large file to a public key: wrap a fresh symmetric key, as HPKE (hybrid public key encryption) does.", 56, "2026-12-19", ["python", "c", "rust", "go", "ts"]),
            ],
          },
          {
            slug: "signatures",
            title: "Digital signatures",
            blurb: "Prove who wrote something, to everyone, and know whose key you are looking at.",
            lessons: [
              L("digital-signatures", "How a digital signature works", "Sign with a private key, check with a public one: from the idea to Schnorr, ECDSA and Ed25519, and the one reused number that gives the key away.", 54, "2026-12-19", ["python", "c", "rust", "go", "ts"]),
              L("certificates", "Certificates and the chain of trust", "How your browser knows a public key really belongs to your bank: certificates, authorities and the checks that link them, from a toy chain you build to real X.509.", 55, "2026-12-19", ["python", "c", "rust", "go", "ts"]),
            ],
          },
          {
            slug: "protocols",
            title: "Crypto in real systems",
            blurb: "Everything so far, put together in tools you use every day.",
            lessons: [
              L("tls13", "TLS 1.3: the lock icon, step by step", "How your browser and a website agree on keys, check a certificate and encrypt everything in one round trip, using every idea from the path so far.", 55, "2026-12-22", ["python", "c", "rust", "go", "ts"]),
              L("tokens-and-jwt", "Signed tokens and JWT", "What is inside a JSON Web Token, how a server checks it, and the classic mistakes that let anyone log in as admin.", 54, "2026-12-19", ["python", "c", "rust", "go", "ts"]),
              L("passkeys", "Passkeys: logging in without a password", "How your phone proves it is you by signing a challenge, and why a fake website gets nothing.", 54, "2026-12-19", ["python", "c", "rust", "go", "ts"]),
              L("double-ratchet", "How Signal keeps chats private", "The double ratchet: a new key for every message, so a stolen phone does not open the past.", 56, "2026-12-19", ["python", "c", "rust", "go", "ts"]),
              L("blockchain", "Blockchains: hashes, signatures and agreement", "How a chain of hashed blocks, signed transactions and proof of work make a shared record that is hard to rewrite, and what that costs.", 52, "2026-12-22", ["python", "c", "rust", "go", "ts"]),
            ],
          },
          {
            slug: "attacks",
            title: "How crypto breaks",
            blurb: "How sound maths still fails in real code, and how to write code that does not.",
            lessons: [
              L("padding-oracle", "The padding oracle: decrypting by asking", "How a server that only says \"bad padding\" gives away a whole message, one byte at a time.", 50, "2026-12-19", ["python", "c", "rust", "go", "ts"]),
              L("timing-attacks", "Timing attacks: secrets leak through the clock", "How the time a comparison takes reveals a secret, and how constant-time code closes the gap.", 50, "2026-12-19", ["python", "c", "rust", "go", "ts"]),
            ],
          },
          {
            slug: "post-quantum",
            title: "Post-quantum crypto",
            blurb: "What a quantum computer would break, and what replaces it.",
            lessons: [
              L("lattice-keys", "Post-quantum keys from noisy equations", "Why a quantum computer breaks RSA and elliptic curves, and how small random errors make the replacement, ML-KEM (a lattice-based way to share a key).", 53, "2026-12-19", ["python", "c", "rust", "go", "ts"]),
              L("hash-signatures", "Signatures made only of hashes", "Lamport's one-time signature and the trees that grew from it into SLH-DSA, a standard built to survive quantum computers.", 53, "2026-12-19", ["python", "c", "rust", "go", "ts"]),
              L("quantum-key-distribution", "Quantum key distribution: keys from light", "How the BB84 protocol uses single photons so that an eavesdropper leaves traces, and why agencies still prefer post-quantum algorithms.", 50, "2026-12-22", ["python", "c", "rust", "go", "ts"]),
            ],
          },
          {
            slug: "hidden",
            title: "Hidden messages",
            blurb: "A different goal: hiding that there is a message at all, and finding the ones that are hidden.",
            lessons: [
              L("steganography", "Steganography: hiding that there is a message", "Encryption hides what you say. Steganography hides that you said anything: tuck a secret into the pixels of a photo and get it back.", 54, "2026-12-20", ["python", "c", "rust", "go", "ts"]),
              L("steganalysis", "Finding hidden messages", "Steganalysis: how statistics betray a secret that the eye cannot see, and why almost nothing is hidden perfectly.", 54, "2026-12-20", ["python", "c", "rust", "go", "ts"]),
              L("watermarks", "Digital watermarks and fingerprints", "Marks meant to survive copying: how a photo, a film or AI-made content can carry proof of where it came from, and how marks get removed.", 55, "2026-12-20", ["python", "c", "rust", "go", "ts"]),
            ],
          },
          {
            slug: "advanced",
            title: "Advanced ideas",
            blurb: "Things that sound impossible: splitting a secret, proving without showing, computing on locked data.",
            lessons: [
              L("secret-sharing", "Secret sharing: any three of five", "Split a secret into pieces so that any few rebuild it and fewer learn nothing, with Shamir's method.", 55, "2026-12-19", ["python", "c", "rust", "go", "ts"]),
              L("zero-knowledge", "Zero-knowledge proofs: prove it without showing it", "Convince someone you know a secret while telling them nothing about it, from a cave story to a real proof.", 50, "2026-12-19", ["python", "c", "rust", "go", "ts"]),
              L("homomorphic-encryption", "Computing on locked data", "Homomorphic encryption: add numbers you cannot see, and get an answer only the owner can open.", 52, "2026-12-19", ["python", "c", "rust", "go", "ts"]),
            ],
          },
        ],
      },
      {
        slug: "authentication",
        title: "Authentication",
        blurb: "How a system knows it is really you, from passwords to production.",
        subtopics: [
          {
            slug: "auth-basics",
            title: "How authentication works",
            blurb: "What it means to prove who you are, the kinds of proof, and the loop every login repeats.",
            lessons: [
              L("what-is-authentication", "What authentication is: proving who you are", "Authentication proves who you are; authorization decides what you may do. The kinds of proof, and the loop every login repeats, from a door key to a website.", 50, "2026-12-22", ["python", "c", "rust", "go", "ts"]),
              L("http-auth", "HTTP authentication schemes: Basic, Digest and Bearer", "The standard way a server asks for credentials and a client sends them: the WWW-Authenticate challenge, Basic, Digest and Bearer, and why Basic needs TLS.", 51, "2026-12-23", ["python", "c", "rust", "go", "ts"]),
            ],
          },
          {
            slug: "passwords",
            title: "Passwords",
            blurb: "The oldest proof still in use: how to accept one without ever being able to give it away.",
            lessons: [
              L("password-login", "A password login, done properly", "Sign-up, sign-in and reset: store a slow salted hash, compare safely, tell an attacker nothing, and make guessing slow.", 50, "2026-12-22", ["python", "c", "rust", "go", "ts"]),
              L("breached-passwords", "Checking passwords against breaches", "How a site refuses passwords that have already leaked, without sending them anywhere: k-anonymity and the five-character range query.", 51, "2026-12-22", ["python", "c", "rust", "go", "ts"]),
            ],
          },
          {
            slug: "sessions",
            title: "Sessions",
            blurb: "After one login, how a server keeps knowing it is you on every later request.",
            lessons: [
              L("sessions-and-cookies", "Sessions and cookies: staying logged in", "How a server remembers you after one login: a random session ID in a cookie, the flags that guard it, and fixation, theft and logout.", 53, "2026-12-22", ["python", "c", "rust", "go", "ts"]),
              L("csrf", "Cross-site request forgery, in depth", "How another site can make your browser act for you, and the defences that stop it: SameSite, tokens, and checking where a request came from.", 53, "2026-12-22", ["python", "c", "rust", "go", "ts"]),
              L("remember-me", "Remember me: logins that last for weeks", "How a long-lived login works without a long-lived password: split selector and validator tokens, rotation, theft detection and logging out everywhere.", 50, "2026-12-22", ["python", "c", "rust", "go", "ts"]),
            ],
          },
          {
            slug: "multi-factor",
            title: "Multi-factor",
            blurb: "A second proof, so a stolen password alone is not enough.",
            lessons: [
              L("totp", "Two-factor codes: how TOTP works", "The six digits in your authenticator app: a keyed hash of the time, cut down to a code, and why phishing still gets past it.", 50, "2026-12-22", ["python", "c", "rust", "go", "ts"]),
              L("sms-and-push", "Text codes and push prompts, and how they are attacked", "SIM swaps, fake pages and prompt bombing: what goes wrong with codes by text and approve buttons, and how number matching helps.", 50, "2026-12-22", ["python", "c", "rust", "go", "ts"]),
            ],
          },
          {
            slug: "passwordless",
            title: "Passwordless",
            blurb: "Signing in with no password at all: a link or code by email, or a passkey on your device.",
            lessons: [
              L("magic-links", "Magic links and email codes", "Signing in with a link or code sent by email: random, hashed, single-use tokens, mail scanners that click first, and binding the link to the device that asked.", 50, "2026-12-23", ["python", "c", "rust", "go", "ts"]),
              L("passkeys-in-practice", "Passkeys in a real app", "WebAuthn from the server's side: challenges, rpId and origin checks, user verification, autofill, discoverable credentials, recovery and passkeys-only accounts.", 54, "2026-12-23", ["python", "c", "rust", "go", "ts"]),
            ],
          },
          {
            slug: "tokens",
            title: "Tokens and API keys",
            blurb: "Proof that travels with every request, for apps, APIs and programs.",
            lessons: [
              L("bearer-tokens", "Access and refresh tokens", "Short-lived access tokens, long-lived refresh tokens, rotation and reuse detection: how an API knows who is calling without a session.", 54, "2026-12-22", ["python", "c", "rust", "go", "ts"]),
              L("api-keys", "API keys done properly", "Keys for programs, not people: how to make them, store only a hash, scope them, rotate them, and catch them when they leak.", 50, "2026-12-22", ["python", "c", "rust", "go", "ts"]),
            ],
          },
          {
            slug: "delegated",
            title: "OAuth and OpenID Connect",
            blurb: "Letting one service act for you, and logging in with an account you already have.",
            lessons: [
              L("oauth2", "OAuth 2.0: letting an app act for you", "The authorization code flow with PKCE, step by step: scopes, state, redirects, and the attacks each part was added to stop.", 53, "2026-12-22", ["python", "c", "rust", "go", "ts"]),
              L("openid-connect", "OpenID Connect: logging in with another site", "How \"Sign in with\" works on top of OAuth 2.0: the ID token, its checks, discovery and keys, and the mistakes that let the wrong person in.", 50, "2026-12-22", ["python", "c", "rust", "go", "ts"]),
            ],
          },
          {
            slug: "sso",
            title: "Enterprise single sign-on",
            blurb: "One company login for every work app: SAML, and how it compares with OpenID Connect.",
            lessons: [
              L("saml", "SAML and enterprise single sign-on", "How a company's identity provider logs staff into many apps: assertions, XML signatures and the wrapping attacks against them, replay checks, SCIM, and when to choose OIDC instead.", 54, "2026-12-23", ["python", "c", "rust", "go", "ts"]),
            ],
          },
          {
            slug: "end-to-end",
            title: "End-to-end implementation",
            blurb: "Everything so far, built for real: design, a working backend with a library, and what production needs.",
            lessons: [
              L("auth-design", "Designing auth for a real app", "Before any code: the accounts, flows, tables and threats of a production login system, and when to use a library or a hosted service.", 50, "2026-12-22", ["ts", "python"]),
              L("auth-build", "Building it: Better Auth and FastAPI", "Sign-up, login, sessions, two-factor and social login, end to end, with maintained libraries in TypeScript and Python.", 51, "2026-12-22", ["ts", "python"]),
              L("auth-production", "Taking auth to production", "Proxy-aware rate limits, secrets and rotation, email, logging and alerts, backups, tests and a launch checklist: what turns working auth into safe auth.", 53, "2026-12-22", ["ts", "python"]),
            ],
          },
        ],
      },
      {
        slug: "drm",
        title: "DRM & Media",
        blurb: "How streaming services lock a film to your screen, from the file format to the license server.",
        subtopics: [
          {
            slug: "drm-basics",
            title: "How DRM works",
            blurb: "The problem DRM tries to solve, and the loop every protected video repeats.",
            lessons: [
              L("what-is-drm", "What DRM is, and why it is hard", "Lock a film so only paying viewers can watch it, on a device the viewer owns: content keys, licenses and the module that holds the key.", 50, "2026-12-23", ["python",  "c",  "rust",  "go",  "ts"]),
            ],
          },
          {
            slug: "adaptive-streaming",
            title: "Video files and streaming",
            blurb: "What a video file is made of, and how a player picks the right pieces as your connection changes.",
            lessons: [
              L("fragmented-mp4", "Inside an MP4: boxes, tracks and fragments", "Read a video file the way a player does: boxes with a size and a type, the init segment, and the small fragments a stream is cut into.", 50, "2026-12-23", ["python",  "c",  "rust",  "go",  "ts"]),
              L("manifests", "Reading an HLS and a DASH manifest", "The playlist behind every stream: renditions, segments, how a player switches quality, and where the DRM details hide.", 54, "2026-12-23", ["python",  "c",  "rust",  "go",  "ts"]),
            ],
          },
          {
            slug: "cenc",
            title: "Common Encryption (CENC)",
            blurb: "One encrypted file that every DRM system can play: how the encryption is laid out inside the MP4.",
            lessons: [
              L("cenc-boxes", "Inside CENC: pssh, tenc and senc", "Find the key ID, the per-sample IVs and the clear and encrypted byte ranges in an encrypted MP4, then decrypt a sample yourself.", 50, "2026-12-23", ["python",  "c",  "rust",  "go",  "ts"]),
              L("cbcs-vs-cenc", "cbcs vs cenc: two ways to encrypt a sample", "Counter mode on every byte, or CBC on one block in ten: why both exist and how one file can serve every player.", 54, "2026-12-23", ["python",  "c",  "rust",  "go",  "ts"]),
            ],
          },
          {
            slug: "license-flow",
            title: "License flow",
            blurb: "How a player gets the key: from the browser API to the server that decides who may watch.",
            lessons: [
              L("eme-api", "The EME API in the browser", "Encrypted Media Extensions call by call, from requestMediaKeySystemAccess to a playing video, using Clear Key.", 53, "2026-12-23", ["python",  "c",  "rust",  "go",  "ts"]),
              L("widevine-license", "How a license is fetched", "Challenge, license server and response: the key travels wrapped for one device and never appears in the page.", 53, "2026-12-23", ["python",  "c",  "rust",  "go",  "ts"]),
              L("license-servers", "Inside a license server", "Who may watch, for how long and on how many screens: entitlement tokens, rental windows, offline licenses and key rotation.", 50, "2026-12-23", ["python",  "c",  "rust",  "go",  "ts"]),
            ],
          },
          {
            slug: "device-trust",
            title: "Where the key lives",
            blurb: "How much a device can be trusted to keep a key, and what services do with the answer.",
            lessons: [
              L("security-levels", "Security levels and trusted hardware", "Software or a secure chip: Widevine and PlayReady levels, the secure video path, HDCP on the cable, and revoking a broken device.", 50, "2026-12-23", ["python",  "c",  "rust",  "go",  "ts"]),
              L("drm-systems", "Widevine, PlayReady and FairPlay", "The three big DRM systems compared, and how one service packages one film for all of them.", 50, "2026-12-23", ["python",  "c",  "rust",  "go",  "ts"]),
            ],
          },
          {
            slug: "beyond-encryption",
            title: "Beyond encryption",
            blurb: "What happens when a film leaks anyway, and what DRM cannot do.",
            lessons: [
              L("forensic-watermarking", "Forensic watermarking", "Trace a leaked copy back to the account that watched it: invisible marks and A/B segment variants.", 50, "2026-12-23", ["python",  "c",  "rust",  "go",  "ts"]),
              L("drm-limits", "What DRM cannot do", "The analog hole, anti-circumvention law, accessibility, and the music and books that dropped DRM.", 50, "2026-12-23", ["python",  "c",  "rust",  "go",  "ts"]),
            ],
          },
          {
            slug: "drm-pipeline",
            title: "Putting it together",
            blurb: "Everything so far in one working pipeline.",
            lessons: [
              L("protect-a-video", "Protect a video end to end", "Package, encrypt, serve a license and play it in the browser with Clear Key: the whole pipeline in one lesson.", 50, "2026-12-23", ["python",  "c",  "rust",  "go",  "ts"]),
            ],
          },
        ],
      },
      {
        slug: "networking",
        title: "Networking & Web",
        blurb: "What happens between your click and the page.",
        subtopics: [
          {
            slug: "tls",
            title: "TLS",
            lessons: [L("tls13-handshake", "The TLS 1.3 handshake, packet by packet", "One round trip from ClientHello to encrypted data.", 19, "2026-12-08", ["go", "rust", "python"])],
          },
          {
            slug: "dns",
            title: "DNS",
            lessons: [L("dns-walk", "Follow a DNS query to the root", "Recursive resolvers, root, TLD and authoritative servers.", 8, "2026-11-25")],
          },
        ],
      },
      {
        slug: "systems",
        title: "Systems & Security",
        blurb: "Machines, memory and the people attacking them.",
        subtopics: [
          {
            slug: "virtual-memory",
            title: "Virtual memory",
            lessons: [L("page-tables", "Page tables and the TLB", "Translate an address through four levels.", 15, "2026-11-15", ["c", "rust"])],
          },
          {
            slug: "memory-bugs",
            title: "Memory bugs",
            lessons: [L("buffer-overflow", "A buffer overflow, frame by frame", "Watch the stack, the return address and the fix.", 14, "2026-12-01", ["c", "cpp"])],
          },
        ],
      },
    ],
  },
  {
    slug: "maths",
    title: "Maths",
    symbol: "Ma",
    icon: "MathOperations",
    blurb: "The machinery under everything else.",
    topics: [
      {
        slug: "number-theory",
        title: "Number theory",
        blurb: "Primes, remainders and clocks.",
        subtopics: [
          {
            slug: "modular",
            title: "Modular arithmetic",
            lessons: [
              L("clock-maths", "Clock arithmetic", "Why 9 + 5 = 2 and why crypto cares.", 7, "2026-11-10", ["python", "ts"]),
              L("modular-inverse", "Modular inverses and the extended Euclid", "The step RSA cannot live without.", 12, "2026-12-11", ["python", "java", "cpp"]),
            ],
          },
        ],
      },
      {
        slug: "probability",
        title: "Probability",
        blurb: "Reasoning about luck.",
        subtopics: [
          {
            slug: "collisions",
            title: "Collisions",
            lessons: [L("birthday-paradox", "The birthday paradox", "23 people, 50% odds, and why hashes need 256 bits.", 9, "2026-11-27", ["python"])],
          },
        ],
      },
    ],
  },
  {
    slug: "science",
    title: "Science",
    symbol: "Sc",
    icon: "Atom",
    blurb: "Physics and signals behind the technology.",
    topics: [
      {
        slug: "signals",
        title: "Signals",
        blurb: "Waves, samples and spectra.",
        subtopics: [
          {
            slug: "sampling",
            title: "Sampling",
            lessons: [L("nyquist", "Nyquist and aliasing", "Why a wheel spins backwards on camera.", 10, "2026-12-03", ["python", "ts"])],
          },
          {
            slug: "fourier",
            title: "Fourier",
            lessons: [L("fourier-circles", "Fourier series with spinning circles", "Draw any shape with enough epicycles.", 13, "2026-12-13", ["python", "ts", "cpp"])],
          },
        ],
      },
    ],
  },
]

export type Entry = {
  kind: "subject" | "topic" | "subtopic" | "lesson"
  id: string
  title: string
  href: string
  path: string[] // ancestor titles, root first
  subject: Subject
  summary?: string
  lesson?: Lesson
}

/** Flat index of every node, for search and lists. */
export const entries: Entry[] = subjects.flatMap((s) => {
  const out: Entry[] = [{ kind: "subject", id: s.slug, title: s.title, href: `/learn/${s.slug}`, path: [], subject: s, summary: s.blurb }]
  for (const t of s.topics) {
    const th = `/learn/${s.slug}/${t.slug}`
    out.push({ kind: "topic", id: `${s.slug}/${t.slug}`, title: t.title, href: th, path: [s.title], subject: s, summary: t.blurb })
    for (const st of t.subtopics) {
      const sh = `${th}/${st.slug}`
      out.push({ kind: "subtopic", id: `${s.slug}/${t.slug}/${st.slug}`, title: st.title, href: sh, path: [s.title, t.title], subject: s, summary: st.blurb })
      for (const l of st.lessons)
        out.push({ kind: "lesson", id: `${s.slug}/${t.slug}/${st.slug}/${l.slug}`, title: l.title, href: `${sh}/${l.slug}`, path: [s.title, t.title, st.title], subject: s, summary: l.summary, lesson: l })
    }
  }
  return out
})

export const lessons = entries.filter((e) => e.kind === "lesson")
export const latestLessons = [...lessons].sort((a, b) => b.lesson!.added.localeCompare(a.lesson!.added))

/** Tiny ranked search: every query word must appear; title hits rank above path/summary hits.
 *  ponytail: linear scan over the catalog; swap for a prebuilt index (e.g. FlexSearch) past a few thousand entries. */
export function searchCatalog(query: string, limit = 12): Entry[] {
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean)
  if (!words.length) return []
  const scored: [number, Entry][] = []
  for (const e of entries) {
    const title = e.title.toLowerCase()
    const hay = `${title} ${e.path.join(" ")} ${e.summary ?? ""}`.toLowerCase()
    if (!words.every((w) => hay.includes(w))) continue
    let score = words.reduce((n, w) => n + (title.includes(w) ? 3 : 1) + (title.startsWith(w) ? 2 : 0), 0)
    if (e.kind === "lesson") score += 0.5
    scored.push([score, e])
  }
  return scored.sort((a, b) => b[0] - a[0]).slice(0, limit).map(([, e]) => e)
}
