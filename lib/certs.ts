// Toy certificates and chain validation. Every number in the certificates lesson comes from here.
// A toy certificate is a few text fields signed with the toy Schnorr signature of lib/signatures.ts (a clock of 19: it proves nothing, it only has the right shape).
// The checks are the ones a real validator runs (RFC 5280 section 6.1, RFC 9525 for names), in the same order of ideas.
// Checked in lib/__checks__/certs.check.ts. The real X.509 side of the lesson is run by the `x509` listing set.
import { sign, verify, keyOf, type Point, type Sig } from "./signatures.ts"

type P = NonNullable<Point>
export type { Sig }

/** What a certificate says, apart from the signature. `pathLen` null means "no limit". Dates are YYYY-MM-DD and compare as text. */
export type Fields = { subject: string; names: string[]; key: P; issuer: string; from: string; to: string; ca: boolean; pathLen: number | null }
export type Cert = Fields & { sig: Sig }

// ---- The running example: fixed toy keys, names and dates, used everywhere ----
export const HOST = "bank.example"
export const NOW = "2026-12-21" // the one fixed "today"
export const D = { root: 11n, issuing: 7n, bank: 13n, mallory: 4n } as const // private keys: toy, anyone can find them from the public key by trying 18 numbers
export const NAMES = { root: "Example Root CA", issuing: "Example Issuing CA", mallory: "Mallory Root CA", victim: "shop.example" } as const

/** The bytes that get signed: every field, one per line, in a fixed order. This is "to be signed" (TBS). */
export function tbs(c: Fields): string {
  return [
    `subject=${c.subject}`,
    `names=${c.names.join(",")}`,
    `key=${c.key.x},${c.key.y}`,
    `issuer=${c.issuer}`,
    `from=${c.from}`,
    `to=${c.to}`,
    `ca=${c.ca}`,
    `pathLen=${c.pathLen ?? "none"}`,
  ].join("\n")
}

export function issue(f: Omit<Fields, "issuer">, issuerName: string, issuerD: bigint): Cert {
  const fields: Fields = { ...f, issuer: issuerName }
  const { R, s } = sign(issuerD, tbs(fields))
  return { ...fields, sig: { R, s } }
}

const subjectKey = (d: bigint) => keyOf(d)

/** The three certificates the lesson follows, plus the two that attack it. */
export const root = issue({ subject: NAMES.root, names: [], key: subjectKey(D.root), from: "2025-01-01", to: "2045-01-01", ca: true, pathLen: null }, NAMES.root, D.root)
export const issuing = issue({ subject: NAMES.issuing, names: [], key: subjectKey(D.issuing), from: "2025-06-01", to: "2035-06-01", ca: true, pathLen: 0 }, NAMES.root, D.root)
export const bank = issue({ subject: HOST, names: [HOST, `www.${HOST}`], key: subjectKey(D.bank), from: "2026-12-10", to: "2027-03-10", ca: false, pathLen: null }, NAMES.issuing, D.issuing)
/** The same issuing CA with no path-length limit, signed by the same root: the lab shows what that changes. */
export const issuingOpen = issue({ subject: NAMES.issuing, names: [], key: subjectKey(D.issuing), from: "2025-06-01", to: "2035-06-01", ca: true, pathLen: null }, NAMES.root, D.root)
/** Mallory's own root: valid, self-signed, and trusted by nobody. */
export const malloryRoot = issue({ subject: NAMES.mallory, names: [], key: subjectKey(D.mallory), from: "2025-01-01", to: "2045-01-01", ca: true, pathLen: null }, NAMES.mallory, D.mallory)
/** The attack in level 4: the owner of bank.example signs a certificate for shop.example with the bank's own leaf key. */
export const forged = issue({ subject: NAMES.victim, names: [NAMES.victim], key: subjectKey(D.mallory), from: "2026-12-10", to: "2027-03-10", ca: false, pathLen: null }, HOST, D.bank)

export const STORE: Cert[] = [root]

// ---- Names: RFC 9525 section 6.3 (which replaced RFC 6125): the wildcard is the whole leftmost label and matches exactly one label ----
export function hostMatches(pattern: string, host: string): boolean {
  const p = pattern.toLowerCase().split("."), h = host.toLowerCase().split(".")
  if (p.length !== h.length || p.some((l) => l === "") || h.some((l) => l === "")) return false
  return p.every((label, i) => (i === 0 && label === "*" ? true : label === h[i]))
}
export const nameOk = (c: Cert, host: string) => c.names.some((n) => hostMatches(n, host))

