// A model of a SAML 2.0 login: a signed assertion and the checks an app runs, in order. Not real XML: use a maintained SAML library in production. Node built-ins only.
import { createHash, createHmac, timingSafeEqual } from "node:crypto"

const IDP = "https://login.example.com/idp" // the identity provider's entity ID
const SP = "https://app.example.com/saml/metadata" // our entity ID: the audience an assertion must name
const ACS = "https://app.example.com/saml/acs" // our assertion consumer service: where the response is posted
const KEY = "idp-signing-key-4f9a2c" // a MODEL: real SAML signs with the IdP's RSA or ECDSA private key and checks with its public key
const NOW = 1700000000 // the moment the assertion is made
const ARRIVES = NOW + 5 // the moment it reaches the app
const SKEW = 30 // seconds of slack for clocks that disagree
const REQ = "_9d2e41" // the AuthnRequest alice's login started with

// @step parse
type El = { depth: number; name: string; attrs: [string, string][] }

// One element per line, two spaces per level, then name key=value ... Anything else is refused.
function parse(text: string): El[] | null {
  const els: El[] = []
  for (const raw of text.split("\n")) {
    if (raw.trim() === "") continue
    const indent = raw.length - raw.trimStart().length
    const words = raw.trim().split(" ")
    const depth = indent / 2
    const tooDeep = depth > (els.length ? els[els.length - 1].depth + 1 : 0)
    if (indent % 2 || tooDeep || words.slice(1).some((w) => !w.includes("="))) return null // @note A line that is not well formed makes the whole document invalid.
    els.push({ depth, name: words[0], attrs: words.slice(1).map((w) => [w.slice(0, w.indexOf("=")), w.slice(w.indexOf("=") + 1)]) })
  }
  return els
}

function end(els: El[], i: number): number {
  let j = i + 1
  while (j < els.length && els[j].depth > els[i].depth) j++ // @note An element owns every line below it that is indented further.
  return j
}

const attr = (e: El, key: string) => e.attrs.find(([k]) => k === key)?.[1]

// The attribute `key` of the first element called `name` below element i.
function get(els: El[], i: number, name: string, key: string): string | undefined {
  for (let j = i + 1; j < end(els, i); j++) if (els[j].name === name) return attr(els[j], key)
  return undefined
}
// @end

// @step canon
const line = (e: El, base: number) => "  ".repeat(e.depth - base) + [e.name, ...e.attrs.map(([k, v]) => `${k}=${v}`)].join(" ")

// The exact text a signature covers: element i and everything below it, the Signature inside it left out.
function canon(els: El[], i: number): string {
  const out: string[] = []
  for (let j = i; j < end(els, i); j++) {
    if (j > i && els[j].name === "Signature") {
      j = end(els, j) - 1 // @note The enveloped-signature rule: a signature never covers itself.
      continue
    }
    out.push(line(els[j], els[i].depth)) // @note The indent is counted from this element, so moving it deeper changes nothing.
  }
  return out.join("\n")
}
// @end

// @step sign
const digestOf = (text: string) => createHash("sha256").update(text).digest("hex") // @note Step one of XML-DSig: a hash of the exact referenced element.

const sign = (info: string) => createHmac("sha256", KEY).update(info).digest("hex") // @note Step two: sign the small SignedInfo that holds the reference and the digest, not the document.
// @end

// @step issue
type Opts = { id?: string; name?: string; role?: string; audience?: string; recipient?: string; irt?: string | null; at?: number }

