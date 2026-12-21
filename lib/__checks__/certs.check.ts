// Checks lib/certs.ts. Run: node lib/__checks__/certs.check.ts
// The toy certificates use the toy Schnorr signature, so their numbers have no outside vectors; what is checked here is the behaviour:
// every check passes on the good chain, every edit and every attack is refused by the check the lesson names, and the `chain` listing prints what lib says.
// The name rules are compared with OpenSSL's own (through node:crypto, X509Certificate.checkHost) on a real wildcard certificate,
// and the real test certificates of the `x509` listing are read back with node:crypto to confirm what the lesson says about them.
// Sources: RFC 5280 section 6.1 (path validation), RFC 9525 section 6.3 (wildcards: the whole leftmost label, one label), https://www.rfc-editor.org/rfc/rfc9525
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { X509Certificate } from "node:crypto"
import * as C from "../certs.ts"

const ok = (chain: C.Cert[], host = C.HOST, now = C.NOW, store = C.STORE, skip: C.CheckId[] = []) => C.validate(chain, host, now, store, skip)
const fail = (r: ReturnType<typeof ok>) => C.firstFailure(r)

// ---- the running example, pinned ----
const nums = (c: C.Cert) => [c.key.x, c.key.y, c.sig.R!.x, c.sig.R!.y, c.sig.s].map(Number)
assert.deepEqual(nums(C.root), [13, 10, 16, 13, 6])
assert.deepEqual(nums(C.issuing), [0, 6, 3, 1, 15])
assert.deepEqual(nums(C.bank), [16, 4, 13, 10, 18])
assert.deepEqual(nums(C.malloryRoot), [3, 1, 9, 16, 18])
assert.deepEqual(nums(C.forged), [3, 1, 9, 1, 3])
assert.equal((Date.parse(C.bank.to) - Date.parse(C.bank.from)) / 864e5, 90, "the leaf lives 90 days")
assert.equal(C.tbs(C.bank), "subject=bank.example\nnames=bank.example,www.bank.example\nkey=16,4\nissuer=Example Issuing CA\nfrom=2026-12-10\nto=2027-03-10\nca=false\npathLen=none")

// ---- the good chain passes every check ----
const good = ok(C.SENT)
assert.ok(good.ok)
assert.deepEqual(C.summary(good.results).map((r) => r.check), ["signature", "issuer", "dates", "ca", "pathLen", "name", "trust"])
assert.equal(good.path.length, 3)
assert.ok(ok(C.SENT, "www.bank.example").ok)

// ---- the four rejections of the listings ----
assert.equal(fail(ok(C.SENT, "evil.example")), "name")
assert.equal(fail(ok(C.SENT, C.HOST, "2027-03-11")), "dates")
assert.equal(fail(ok(C.SENT, C.HOST, "2026-12-09")), "dates", "not yet valid")
assert.equal(fail(ok(C.SENT, C.HOST, "2027-03-10")), null, "the last day still counts")
assert.equal(fail(ok(C.SENT, C.HOST, C.NOW, [C.malloryRoot])), "trust")
assert.equal(fail(ok([{ ...C.bank, to: "2040-01-01" }, C.issuing])), "signature")
assert.equal(fail(ok([C.forged, C.bank, C.issuing], "shop.example")), "ca")
// the forged certificate's signature is genuine under the bank's leaf key: only the CA flag (and the path length) stop it
assert.ok(C.signedBy(C.forged, C.bank))
assert.ok(!ok([C.forged, C.bank, C.issuing], "shop.example", C.NOW, C.STORE, ["ca"]).ok, "path length 0 on the issuing CA still stops it")
assert.equal(fail(ok([C.forged, C.bank, C.issuing], "shop.example", C.NOW, C.STORE, ["ca"])), "pathLen")
assert.ok(ok([C.forged, C.bank, C.issuingOpen], "shop.example", C.NOW, C.STORE, ["ca"]).ok, "with no path length and no CA check, the forgery is accepted")
assert.equal(fail(ok([C.forged, C.bank, C.issuingOpen], "shop.example")), "ca")
assert.ok(!ok([C.forged, C.bank, C.issuingOpen], "shop.example", C.NOW, C.STORE, ["pathLen"]).ok, "the CA flag alone also stops it")
// the second certificate in the chain has to be a CA, so a chain whose middle is a leaf is refused
assert.equal(fail(ok([C.bank, C.bank])), "issuer")

// ---- every edit of the lab breaks a signature (or the trust lookup), for the leaf and for the intermediate ----
for (const which of [0, 1] as const) for (const e of C.EDITS) {
  const r = ok(C.edited(which, e))
  assert.ok(!r.ok, `${which} ${e.id} is refused`)
  const sum = C.summary(r.results).filter((x) => !x.ok).map((x) => x.check)
  assert.ok(sum.includes("signature") || sum.includes("trust"), `${which} ${e.id}: ${sum}`)
}
// skipping the signature check lets a plain edit of the dates through
assert.ok(ok(C.edited(0, C.EDITS.find((e) => e.id === "to")!), C.HOST, C.NOW, C.STORE, ["signature"]).ok)

