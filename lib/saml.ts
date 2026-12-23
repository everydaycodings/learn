// A model of a SAML 2.0 Web Browser SSO login: a small assertion document, a signature over the exact element it names,
// and the checks a service provider runs, in order. Every number and answer in the lesson comes from here.
// It is a MODEL: the real format is XML with namespaces, XML canonicalization and RSA or ECDSA signatures (XML-DSig).
// Here the document is one element per line, canonical form is defined below, and the signature is HMAC-SHA-256.
// Checked in lib/__checks__/saml.check.ts against RFC 4231 (HMAC), FIPS 180-4 (SHA-256) and node:crypto.
import { fromText, hmacSha256, sha256, toHex } from "./hmac.ts"

// ---- The running example: alice signs in to app.example.com through her company's login.example.com ----
export const IDP = "https://login.example.com/idp" // the identity provider's entity ID
export const SP = "https://app.example.com/saml/metadata" // the service provider's entity ID (the audience)
export const ACS = "https://app.example.com/saml/acs" // the assertion consumer service: where the response is posted
export const OTHER_SP = "https://wiki.example.com/saml/metadata" // another app at the same company
export const STAGING_ACS = "https://staging.example.com/saml/acs"
export const REQ = "_9d2e41" // the AuthnRequest alice's login started with
export const ASSERTION = "_a81c05" // the ID of the assertion made for alice
export const RESPONSE = "_b30c77"
export const NOW = 1700000000 // the clock when the assertion is made
export const ARRIVES = NOW + 5 // the clock when it reaches the app
export const LIFETIME = 240 // seconds the assertion is good for (4 minutes)
export const SKEW = 30 // seconds of slack for clocks that disagree
export const KEY = "idp-signing-key-4f9a2c" // the model's stand-in for the identity provider's private key

// ---- The document ----
export type El = { depth: number; name: string; attrs: [string, string][] }
export const attr = (e: El, k: string) => e.attrs.find(([a]) => a === k)?.[1]

/** One element per line, two spaces per level, then name key=value key=value. Values contain no spaces. */
export function parse(text: string): El[] | null {
  const out: El[] = []
  for (const line of text.split("\n")) {
    if (line.trim() === "") continue
    const indent = line.length - line.trimStart().length
    if (indent % 2 !== 0) return null
    const [name, ...rest] = line.trim().split(" ")
    const attrs: [string, string][] = []
    for (const kv of rest) {
      const at = kv.indexOf("=")
      if (at < 1) return null
      attrs.push([kv.slice(0, at), kv.slice(at + 1)])
    }
    const depth = indent / 2
    if (out.length === 0 ? depth !== 0 : depth > out[out.length - 1].depth + 1) return null
    out.push({ depth, name, attrs })
  }
  return out.length ? out : null
}
export const line = (e: El, base = 0) => "  ".repeat(e.depth - base) + [e.name, ...e.attrs.map(([k, v]) => `${k}=${v}`)].join(" ")
/** The index just after the element at i and everything below it. */
export function end(els: El[], i: number): number {
  let j = i + 1
  while (j < els.length && els[j].depth > els[i].depth) j++
  return j
}
/** The first element called name, below the one at i. */
export function find(els: El[], i: number, name: string): number {
  for (let j = i + 1; j < end(els, i); j++) if (els[j].name === name) return j
  return -1
}
/** Canonical form of one element: its own lines with the indent counted from it, the Signature inside it left out. */
export function canon(els: El[], i: number): string {
  const out: string[] = []
  for (let j = i; j < end(els, i); j++) {
    if (j > i && els[j].name === "Signature") { j = end(els, j) - 1; continue }
    out.push(line(els[j], els[i].depth))
  }
  return out.join("\n")
}
export const digestOf = (text: string) => toHex(sha256(fromText(text)))
export const sign = (key: string, info: string) => toHex(hmacSha256(fromText(key), fromText(info)))
export const signedInfo = (ref: string, digest: string) => `Reference=${ref};Digest=${digest}`