// What the identity provider sends: a response holding one assertion, with its signature inside it.
function issue(o: Opts = {}): string {
  const { id = "_a81c05", name = "alice@example.com", role = "editor", audience = SP, recipient = ACS, at = NOW } = o
  const irt = o.irt === undefined ? REQ : o.irt
  const off = at + 240
  const body = [
    `Assertion ID=${id}`,
    `  Issuer Value=${IDP}`,
    `  Subject NameID=${name}`,
    `    SubjectConfirmationData Recipient=${recipient} NotOnOrAfter=${off}` + (irt ? ` InResponseTo=${irt}` : ""),
    `  Conditions NotBefore=${at - 60} NotOnOrAfter=${off}`,
    `    Audience Value=${audience}`,
    `  AuthnStatement AuthnInstant=${at - 10}`,
    `  Attribute Name=role Value=${role}`,
  ]
  const digest = digestOf(canon(parse(body.join("\n"))!, 0)) // @note Hash the assertion first, without any signature in it.
  const signature = `  Signature Reference=${id} Digest=${digest} SignatureValue=${sign(`Reference=${id};Digest=${digest}`)}`
  const head = "Response ID=_b30c77" + (irt ? ` InResponseTo=${irt}` : "") + ` Destination=${ACS}`
  return [head, ...[body[0], signature, ...body.slice(1)].map((l) => "  " + l)].join("\n") // @note Then put the signature inside the assertion, as its first child.
}
// @end

// @step verify
type Row = [string, string, string]

// Run every check in order and stop at the first that fails. Returns the rows, then the name and role, or null for both.
function verify(text: string, now: number, pending: Set<string>, seen: Map<string, number>, allowUnsolicited: boolean): [Row[], string | null, string | null] {
  const rows: Row[] = []
  const refused = (name: string, bad: string | null | undefined, ok = "") => {
    rows.push([name, bad ? "FAIL" : "pass", bad || ok])
    return !!bad
  }
  const no: [Row[], null, null] = [rows, null, null]

  const els = parse(text)
  if (refused("parse", els && els[0].name === "Response" ? null : "not a response document", `${els?.length ?? 0} elements`)) return no
  const ids = els!.map((e) => attr(e, "ID")).filter((x): x is string => x !== undefined)
  const dup = ids.find((x, i) => ids.indexOf(x) !== i)
  if (refused("ids", dup ? `ID ${dup} appears twice` : null, `${ids.length} IDs, all different`)) return no // @note A lookup by ID must find exactly one element, or two readers can pick different ones.
  const asserts = els!.flatMap((e, i) => (e.name === "Assertion" ? [i] : []))
  const shape = asserts.length !== 1 ? `${asserts.length} assertions` : els![asserts[0]].depth !== 1 ? "the assertion is not a direct child of the response" : null
  if (refused("shape", shape, "one assertion, depth 1")) return no
  const a = asserts[0] // @note From here on the app reads this one element and nothing else in the document.
  let sig = -1
  for (let j = a + 1; j < end(els!, a) && sig < 0; j++) if (els![j].name === "Signature") sig = j
  const ref = sig >= 0 ? attr(els![sig], "Reference") : undefined
  if (refused("reference", sig >= 0 && ref === attr(els![a], "ID") ? null : "the signature does not name this assertion", "signature inside the assertion names its ID")) return no
  const digest = digestOf(canon(els!, a))
  const want = Buffer.from(sign(`Reference=${ref};Digest=${attr(els![sig], "Digest")}`))
  const have = Buffer.from(attr(els![sig], "SignatureValue")!)
  const bad = digest !== attr(els![sig], "Digest") ? "the digest does not fit the element" : want.length !== have.length || !timingSafeEqual(want, have) ? "the signature value is wrong" : null // @note Compare in constant time, like any secret check.
  if (refused("signature", bad, "digest fits, signature value fits")) return no
  const issuer = get(els!, a, "Issuer", "Value")
  if (refused("issuer", issuer === IDP ? null : `issuer is ${issuer}`, IDP)) return no
  const nb = Number(get(els!, a, "Conditions", "NotBefore")), na = Number(get(els!, a, "Conditions", "NotOnOrAfter"))
  const conf = Number(get(els!, a, "SubjectConfirmationData", "NotOnOrAfter"))
  const late = nb > now + SKEW ? "not yet valid" : now - SKEW >= na ? "expired" : now - SKEW >= conf ? "confirmation expired" : null
  if (refused("time", late, `valid ${nb} to ${na}, now ${now}, slack ${SKEW} s`)) return no // @note NotOnOrAfter is the first moment it is no longer good, so a time equal to it fails.
  const aud = get(els!, a, "Audience", "Value")
  if (refused("audience", aud === SP ? null : `audience is ${aud}`, SP)) return no
  const rcp = get(els!, a, "SubjectConfirmationData", "Recipient")
  if (refused("recipient", rcp === ACS ? null : `recipient is ${rcp}`, ACS)) return no
  const irt = get(els!, a, "SubjectConfirmationData", "InResponseTo")
  const why = irt === undefined ? (allowUnsolicited ? null : "no InResponseTo: nobody asked for this") : pending.has(irt) ? null : `we sent no request ${irt}`
  if (refused("reply", why, irt === undefined ? "no InResponseTo, IdP-initiated login allowed" : `request ${irt} was ours`)) return no // @note A response must answer a request this browser's session made. Without one, only if IdP-initiated logins are on.
  const aid = attr(els![a], "ID")!
  if (refused("replay", seen.has(aid) ? `${aid} was already used` : null, `${aid} is new`)) return no // @note The ID list is what stops a captured response with no request in it.
  if (irt !== undefined) pending.delete(irt) // @note A request is answered once.
  seen.set(aid, na + SKEW) // @note Keep the ID until the assertion could no longer pass the time check, then forget it.
  const role = els!.slice(a + 1, end(els!, a)).find((e) => e.name === "Attribute" && attr(e, "Name") === "role")
  return [rows, get(els!, a, "Subject", "NameID") ?? null, role ? attr(role, "Value")! : null]
}

