// Checks lib/saml.ts: SHA-256 and HMAC-SHA-256 against published vectors and node:crypto, canonical form, the signature,
// every verification step in order, and each attack the lesson shows.
import assert from "node:assert/strict"
import { createHash, createHmac } from "node:crypto"
import {
  ACS, ARRIVES, ASSERTION, ATTACKS, IDP, KEY, MALLORY_ID, NOW, REQ, SKEW, SP, STEPS,
  attackVerdict, canon, digestOf, duplicateId, edited, issue, mallory, newCtx, parse, prune, sign, signedInfo, verify, wrapped,
} from "../saml.ts"

// FIPS 180-4 / NIST example: SHA-256("abc")
assert.equal(digestOf("abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad", "FIPS 180-4 SHA-256 of abc")
// RFC 4231 section 4.3, test case 2: key "Jefe", data "what do ya want for nothing?"
assert.equal(sign("Jefe", "what do ya want for nothing?"), "5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843", "RFC 4231 case 2")
// node:crypto agrees on our own values
const doc = issue()
const els = parse(doc)!
assert.equal(digestOf("Assertion ID=x"), createHash("sha256").update("Assertion ID=x").digest("hex"))
assert.equal(sign(KEY, "abc"), createHmac("sha256", KEY).update("abc").digest("hex"))

// the document: 10 lines, the assertion is element 1, the signature is inside it and is left out of its own digest
assert.equal(els.length, 10)
assert.equal(els[1].name, "Assertion")
const canonical = canon(els, 1)
assert.ok(!canonical.includes("Signature"), "canonical form leaves the enveloped signature out")
assert.ok(canonical.startsWith("Assertion ID=_a81c05\n  Issuer Value="), "indent counted from the element")
const sigLine = doc.split("\n").find((l) => l.includes("Signature "))!
assert.equal(sigLine.match(/Digest=([0-9a-f]+)/)![1], digestOf(canonical), "digest in the document is the digest of the canonical text")
assert.equal(sigLine.match(/SignatureValue=([0-9a-f]+)/)![1], createHmac("sha256", KEY).update(signedInfo(ASSERTION, digestOf(canonical))).digest("hex"))

// the good login passes all eleven steps in order and signs in alice
const ctx = newCtx()
const v = verify(doc, ctx)
assert.ok(v.accepted && v.nameId === "alice@example.com" && v.role === "editor" && v.read === ASSERTION)
assert.deepEqual(v.rows.map((r) => r.id), STEPS.map((s) => s.id))
assert.ok(v.rows.every((r) => r.status === "pass"))
assert.ok(!ctx.pending.has(REQ), "the request is used up")
assert.equal(ctx.seen.get(ASSERTION), NOW + 240 + SKEW, "the assertion ID is kept until it can no longer pass the time check")
prune(ctx.seen, NOW + 240 + SKEW - 1); assert.equal(ctx.seen.size, 1)
prune(ctx.seen, NOW + 240 + SKEW); assert.equal(ctx.seen.size, 0)

// the same assertion moved to another place has the same canonical text (that is what makes wrapping possible)
const moved = parse(wrapped())!
const at = moved.findIndex((e) => attr0(e, "ID") === MALLORY_ID)
function attr0(e: { attrs: [string, string][] }, k: string) { return e.attrs.find(([a]) => a === k)?.[1] }
assert.equal(canon(moved, at), canon(parse(mallory())!, 1), "moving an element does not change its canonical text")

// every attack is refused, at the step the lesson names
const want: Record<string, string> = {
  wrap: "shape: 2 assertions",
  dup: `ids: ID ${MALLORY_ID} appears twice`,
  edit: "signature: the digest does not fit the element",
  aud: "audience: audience is https://wiki.example.com/saml/metadata",
  rcp: "recipient: recipient is https://staging.example.com/saml/acs",
  old: "time: expired",
  replay: "reply: we sent no request _9d2e41",
  "replay-idp": "replay: _a81c05 was already used",
  unsol: "reply: we sent no request _c5510e",
}
for (const a of ATTACKS) assert.equal(attackVerdict(a).reason, want[a.id], a.id)
// a tampered digest field, a wrong key, and one changed character in the signature value are refused
assert.equal(verify(issue({ key: "mallory-key" }), newCtx()).reason, "signature: the signature value is wrong")
assert.equal(verify(doc.replace(/SignatureValue=(.)/, (_, c) => `SignatureValue=${c === "0" ? "1" : "0"}`), newCtx()).reason.startsWith("signature"), true)
// edge input: empty, wrong root, bad indent, no signature
for (const bad of ["", "Assertion ID=x", "Response ID=x\n   Assertion ID=y"]) assert.equal(verify(bad, newCtx()).accepted, false, JSON.stringify(bad))
assert.equal(verify(doc.split("\n").filter((l) => !l.includes("Signature ")).join("\n"), newCtx()).reason, "reference: no signature")
// time edges: NotOnOrAfter is exclusive, and the slack is the same both ways
assert.equal(verify(doc, newCtx({ now: NOW + 240 + SKEW - 1 })).accepted, true)
assert.equal(verify(doc, newCtx({ now: NOW + 240 + SKEW })).reason, "time: expired")
assert.equal(verify(doc, newCtx({ now: NOW - 60 - SKEW })).accepted, true)
assert.equal(verify(doc, newCtx({ now: NOW - 60 - SKEW - 1 })).reason, "time: not yet valid")
// IdP-initiated: refused by default, accepted when allowed, and then a replay is stopped by the ID list
const idp = issue({ inResponseTo: null })
assert.equal(verify(idp, newCtx()).reason, "reply: no InResponseTo: nobody asked for this")
const c2 = newCtx({ allowUnsolicited: true })
assert.equal(verify(idp, c2).accepted, true)
assert.equal(verify(idp, c2).reason, "replay: _a81c05 was already used")
// a careless app (the lab's profiles) lets the attacks in
const naive = { skip: ["ids", "shape"] as const, lenient: true, read: "first" as const }
for (const id of ["wrap", "dup"]) {
  const r = attackVerdict(ATTACKS.find((a) => a.id === id)!, { skip: [...naive.skip], lenient: true, read: "first" })
  assert.ok(r.accepted && r.nameId === "alice@example.com" && r.role === "admin", `${id} gets in when the app reads the first assertion`)
}
assert.equal(attackVerdict(ATTACKS.find((a) => a.id === "wrap")!, { skip: ["shape"], read: "covered" }).nameId, "mallory@example.com", "reading the covered one signs in only mallory, as himself")
for (const [id, skip] of [["aud", ["audience"]], ["rcp", ["recipient"]], ["old", ["time"]], ["unsol", ["reply"]], ["replay-idp", ["replay"]], ["replay", ["reply", "replay"]]] as const)
  assert.equal(attackVerdict(ATTACKS.find((a) => a.id === id)!, { skip: [...skip] }).accepted, true, `${id} gets in without the ${skip.join(" and ")} check`)
// each of the two checks alone still stops the ordinary replay
assert.equal(attackVerdict(ATTACKS.find((a) => a.id === "replay")!, { skip: ["reply"] }).reason, "replay: _a81c05 was already used")
assert.equal(attackVerdict(ATTACKS.find((a) => a.id === "replay")!, { skip: ["replay"] }).reason, "reply: we sent no request _9d2e41")
assert.equal(IDP.startsWith("https://login.example.com"), true)
assert.ok(ARRIVES > NOW && SP.startsWith("https://") && ACS.startsWith("https://"))
assert.ok(edited().includes("alice@example.com") && duplicateId().split("\n").filter((l) => l.includes(`ID=${MALLORY_ID}`)).length === 2)
console.log("saml lib: ok")
