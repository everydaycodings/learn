// SAMPLE CONTENT — placeholder catalog for home page variants. Replace with MDX-derived data.

export type Lesson = {
  slug: string
  title: string
  summary: string
  minutes: number
  added: string // ISO date
  langs: string[]
}
export type Subtopic = { slug: string; title: string; lessons: Lesson[] }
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
            slug: "symmetric",
            title: "Symmetric ciphers",
            lessons: [
              L("aes-rounds", "How AES rounds work", "How a message is locked with a key, from bytes and XOR up to a working AES you write yourself.", 55, "2026-12-10", ["python", "c", "rust", "go", "ts"]),
              L("block-modes", "ECB, CBC, CTR, GCM", "Electronic codebook, cipher block chaining, counter and Galois/counter mode: why a penguin leaks through the first, and how the others fix it.", 18, "2026-12-02", ["python", "c", "rust", "go", "ts"]),
              L("chacha20", "ChaCha20 in a nutshell", "Quarter-rounds, counters and why phones love it.", 12, "2026-11-21"),
            ],
          },
          {
            slug: "public-key",
            title: "Public-key crypto",
            lessons: [
              L("rsa-by-hand", "RSA by hand with tiny primes", "Pick p and q, find e and d, encrypt a word on paper.", 16, "2026-11-30", ["python", "java", "ts"]),
              L("diffie-hellman", "Diffie–Hellman paint mixing", "Agree on a secret while everyone watches.", 10, "2026-12-14"),
            ],
          },
          {
            slug: "hashing",
            title: "Hashing",
            lessons: [L("sha256-steps", "SHA-256 step by step", "Padding, message schedule and 64 rounds of mixing.", 20, "2026-11-12", ["python", "c", "go"])],
          },
        ],
      },
      {
        slug: "drm",
        title: "DRM & Media",
        blurb: "How streaming services lock video to your screen.",
        subtopics: [
          {
            slug: "cenc",
            title: "Common Encryption (CENC)",
            lessons: [
              L("cenc-boxes", "Inside CENC: pssh, tenc and senc", "Walk an MP4 box tree and find the key IDs.", 15, "2026-12-12", ["python", "ts", "go"]),
              L("cbcs-vs-cenc", "cbcs vs cenc patterns", "Why Apple encrypts 1 block in 10.", 9, "2026-12-05"),
            ],
          },
          {
            slug: "license-flow",
            title: "License flow",
            lessons: [
              L("widevine-license", "How a Widevine license is fetched", "Challenge, license server, CDM, and the key that never leaves.", 17, "2026-12-15", ["ts", "python"]),
              L("eme-api", "The EME API in the browser", "requestMediaKeySystemAccess to playback, call by call.", 13, "2026-11-28", ["ts"]),
            ],
          },
          {
            slug: "adaptive-streaming",
            title: "Adaptive streaming",
            lessons: [L("manifests", "Reading an HLS and a DASH manifest", "Segments, renditions and where the DRM hides.", 11, "2026-11-18", ["ts", "python"])],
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
      out.push({ kind: "subtopic", id: `${s.slug}/${t.slug}/${st.slug}`, title: st.title, href: sh, path: [s.title, t.title], subject: s })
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