// ---- The identity provider: make a response with a signed assertion ----
export type Issue = {
  id?: string; nameId?: string; role?: string; audience?: string; recipient?: string; inResponseTo?: string | null
  notBefore?: number; notOnOrAfter?: number; at?: number; key?: string
}
export function issue(o: Issue = {}): string {
  const id = o.id ?? ASSERTION, at = o.at ?? NOW
  const irt = o.inResponseTo === undefined ? REQ : o.inResponseTo
  const off = at + LIFETIME
  const body = [
    "Assertion ID=" + id,
    `  Issuer Value=${IDP}`,
    `  Subject NameID=${o.nameId ?? "alice@example.com"}`,
    `    SubjectConfirmationData Recipient=${o.recipient ?? ACS} NotOnOrAfter=${o.notOnOrAfter ?? off}${irt === null ? "" : ` InResponseTo=${irt}`}`,
    `  Conditions NotBefore=${o.notBefore ?? at - 60} NotOnOrAfter=${o.notOnOrAfter ?? off}`,
    `    Audience Value=${o.audience ?? SP}`,
    `  AuthnStatement AuthnInstant=${at - 10}`,
    `  Attribute Name=role Value=${o.role ?? "editor"}`,
  ]
  const digest = digestOf(canon(parse(body.join("\n"))!, 0)) // the digest of the assertion without its signature
  const sig = sign(o.key ?? KEY, signedInfo(id, digest))
  const head = `Response ID=${RESPONSE}${irt === null ? "" : ` InResponseTo=${irt}`} Destination=${ACS}`
  const signature = `  Signature Reference=${id} Digest=${digest} SignatureValue=${sig}`
  return [head, ...[body[0], signature, ...body.slice(1)].map((l) => "  " + l)].join("\n")
}

/** Mallory's attacks, built from a genuine signed document of his own. All are toys for the page: the safe verifier refuses them. */
export const MALLORY_ID = "_5c77e0"
export const mallory = (o: Issue = {}) => issue({ id: MALLORY_ID, nameId: "mallory@example.com", role: "viewer", ...o })
const indentBy = (text: string, n: number) => text.split("\n").map((l) => "  ".repeat(n) + l).join("\n")
/** Wrapping: a made-up assertion for alice goes where the app looks; Mallory's genuine signed one is hidden in an Extensions element. */
export function wrapped(): string {
  const real = mallory().split("\n").slice(1).join("\n")
  const evil = issue({ id: "_evil01", nameId: "alice@example.com", role: "admin" }).split("\n").slice(1)
    .filter((l) => !l.trimStart().startsWith("Signature ")).join("\n")
  return [mallory().split("\n")[0], evil, "  Extensions", indentBy(real, 1)].join("\n")
}
/** The same, with the made-up assertion given the signed assertion's own ID. */
export function duplicateId(): string {
  const doc = wrapped()
  return doc.replace("Assertion ID=_evil01", `Assertion ID=${MALLORY_ID}`)
}
/** A genuine document for Mallory in which only the name is changed. The digest no longer fits. */
export const edited = () => mallory().replace("mallory@example.com", "alice@example.com")

// ---- The service provider: the checks, in order ----
export const STEPS = [
  { id: "parse", label: "Read the document" },
  { id: "ids", label: "Every ID is unique" },
  { id: "shape", label: "One assertion, straight under the response" },
  { id: "reference", label: "A signature inside the assertion names the assertion" },
  { id: "signature", label: "The digest and the signature value match" },
  { id: "issuer", label: "Issuer is our identity provider" },
  { id: "time", label: "The time windows hold (conditions and confirmation)" },
  { id: "audience", label: "Audience is us" },
  { id: "recipient", label: "Recipient is our ACS URL" },
  { id: "reply", label: "InResponseTo is a request we sent" },
  { id: "replay", label: "This assertion ID was not used before" },
] as const
export type StepId = (typeof STEPS)[number]["id"]
export type Status = "pass" | "fail" | "skipped" | "unreached"
export type Row = { id: StepId; label: string; status: Status; note: string }
export type Verdict = { accepted: boolean; reason: string; rows: Row[]; nameId: string | null; role: string | null; read: string | null }
export type Ctx = {
  now: number
  pending: Set<string> // request IDs we sent for this browser session and have not yet seen answered
  seen: Map<string, number> // assertion IDs already used, kept until they expire
  allowUnsolicited: boolean // IdP-initiated logins
  skip: StepId[] // for the labs only: checks a careless app leaves out
  read: "covered" | "first" // which assertion the app reads after the checks: the one the signature covers, or the first in the document
  lenient: boolean // for the labs only: a lookup by ID that takes the last match instead of refusing duplicates
}
export const newCtx = (o: Partial<Ctx> = {}): Ctx => ({ now: ARRIVES, pending: new Set([REQ]), seen: new Map(), allowUnsolicited: false, skip: [], read: "covered", lenient: false, ...o })