// ---- names: RFC 9525 section 6.3 and OpenSSL ----
const cases: [string, string, boolean][] = [
  ["bank.example", "bank.example", true], ["Bank.Example", "bank.example", true], ["bank.example", "www.bank.example", false],
  ["*.bank.example", "www.bank.example", true], ["*.bank.example", "bank.example", false], ["*.bank.example", "a.b.bank.example", false],
  ["*.bank.example", ".bank.example", false], ["*.bank.example", "evil.example", false], ["w*.bank.example", "www.bank.example", false],
  ["www.*.example", "www.bank.example", false], ["*", "bank", true], ["*.example", "bank.example", true], ["bank.*", "bank.example", false],
]
for (const [p, h, want] of cases) assert.equal(C.hostMatches(p, h), want, `${p} vs ${h}`)
const wild = new X509Certificate(`-----BEGIN CERTIFICATE-----
MIIBKTCB0KADAgECAgEJMAoGCCqGSM49BAMCMA8xDTALBgNVBAMMBHdpbGQwHhcN
MjYwMTAxMDAwMDAwWhcNMzYwMTAxMDAwMDAwWjAPMQ0wCwYDVQQDDAR3aWxkMFkw
EwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEmzxWfH5u5M+IMLAYer4BJ8mYqh1p5Q50
1i33BYF3X4umUwNFJG3oUJ/CuZZ+QUWjYuPnR6zWsMrKULJUUWdW8KMdMBswGQYD
VR0RBBIwEIIOKi5iYW5rLmV4YW1wbGUwCgYIKoZIzj0EAwIDSAAwRQIhAOCdmDaD
g8ObKj2XW22wNUcWOx46pUJ1ZtRvqqITcq95AiBMhGRUbo0o2N/BFUyhikFPBnBE
Ga/VWetcTsjVujHpkw==
-----END CERTIFICATE-----
`)
for (const h of ["www.bank.example", "bank.example", "a.b.bank.example", "evil.example", "WWW.BANK.EXAMPLE"]) {
  assert.equal(!!wild.checkHost(h), C.hostMatches("*.bank.example", h), `OpenSSL agrees on ${h}`)
}

// ---- the real certificates of the x509 listing ----
const src = readFileSync("content/lessons/computer-science/cryptography/signatures/certificates/code/x509.ts", "utf8")
const pems = [...src.matchAll(/`(-----BEGIN CERTIFICATE-----[^`]+)`/g)].map((m) => new X509Certificate(m[1]))
assert.equal(pems.length, 5)
const [root, issuing, bank, mallory, shop] = pems
assert.ok(root.ca && issuing.ca && !bank.ca && mallory.ca && !shop.ca)
assert.ok(bank.verify(issuing.publicKey) && issuing.verify(root.publicKey) && root.verify(root.publicKey))
assert.ok(shop.verify(bank.publicKey), "the shop certificate really is signed by the bank's leaf key")
assert.ok(!bank.verify(root.publicKey))
assert.equal(bank.subjectAltName, "DNS:bank.example, DNS:www.bank.example")
assert.equal((Date.parse(bank.validTo) - Date.parse(bank.validFrom)) / 864e5, 90)
assert.equal(new Date(bank.validFrom).toISOString().slice(0, 10), C.bank.from, "toy and real leaf share their dates")
assert.equal(new Date(bank.validTo).toISOString().slice(0, 10), C.bank.to)
assert.equal(new Date("2026-12-21T12:00:00Z").getTime() / 1000, 1797854400, "the epoch used by the C and Rust listings")
assert.equal(new Date("2027-03-11T12:00:00Z").getTime() / 1000, 1804766400)
assert.equal(root.fingerprint256.length, 95)

// ---- the six cases, as the `chain` listing prints them ----
assert.equal(C.CASES.map(C.caseLine).join("\n"), [
  "bank.example on 2026-12-21      : accepted",
  "wrong name (evil.example)       : rejected: name",
  "expired (2027-03-11)            : rejected: dates",
  "unknown root (Mallory Root CA)  : rejected: trust",
  "edited end date                 : rejected: signature",
  "leaf used as CA (shop.example)  : rejected: ca",
].join("\n"))
// the intermediate that expired first is caught by its own dates
assert.equal(fail(ok([C.bank, C.issuingExpired])), "dates")

// ---- the lab's attacks, with every subset of checks switched off ----
const ids = C.CHECKS.map((c) => c.id)
const outcome = (a: C.Attack, open: boolean, skip: C.CheckId[]) => C.validate(a.chain(open), a.host, C.NOW, a.store, skip).ok
for (const open of [false, true]) {
  const by: Record<string, C.CheckId[]> = {}
  for (const a of C.ATTACKS) {
    const need = ids.filter((id) => outcome(a, open, [id])) // checks whose removal alone lets the attack in
    by[a.id] = need
    assert.equal(outcome(a, open, []), a.id === "real", `${a.id} with every check on`)
  }
  assert.deepEqual(by.mallory, ["trust"])
  assert.deepEqual(by.edited, ["signature"])
  assert.deepEqual(by.forged, open ? ["ca"] : [], `forged, path limit ${open ? "none" : "0"}`)
}
// with a path limit of 0 the forgery needs two checks left out, with no limit it needs only the CA flag
assert.ok(!outcome(C.ATTACKS[1], false, ["ca"]) && outcome(C.ATTACKS[1], false, ["ca", "pathLen"]))
assert.ok(outcome(C.ATTACKS[1], true, ["ca"]))
assert.ok(!outcome(C.ATTACKS[1], true, ["pathLen"]))

// ---- the sentence the host-name figure shows ----
assert.equal(C.hostWhy("*.bank.example", "bank.example"), "*.bank.example has 3 labels and bank.example has 2: a star covers exactly one label, never none and never two")
assert.equal(C.hostWhy("*.bank.example", "www.bank.example"), 'the star stands for the one label "www"')
assert.equal(C.hostWhy("w*.bank.example", "www.bank.example"), "a star is only allowed as the whole first label")
assert.equal(C.hostWhy("bank.example", "evil.example"), 'the label "bank" is not "evil"')

console.log("certs ok")