const outcome = (rows: Row[], name: string | null, role: string | null) =>
  name ? `accepted ${name}` + (role ? ` role=${role}` : "") : `refused ${rows[rows.length - 1][0]}: ${rows[rows.length - 1][2]}`
// @end

// @step attacks
const MALLORY = "_5c77e0", MAIL = "mallory@example.com"
const mallory = (o: Opts = {}) => issue({ id: MALLORY, name: MAIL, role: "viewer", ...o })

function wrapped(): string {
  const real = mallory().split("\n") // @note Mallory has a genuine account, so the IdP really signed this assertion for him.
  const evil = issue({ id: "_evil01", role: "admin" }).split("\n").slice(1).filter((l) => !l.includes("Signature ")) // @note A made-up assertion for alice, with no signature.
  return [real[0], ...evil, "  Extensions", ...real.slice(1).map((l) => "  " + l)].join("\n") // @note The made-up one goes where an app looks. The signed one is hidden one level deeper.
}

function digestOfId(doc: string, id: string): string {
  const els = parse(doc)!
  return digestOf(canon(els, els.findIndex((e) => attr(e, "ID") === id)))
}

function run(label: string, doc: string, times = 1, allow = false) {
  const pending = new Set([REQ]), seen = new Map<string, number>() // @note Each case starts from a fresh app state: one pending request, no used IDs.
  let result: ReturnType<typeof verify> = [[], null, null]
  for (let i = 0; i < times; i++) result = verify(doc, ARRIVES, pending, seen, allow)
  console.log(`${label.padEnd(23)}: ${outcome(...result)}`)
}

console.log("moved into Extensions:", digestOfId(wrapped(), MALLORY) === digestOfId(mallory(), MALLORY) ? "digest unchanged" : "digest changed")
run("alice, first post", issue())
run("wrapped assertion", wrapped())
run("duplicate ID", wrapped().replace("ID=_evil01", `ID=${MALLORY}`))
run("edited name", mallory().replace(MAIL, "alice@example.com"))
run("another app's audience", issue({ audience: "https://wiki.example.com/saml/metadata" }))
run("another ACS URL", issue({ recipient: "https://staging.example.com/saml/acs" }))
run("captured long ago", issue({ at: NOW - 600 }))
run("posted twice", issue(), 2)
run("IdP-initiated, off", issue({ irt: null }))
run("IdP-initiated, twice", issue({ irt: null }), 2, true)
run("pushed into alice", mallory({ irt: "_c5510e" }))
// @end
