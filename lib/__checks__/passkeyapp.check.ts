// Run: node lib/__checks__/passkeyapp.check.ts
// Published vector: W3C WebAuthn Level 3 section 16.2 "ES256 Credential with No Attestation" (https://www.w3.org/TR/webauthn-3/#sctn-test-vectors-none-es256):
// its registration authenticatorData is read with readRegAuthData and parseCose, and its sign-in signature is verified with verifySig.
// The ECDSA verifier is also compared with node:crypto on this lesson's own assertions. The rest pins the lesson's numbers.
import assert from "node:assert/strict"
import { createHash, createPublicKey, verify } from "node:crypto"
import * as P from "../passkeyapp.ts"

// --- W3C test vector 16.2 ---
const ATT = "a363666d74646e6f6e656761747453746d74a068617574684461746158a4bfabc37432958b063360d3ad6461c9c4735ae7f8edd46592a5e0f01452b2e4b559000000008446ccb9ab1db374750b2367ff6f3a1f0020f91f391db4c9b2fde0ea70189cba3fb63f579ba6122b33ad94ff3ec330084be4a5010203262001215820afefa16f97ca9b2d23eb86ccb64098d20db90856062eb249c33a9b672f26df61225820930a56b87a2fca66334b03458abf879717c12cc68ed73290af2e2664796b9220"
const authData = P.fromHex(ATT.slice(ATT.indexOf("58a4") + 4))
assert.equal(authData.length, 164)
const reg = P.readRegAuthData(authData)!
assert.equal(P.toHex(reg.rpIdHash), P.toHex(P.rpIdHash("example.org")))
assert.equal(reg.flags, 0x59) // UP, BE, BS, AT (this vector has UV=0)
assert.equal(reg.counter, 0)
assert.equal(P.toHex(reg.credId), "f91f391db4c9b2fde0ea70189cba3fb63f579ba6122b33ad94ff3ec330084be4")
assert.equal(reg.cose.length, 77)
const key = P.parseCose(reg.cose)!
assert.equal(key.alg, -7)
assert.equal(P.toHex(key.pub), "04afefa16f97ca9b2d23eb86ccb64098d20db90856062eb249c33a9b672f26df61930a56b87a2fca66334b03458abf879717c12cc68ed73290af2e2664796b9220")
assert.equal(P.toHex(P.coseKey(key.pub)), P.toHex(reg.cose)) // the layout we write is the layout the standard shows
assert.equal(P.backupState(0x59), "synced")
const cdj = Buffer.from("7b2274797065223a22776562617574686e2e676574222c226368616c6c656e6765223a224f63446e55685158756c5455506f334a5558543049393770767a7a59425039745a63685879617630314167222c226f726967696e223a2268747470733a2f2f6578616d706c652e6f7267222c2263726f73734f726967696e223a66616c73657d", "hex").toString()
const authn = P.fromHex("bfabc37432958b063360d3ad6461c9c4735ae7f8edd46592a5e0f01452b2e4b51900000000")
const sig = P.fromHex("3046022100f50a4e2e4409249c4a853ba361282f09841df4dd4547a13a87780218deffcd380221008480ac0f0b93538174f575bf11a1dd5d78c6e486013f937295ea13653e331e87")
assert.equal(P.verifySig(key.pub, P.signedBytes(authn, cdj), sig), true)
assert.equal(P.verifySig(key.pub, P.signedBytes(authn, cdj.replace("example.org", "example.com")), sig), false)

// --- the RP ID rule ---
assert.equal(P.rpIdAllows("example.com", "login.example.com"), true)
assert.equal(P.rpIdAllows("example.com", "example.com"), true)
assert.equal(P.rpIdAllows("login.example.com", "app.example.com"), false)
assert.equal(P.rpIdAllows("login.example.com", "login.example.com"), true)
assert.equal(P.rpIdAllows("example.com", "notexample.com"), false) // whole labels, not text
assert.equal(P.rpIdAllows("example.com", "login.example.com.evil.test"), false)
assert.equal(P.rpIdAllows("com", "example.com"), false) // a public suffix is never an RP ID
assert.equal(P.rpIdAllows("", "example.com"), false)

// --- our assertions verify with node:crypto too ---
const SPKI = Buffer.from("3059301306072a8648ce3d020106082a8648ce3d030107034200", "hex")
for (const who of ["laptop", "phone", "bob"] as const) {
  const a = P.makeAssertion({ who })
  const pub = who === "laptop" ? P.LAPTOP_PUB : who === "phone" ? P.PHONE_PUB : P.BOB_PUB
  const k = createPublicKey({ key: Buffer.concat([SPKI, Buffer.from(pub)]), format: "der", type: "spki" })
  const signed = Buffer.concat([Buffer.from(a.authData), createHash("sha256").update(a.clientDataJSON).digest()])
  assert.equal(verify("sha256", signed, k, Buffer.from(a.signature)), true)
}