export function verify(text: string, ctx: Ctx): Verdict {
  const rows: Row[] = STEPS.map((s) => ({ id: s.id, label: s.label, status: "unreached", note: "" }))
  const set = (id: StepId, status: Status, note = "") => { const r = rows.find((x) => x.id === id)!; r.status = status; r.note = note; return status === "fail" }
  const stop = (reason: string): Verdict => ({ accepted: false, reason, rows, nameId: null, role: null, read: null })
  const run = (id: StepId, test: () => string | null, ok = ""): string | null => {
    if (ctx.skip.includes(id)) { set(id, "skipped"); return null }
    const bad = test()
    if (bad) { set(id, "fail", bad); return bad }
    set(id, "pass", ok)
    return null
  }
  const fail = (id: StepId, bad: string | null) => (bad ? stop(`${id}: ${bad}`) : null)

  const els = parse(text)
  if (!els || els[0].name !== "Response") { set("parse", "fail", "not a response document"); return stop("parse: not a response document") }
  set("parse", "pass", `${els.length} elements`)

  // 2. IDs: a lookup by ID must find exactly one element.
  const ids = els.map((e) => attr(e, "ID")).filter((x): x is string => x !== undefined)
  let r = fail("ids", run("ids", () => { const d = ids.find((x, i) => ids.indexOf(x) !== i); return d ? `ID ${d} appears twice` : null }, `${ids.length} IDs, all different`))
  if (r) return r

  // 3. Shape: one Assertion, and it is a direct child of the Response.
  const assertions = els.map((e, i) => (e.name === "Assertion" ? i : -1)).filter((i) => i >= 0)
  r = fail("shape", run("shape", () => (assertions.length !== 1 ? `${assertions.length} assertions` : els[assertions[0]].depth !== 1 ? "the assertion is not a direct child of the response" : null), "one assertion, depth 1"))
  if (r) return r

  // 4. Reference: the signature sits inside the assertion and names it; look it up by ID, and take only that element.
  let covered = -1
  r = fail("reference", run("reference", () => {
    const sig = assertions.map((a) => find(els, a, "Signature")).find((s) => s >= 0)
    if (sig === undefined) return "no signature"
    const ref = attr(els[sig], "Reference") ?? ""
    const hits = els.map((e, i) => (attr(e, "ID") === ref ? i : -1)).filter((i) => i >= 0)
    if (hits.length === 0) return `nothing has ID ${ref}`
    covered = ctx.lenient ? hits[hits.length - 1] : hits[0]
    if (els[covered].name !== "Assertion") return `ID ${ref} is a ${els[covered].name}, not an assertion`
    const inside = find(els, covered, "Signature")
    if (inside < 0 || attr(els[inside], "Reference") !== ref) return "the signature is not inside the element it names"
    return null
  }, "signature inside the assertion names its ID"))
  if (r) return r

  // 5. Signature: digest of the canonical element, then the signature value over the signed info.
  const sigAt = covered >= 0 ? find(els, covered, "Signature") : -1
  const sigEl = sigAt >= 0 ? els[sigAt] : undefined
  r = fail("signature", run("signature", () => {
    if (!sigEl || covered < 0) return "nothing to check"
    const digest = digestOf(canon(els, covered))
    if (digest !== attr(sigEl, "Digest")) return "the digest does not fit the element"
    const want = sign(KEY, signedInfo(attr(sigEl, "Reference")!, attr(sigEl, "Digest")!))
    return want === attr(sigEl, "SignatureValue") ? null : "the signature value is wrong"
  }, "digest fits, signature value fits"))
  if (r) return r

  // From here on the app reads only one element: the covered assertion (unless a lab makes it read the first one).
  const at = ctx.read === "first" || covered < 0 ? assertions[0] : covered
  if (at === undefined) return stop("no assertion to read")
  const get = (name: string, k: string) => { const j = find(els, at, name); return j < 0 ? undefined : attr(els[j], k) }
  const num = (v: string | undefined) => (v === undefined ? NaN : Number(v))

  r = fail("issuer", run("issuer", () => (get("Issuer", "Value") === IDP ? null : `issuer is ${get("Issuer", "Value")}`), IDP))
  if (r) return r
  r = fail("time", run("time", () => {
    const nb = num(get("Conditions", "NotBefore")), na = num(get("Conditions", "NotOnOrAfter"))
    if (!(nb <= ctx.now + SKEW)) return "not yet valid"
    if (!(ctx.now - SKEW < na)) return "expired"
    return ctx.now - SKEW < num(get("SubjectConfirmationData", "NotOnOrAfter")) ? null : "confirmation expired"
  }, `valid ${num(get("Conditions", "NotBefore"))} to ${num(get("Conditions", "NotOnOrAfter"))}, now ${ctx.now}, slack ${SKEW} s`))
  if (r) return r
  r = fail("audience", run("audience", () => (get("Audience", "Value") === SP ? null : `audience is ${get("Audience", "Value")}`), SP))
  if (r) return r
  r = fail("recipient", run("recipient", () => (get("SubjectConfirmationData", "Recipient") === ACS ? null : `recipient is ${get("SubjectConfirmationData", "Recipient")}`), ACS))
  if (r) return r
  const irt = get("SubjectConfirmationData", "InResponseTo")
  r = fail("reply", run("reply", () => {
    if (irt === undefined) return ctx.allowUnsolicited ? null : "no InResponseTo: nobody asked for this"
    return ctx.pending.has(irt) ? null : `we sent no request ${irt}`
  }, irt === undefined ? "no InResponseTo, IdP-initiated login allowed" : `request ${irt} was ours`))
  if (r) return r
  const aid = attr(els[at], "ID")!
  r = fail("replay", run("replay", () => (ctx.seen.has(aid) ? `${aid} was already used` : null), `${aid} is new`))
  if (r) return r

  if (irt !== undefined) ctx.pending.delete(irt) // a request is answered once
  ctx.seen.set(aid, num(get("Conditions", "NotOnOrAfter")) + SKEW) // keep the ID until the assertion could no longer pass the time check
  return { accepted: true, reason: "accepted", rows, nameId: get("Subject", "NameID") ?? null, role: role(els, at), read: aid }
}