// ---- The checks ----
export type CheckId = "signature" | "issuer" | "dates" | "ca" | "pathLen" | "name" | "trust"
export const CHECKS: { id: CheckId; label: string }[] = [
  { id: "signature", label: "Signature: made by the issuer's key" },
  { id: "issuer", label: "Issuer name matches the next certificate's name" },
  { id: "dates", label: "Dates: valid today" },
  { id: "ca", label: "CA flag: the issuer is allowed to issue" },
  { id: "pathLen", label: "Path length: not too many CAs below" },
  { id: "name", label: "Name: the site is in the certificate" },
  { id: "trust", label: "Trust: the chain ends at a root we already hold" },
]
export const validOn = (c: Fields, today: string) => c.from <= today && today <= c.to
export const signedBy = (c: Cert, issuerCert: Cert) => verify(issuerCert.key, tbs(c), c.sig).ok
export const mayIssue = (issuerCert: Fields, caBelow: number) => issuerCert.ca && (issuerCert.pathLen === null || caBelow <= issuerCert.pathLen)

export type Result = { check: CheckId; cert: string; ok: boolean; why: string }
/**
 * Validate `chain` (leaf first, the way a server sends it, root left out) against `store`.
 * The root is found in the store by the last issuer's name; its key then has to verify the last signature.
 * `skip` leaves checks out, to show what each one is for. Returns every result, in order, not only the first failure.
 */
export function validate(chain: Cert[], host: string, now: string, store: Cert[] = STORE, skip: CheckId[] = []): { ok: boolean; results: Result[]; path: Cert[] } {
  const results: Result[] = []
  const add = (check: CheckId, cert: Cert, ok: boolean, why: string) => { if (!skip.includes(check)) results.push({ check, cert: cert.subject, ok, why }) }
  const anchor = store.find((r) => r.subject === chain[chain.length - 1].issuer)
  const path = anchor ? [...chain, anchor] : chain
  const leaf = path[0]
  const named = nameOk(leaf, host)
  add("name", leaf, named, named ? `${host} is in the certificate's names` : `${host} is not among ${leaf.names.join(", ") || "its names"}`)
  path.forEach((c, i) => {
    const ok = validOn(c, now)
    add("dates", c, ok, ok ? `${c.from} to ${c.to} covers ${now}` : `${c.from} to ${c.to} does not cover ${now}`)
    const up = path[i + 1]
    if (!up) return
    const names = c.issuer === up.subject
    add("issuer", c, names, names ? `issuer "${c.issuer}" is the next certificate` : `issuer "${c.issuer}" is not "${up.subject}"`)
    const sg = signedBy(c, up)
    add("signature", c, sg, sg ? `signature checks under ${up.subject}'s key` : `signature does not check under ${up.subject}'s key`)
    add("ca", up, up.ca, up.ca ? `${up.subject} may issue certificates` : `${up.subject} is not marked as a CA`)
    if (up.ca) { // the i certificates between the issuer and the leaf are all CAs
      const fits = up.pathLen === null || i <= up.pathLen
      add("pathLen", up, fits, `${i} CA below ${up.subject}, limit ${up.pathLen ?? "none"}`)
    }
  })
  add("trust", path[path.length - 1], !!anchor, anchor ? `${anchor.subject} is in the trust store` : `no root in the store is named "${chain[chain.length - 1].issuer}"`)
  return { ok: results.every((r) => r.ok), results, path }
}

/** The first check that failed, in validate's order: the word the `chain` listing prints. */
export const firstFailure = (r: { results: Result[] }): CheckId | null => r.results.find((x) => !x.ok)?.check ?? null

/** One line per check, in teaching order: passes when every certificate passes it, else the first reason it failed. */
export function summary(results: Result[]): { check: CheckId; label: string; ok: boolean; why: string }[] {
  return CHECKS.flatMap(({ id, label }) => {
    const rs = results.filter((r) => r.check === id)
    if (!rs.length) return []
    const bad = rs.find((r) => !r.ok)
    return [{ check: id, label, ok: !bad, why: bad ? `${bad.cert}: ${bad.why}` : rs.length === 1 ? rs[0].why : `all ${rs.length} certificates pass` }]
  })
}

// ---- Editing a certificate: the fixed edits of the lab, each with what an attacker hopes to gain ----
export type Edit = { id: string; label: string; apply: (c: Cert) => Cert; hope: string }
const set = (c: Cert, f: Partial<Fields>): Cert => ({ ...c, ...f })
export const EDITS: Edit[] = [
  { id: "subject", label: "Name (subject)", apply: (c) => set(c, { subject: c.subject === HOST ? "evil.example" : "Example Evil CA" }), hope: "pass as someone else" },
  { id: "names", label: "Alternative names", apply: (c) => set(c, { names: [...c.names, "mail.bank.example"] }), hope: "cover one more site" },
  { id: "key", label: "Public key", apply: (c) => set(c, { key: subjectKey(D.mallory) }), hope: "swap in a key the attacker owns" },
  { id: "issuer", label: "Issuer", apply: (c) => set(c, { issuer: "Example Other CA" }), hope: "point at a different authority" },
  { id: "to", label: "Last valid day", apply: (c) => set(c, { to: "2040-01-01" }), hope: "live longer than it was allowed to" },
  { id: "ca", label: "CA flag", apply: (c) => set(c, { ca: !c.ca }), hope: "become an authority that can issue" },
  { id: "pathLen", label: "Path length", apply: (c) => set(c, { pathLen: c.pathLen === null ? 0 : null }), hope: "remove the limit on authorities below" },
]
/** The two certificates a server sends: leaf, then intermediate. The root comes from the store. */
export const SENT: Cert[] = [bank, issuing]
export function edited(which: 0 | 1, edit: Edit | null): Cert[] {
  return SENT.map((c, i) => (i === which && edit ? edit.apply(c) : c))
}