// --- sign-in cases ---
const go = (o: P.AssertOpts, s = "s1", db = P.freshDb(), now = P.ARRIVES) => P.signIn(db, s, now, P.makeAssertion(o))
assert.equal(go({}).verdict, "accepted")
{
  const db = P.freshDb(), a = P.makeAssertion()
  assert.equal(P.signIn(db, "s1", P.ARRIVES, a).verdict, "accepted")
  assert.equal(db.accounts[0].creds[0].counter, 8) // updated after success
  assert.equal(P.signIn(db, "s1", P.ARRIVES, a).verdict, "rejected: already used")
}
assert.equal(go({ origin: P.EVIL_ORIGIN }).verdict, `rejected: ${P.EVIL_ORIGIN} is not on our list`)
assert.equal(go({ origin: P.APP_ORIGIN }).verdict, `rejected: ${P.APP_ORIGIN} is not on our list`)
assert.equal(go({ rp: P.EVIL_RP }).verdict, "rejected: hash of another site")
assert.equal(go({ type: "webauthn.create" }).verdict, 'rejected: "webauthn.create"')
assert.equal(go({ challenge: P.challenge(2) }).verdict, "rejected: issued to another session") // s1 was not given challenge 2
assert.equal(go({ challenge: P.challenge(9) }).verdict, "rejected: not one we issued")
assert.equal(go({}, "s1", P.freshDb(), P.T0 + P.LIFE).verdict, "rejected: expired (120 s old, limit 120)")
assert.equal(go({}, "s1", P.freshDb(), P.T0 + P.LIFE - 1).verdict, "accepted")
assert.equal(go({}, "s2").verdict, "rejected: issued to another session") // right challenge, other session
assert.equal(go({ handle: P.BOB_HANDLE }).verdict, "rejected: handle does not match the credential's account")
assert.equal(go({ handle: null }).verdict, "rejected: no user handle in the response")
assert.equal(go({ credId: [1, 2, 3] }).verdict, "rejected: unknown credential id")
assert.equal(go({ flags: P.UP }).verdict, "rejected: user not verified (UV=0)")
assert.equal(go({ flags: P.UV }).verdict, "rejected: user not present (UP=0)")
assert.equal(go({ flags: P.UP | P.UV | P.BE }).verdict, "rejected: BE differs from the stored value") // laptop was registered with BE=0
assert.equal(go({ flags: P.UP | P.UV | P.BS }).verdict, "rejected: BS=1 but BE=0: impossible")
assert.equal(go({ signWith: P.PHONE_D }).verdict, "rejected: bad signature")
assert.equal(go({ counter: 8, signWith: P.PHONE_D }, "s1").lines.at(-1)!.name, "signature")
// counter policy
assert.equal(go({ counter: 3 }, "s1", P.freshDb(8)).verdict, "accepted, flagged")
assert.equal(go({ counter: 8 }, "s1", P.freshDb(8)).flagged, true) // equal is also "not higher"
assert.equal(go({ who: "phone", challenge: P.challenge(3), counter: 0 }, "s3").flagged, false)
assert.equal(go({ who: "phone", challenge: P.challenge(3), counter: 0 }, "s3").lines.at(-1)!.detail, "0 and 0: this passkey keeps no count")
assert.equal(go({ who: "phone", challenge: P.challenge(3), counter: 5 }, "s3").lines.at(-1)!.detail, "0 -> 5")
assert.equal(P.counterSignal(7, 8), "advanced"); assert.equal(P.counterSignal(8, 3), "went back"); assert.equal(P.counterSignal(0, 0), "keeps none"); assert.equal(P.counterSignal(5, 0), "went back"); assert.equal(P.counterSignal(0, 4), "advanced")
{ // a lowered counter is not stored: the highest value is kept
  const db = P.freshDb(8); P.signIn(db, "s2", P.ARRIVES, P.makeAssertion({ challenge: P.challenge(2), counter: 3 }))
  assert.equal(db.accounts[0].creds[0].counter, 8)
}
// skipping a check lets the attack through (the lab)
assert.equal(P.signIn(P.freshDb(), "s1", P.ARRIVES, P.makeAssertion({ origin: P.EVIL_ORIGIN }), ["origin"]).verdict, "accepted")
// a device that signed for another site gets through when rpIdHash is skipped: the signature is valid, the check is what notices (defence in depth)
assert.equal(P.signIn(P.freshDb(), "s1", P.ARRIVES, P.makeAssertion({ rp: P.EVIL_RP }), ["rpIdHash"]).verdict, "accepted")
// malformed input never throws
assert.equal(P.signIn(P.freshDb(), "s1", P.ARRIVES, { ...P.makeAssertion(), clientDataJSON: "" }).verdict.startsWith("rejected"), true)
assert.equal(P.signIn(P.freshDb(), "s1", P.ARRIVES, { ...P.makeAssertion(), authData: [] }).verdict.startsWith("rejected"), true)
assert.equal(P.signIn(P.freshDb(), "s1", P.ARRIVES, { ...P.makeAssertion(), signature: [] }).verdict, "rejected: bad signature")