const role = (els: El[], at: number) => {
  const j = els.findIndex((e, i) => i > at && i < end(els, at) && e.name === "Attribute" && attr(e, "Name") === "role")
  return j < 0 ? null : attr(els[j], "Value") ?? null
}

/** Forget used assertion IDs whose time is over. */
export function prune(seen: Map<string, number>, now: number) {
  for (const [id, until] of seen) if (until <= now) seen.delete(id)
}

// ---- The attacks of the break-it lab and the listing ----
export const ATTACKS: { id: string; label: string; doc: () => string; twice?: boolean; ctx?: Partial<Ctx> }[] = [
  { id: "wrap", label: "Wrapping: a made-up assertion for alice first, Mallory's genuine signed one hidden in Extensions", doc: wrapped },
  { id: "dup", label: "Two elements with the signed assertion's own ID", doc: duplicateId },
  { id: "edit", label: "Mallory's genuine assertion with the name changed to alice", doc: edited },
  { id: "aud", label: "A genuine assertion made for the wiki, not for this app", doc: () => issue({ audience: OTHER_SP }) },
  { id: "rcp", label: "A genuine assertion for this app's name but for the staging site's ACS URL", doc: () => issue({ recipient: STAGING_ACS }) },
  { id: "old", label: "A genuine assertion captured ten minutes ago", doc: () => issue({ at: NOW - 600 }) },
  { id: "replay", label: "alice's genuine response, posted a second time", doc: () => issue(), twice: true },
  { id: "replay-idp", label: "A genuine IdP-initiated assertion (no request), posted a second time", doc: () => issue({ inResponseTo: null }), twice: true, ctx: { allowUnsolicited: true } },
  { id: "unsol", label: "A genuine assertion for Mallory's own login, pushed into alice's browser", doc: () => mallory({ inResponseTo: "_c5510e" }) },
]
export const attackVerdict = (a: (typeof ATTACKS)[number], o: Partial<Ctx> = {}): Verdict => {
  const ctx = newCtx({ ...a.ctx, ...o })
  if (a.twice) verify(a.doc(), ctx)
  return verify(a.doc(), ctx)
}