// ---- The six cases of the `chain` listing, and the lab's attacks ----
export const issuingExpired = issue({ subject: NAMES.issuing, names: [], key: subjectKey(D.issuing), from: "2025-06-01", to: "2026-06-01", ca: true, pathLen: 0 }, NAMES.root, D.root)
/** Mallory's own authority issues a certificate for bank.example to Mallory's key. The only thing wrong with it is who vouches for it. */
export const malloryLeaf = issue({ subject: HOST, names: [HOST], key: subjectKey(D.mallory), from: "2026-12-10", to: "2027-03-10", ca: false, pathLen: null }, NAMES.mallory, D.mallory)

export type Case = { label: string; chain: Cert[]; host: string; now: string; store: Cert[] }
export const CASES: Case[] = [
  { label: "bank.example on 2026-12-21", chain: SENT, host: HOST, now: NOW, store: STORE },
  { label: "wrong name (evil.example)", chain: SENT, host: "evil.example", now: NOW, store: STORE },
  { label: "expired (2027-03-11)", chain: SENT, host: HOST, now: "2027-03-11", store: STORE },
  { label: "unknown root (Mallory Root CA)", chain: SENT, host: HOST, now: NOW, store: [malloryRoot] },
  { label: "edited end date", chain: [{ ...bank, to: "2040-01-01" }, issuing], host: HOST, now: NOW, store: STORE },
  { label: "leaf used as CA (shop.example)", chain: [forged, bank, issuing], host: NAMES.victim, now: NOW, store: STORE },
]
/** The listing's output: the label padded to 32, then the verdict. */
export const caseLine = (c: Case) => {
  const f = firstFailure(validate(c.chain, c.host, c.now, c.store))
  return `${c.label.padEnd(32)}: ${f ? `rejected: ${f}` : "accepted"}`
}

/** Three attacks, each caught by a different check, and the honest case beside them. */
export type Attack = { id: string; label: string; what: string; chain: (open: boolean) => Cert[]; host: string; store: Cert[] }
export const ATTACKS: Attack[] = [
  { id: "real", label: "The real bank.example", what: "The genuine chain. A verifier that refuses this is broken.", chain: (open) => [bank, open ? issuingOpen : issuing], host: HOST, store: STORE },
  { id: "forged", label: "shop.example, signed by the bank's own certificate", what: "The owner of bank.example uses the bank's key to sign a certificate for shop.example.", chain: (open) => [forged, bank, open ? issuingOpen : issuing], host: NAMES.victim, store: STORE },
  { id: "mallory", label: "bank.example, issued by Mallory's own authority", what: "Mallory makes her own root and issues a certificate for bank.example to her own key.", chain: () => [malloryLeaf], host: HOST, store: STORE },
  { id: "edited", label: "bank.example with a later end date", what: "An attacker lengthens the certificate's life by editing the date.", chain: (open) => [{ ...bank, to: "2040-01-01" }, open ? issuingOpen : issuing], host: HOST, store: STORE },
]

/** Why a name does or does not match, in words: the sentence the host-name figure shows. */
export function hostWhy(pattern: string, host: string): string {
  const p = pattern.toLowerCase().split("."), h = host.toLowerCase().split(".")
  if (p.some((l) => l === "") || h.some((l) => l === "")) return "an empty label never matches"
  const stars = p.map((l, i) => (l.includes("*") ? i : -1)).filter((i) => i >= 0)
  if (stars.some((i) => i !== 0 || p[i] !== "*")) return "a star is only allowed as the whole first label"
  if (p.length !== h.length) return `${pattern} has ${p.length} label${p.length === 1 ? "" : "s"} and ${host} has ${h.length}: a star covers exactly one label, never none and never two`
  const bad = p.findIndex((l, i) => !(i === 0 && l === "*") && l !== h[i])
  if (bad >= 0) return `the label "${p[bad]}" is not "${h[bad]}"`
  return p[0] === "*" ? `the star stands for the one label "${h[0]}"` : "every label is the same"
}