// --- registration ---
const co = P.coseKey(P.LAPTOP_PUB)
const regOf = (o: { rp?: string; flags?: number; type?: string; origin?: string; ch?: P.Bytes; id?: P.Bytes; cose?: P.Bytes } = {}): P.RegResponse => ({
  clientDataJSON: JSON.stringify({ type: o.type ?? "webauthn.create", challenge: P.b64url(o.ch ?? P.REG_CHALLENGE), origin: o.origin ?? P.ORIGIN, crossOrigin: false }),
  authData: P.regAuthData(o.rp ?? P.RP_ID, o.flags ?? (P.UP | P.UV | P.AT), 0, o.id ?? P.LAPTOP_ID, o.cose ?? co), transports: ["internal"],
})
const newDb = () => { const d = P.freshDb(); d.accounts[0].creds = []; d.challenges.push({ value: P.b64url(P.REG_CHALLENGE), session: "r1", expires: P.T0 + P.LIFE, used: false }); return d }
const r0 = P.checkRegistration(newDb(), "r1", P.ARRIVES, regOf())
assert.equal(r0.lines.every((l) => l.ok), true); assert.equal(P.toHex(r0.record!.pub), P.toHex(P.LAPTOP_PUB)); assert.equal(r0.record!.counter, 0)
const bad = (o: Parameters<typeof regOf>[0]) => P.checkRegistration(newDb(), "r1", P.ARRIVES, regOf(o)).lines.find((l) => !l.ok)?.name
assert.equal(bad({ type: "webauthn.get" }), "type")
assert.equal(bad({ ch: P.challenge(1) }), "challenge")
assert.equal(bad({ origin: P.EVIL_ORIGIN }), "origin")
assert.equal(bad({ rp: P.EVIL_RP }), "rpIdHash")
assert.equal(bad({ flags: P.UP | P.AT }), "user")
assert.equal(bad({ flags: P.UP | P.UV | P.AT | P.BS }), "backup")
assert.equal(bad({ cose: P.coseKey(P.LAPTOP_PUB, -8) }), "key")
assert.equal(bad({ cose: co.slice(1) }), "format"); assert.equal(bad({ cose: [0xa4, ...co.slice(1)] }), "key")
assert.equal(bad({ flags: P.UP | P.UV }), "format") // AT not set: no attested credential data
{ const d = P.freshDb(); d.challenges.push({ value: P.b64url(P.REG_CHALLENGE), session: "r1", expires: P.T0 + P.LIFE, used: false })
  assert.equal(P.checkRegistration(d, "r1", P.ARRIVES, regOf()).lines.find((l) => !l.ok)?.name, "credential id") } // laptop already registered
assert.equal(P.readRegAuthData([]), null); assert.equal(P.readRegAuthData(authData.slice(0, 100)), null)
const long = P.checkRegistration(newDb(), "r1", P.ARRIVES, regOf({ id: new Array(1024).fill(1) })).lines.at(-1)!
assert.equal(long.detail, "longer than 1023 bytes")
const opt = P.registrationOptions(P.REG_CHALLENGE, P.ALICE_HANDLE, P.freshDb().accounts[0].creds)
assert.equal(opt.user.id.length, 86) // 64 bytes in base64url, no padding
assert.equal(opt.excludeCredentials.length, 2)
assert.equal(opt.user.id.includes("alice"), false)
assert.equal(P.ALICE_HANDLE.length, 64)

// --- recovery and removal ---
assert.equal(P.removeCheck(2, false), "ok"); assert.equal(P.removeCheck(1, false), "refused: add another passkey first"); assert.equal(P.removeCheck(1, true), "ok, but only a recovery code is left")
{ const acc = P.freshDb().accounts[0]; acc.recovery = P.RECOVERY_CODES.map(P.hashCode)
  assert.equal(P.redeemRecovery(acc, "4FA9-27CC-B8E1-0D35-96AB"), "accepted, code used up"); assert.equal(P.redeemRecovery(acc, P.RECOVERY_CODES[0]), "refused"); assert.equal(P.redeemRecovery(acc, "nope"), "refused") }
assert.equal(P.backupState(0x05), "device-bound"); assert.equal(P.backupState(0x09), "can sync, not yet"); assert.equal(P.backupState(0x10), "impossible")
// --- lab scenarios: all checks on, only the first is accepted; with the matching check off the attack passes ---
const verdicts = Object.fromEntries(P.SCENARIOS.map((x) => [x.id, x.run().verdict]))
assert.equal(verdicts.none, "accepted"); assert.equal(verdicts.replay, "rejected: already used"); assert.equal(verdicts.counter, "accepted, flagged")
for (const x of P.SCENARIOS) if (!["none", "counter"].includes(x.id)) assert.equal(verdicts[x.id].startsWith("rejected"), true, x.id)
const off: Record<string, string> = { replay: "challenge", origin: "origin", app: "origin", rp: "rpIdHash", session: "challenge", old: "challenge", handle: "user handle", uv: "flags", key: "signature" }
for (const [id, name] of Object.entries(off)) {
  const sc = P.SCENARIOS.find((x) => x.id === id)!
  assert.equal(sc.run([name]).verdict.startsWith("accepted"), true, id + " with " + name + " off")
}
console.log("passkeyapp: ok")
