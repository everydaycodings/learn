// Checks lib/jwt.ts: base64url against RFC 4648 section 10 and node's own codec, HS256 against RFC 7515 Appendix A.1,
// the verifier against node:crypto and against the cases the lesson shows.
import assert from "node:assert/strict"
import { createHmac, createPrivateKey, createPublicKey, sign as edSign, verify as edVerify } from "node:crypto"
import {
  AUD, CAREFUL, CARELESS, CASES, EXP, HEADER_TEXT, IAT, ISS, KEY, KEY_TEXT, LEEWAY, NOW, PAYLOAD_TEXT, RFC7515_A1, TOKEN,
  b64urlDecode, b64urlEncode, listingCases, b64urlText, b64urlToText, fromText, hmacSha256, sameBytes, signHs256, signatureOf, signingInput, split, toHex, verifyToken,
} from "../jwt.ts"

// base64url: RFC 4648 section 10 test vectors (padding removed, as RFC 7515 section 2 says), and the platform's own codec on many inputs
for (const [text, want] of [["", ""], ["f", "Zg"], ["fo", "Zm8"], ["foo", "Zm9v"], ["foob", "Zm9vYg"], ["fooba", "Zm9vYmE"], ["foobar", "Zm9vYmFy"]]) {
  assert.equal(b64urlEncode(fromText(text)), want, `rfc 4648 "${text}"`)
  assert.deepEqual(b64urlDecode(want), fromText(text), `decode "${want}"`)
}
assert.equal(b64urlEncode([251, 255, 191]), "-_-_", "the two characters that differ from base64")
assert.equal(Buffer.from([251, 255, 191]).toString("base64"), "+/+/")
for (let n = 0; n < 200; n++) {
  const bytes = Array.from({ length: n % 40 }, (_, i) => (n * 31 + i * 17 + (i * i * n)) & 255)
  const want = Buffer.from(bytes).toString("base64url")
  assert.equal(b64urlEncode(bytes), want)
  assert.deepEqual(b64urlDecode(want), bytes)
}
// strict decoding: anything that is not exactly what the encoder writes is refused
for (const bad of ["Zg==", "Zm9v+A", "Zm9v/A", "Zm9v YmE", "Zm9v\nYmE", "Zm9v!", "Z", "Zm9vY", "Zh", "Zm9", "=", "Zm9vYg="]) assert.equal(b64urlDecode(bad), null, `refused "${JSON.stringify(bad)}"`)
assert.deepEqual(b64urlDecode(""), [])
// ...although node (and Python's urlsafe_b64decode) would take several of them
assert.ok(Buffer.from("Zm9v!YmE", "base64url").length > 0, "node ignores junk characters, so a server must not rely on it")

// RFC 7515 Appendix A.1: the published signing input, key and signature
const a1 = RFC7515_A1
assert.equal(b64urlText(a1.header), a1.headerPart)
assert.equal(b64urlText(a1.payload), a1.payloadPart)
const a1Key = b64urlDecode(a1.key)!
assert.equal(a1Key.length, 64)
assert.equal(signatureOf(signingInput(a1.header, a1.payload), a1Key), a1.signature, "rfc 7515 A.1 signature")
assert.equal(signHs256(a1.header, a1.payload, a1Key), `${a1.headerPart}.${a1.payloadPart}.${a1.signature}`, "rfc 7515 A.1 token")
assert.equal(createHmac("sha256", Buffer.from(a1Key)).update(`${a1.headerPart}.${a1.payloadPart}`).digest("base64url"), a1.signature, "node agrees")

// the running example
assert.equal(KEY.length, 32)
assert.equal(KEY_TEXT.length, 32)
assert.equal(TOKEN, `${b64urlText(HEADER_TEXT)}.${b64urlText(PAYLOAD_TEXT)}.${createHmac("sha256", KEY_TEXT).update(`${b64urlText(HEADER_TEXT)}.${b64urlText(PAYLOAD_TEXT)}`).digest("base64url")}`, "node agrees on our token")
assert.equal(split(TOKEN).length, 3)
assert.equal(b64urlToText(split(TOKEN)[1]), PAYLOAD_TEXT)
assert.equal(EXP - IAT, 900)
assert.equal(NOW - IAT, 300)
assert.ok(sameBytes([1, 2, 3], [1, 2, 3]) && !sameBytes([1, 2, 3], [1, 2, 4]) && !sameBytes([1, 2], [1, 2, 3]) && !sameBytes([], [0]))
assert.equal(toHex(hmacSha256(KEY, fromText("x"))).length, 64)

// the verifier: what the careful server says to each case (the lesson's listing prints the same words)
const careful = Object.fromEntries(CASES.map((c) => [c.id, verifyToken(c.token).reason]))
assert.deepEqual(careful, {
  genuine: "accepted sub=alice role=user",
  edited: "rejected: bad signature",
  none: "rejected: algorithm",
  expired: "rejected: expired",
  aud: "rejected: wrong audience",
  iss: "rejected: wrong issuer",
  typ: "rejected: wrong type",
})
// ...and the careless one
const careless = Object.fromEntries(CASES.map((c) => [c.id, verifyToken(c.token, CARELESS).reason]))
assert.deepEqual(careless, {
  genuine: "accepted sub=alice role=user",
  edited: "rejected: bad signature",
  none: "accepted sub=alice role=admin",
  expired: "rejected: expired",
  aud: "accepted sub=alice role=user",
  iss: "accepted sub=alice role=user",
  typ: "accepted sub=alice role=user",
})
// each single mistake lets exactly these cases through (the break lab shows this table)
const accepted = (f: Partial<typeof CAREFUL>) => CASES.filter((c) => verifyToken(c.token, { ...CAREFUL, ...f }).accepted).map((c) => c.id)
assert.deepEqual(accepted({}), ["genuine"])
assert.deepEqual(accepted({ noSignatureCheck: true }), ["genuine", "edited"])
assert.deepEqual(accepted({ allowNone: true }), ["genuine", "none"])
assert.deepEqual(accepted({ skipExp: true }), ["genuine", "expired"])
assert.deepEqual(accepted({ skipClaims: true }), ["genuine", "aud", "iss"])
assert.deepEqual(accepted({ skipTyp: true }), ["genuine", "typ"])

// the steps list is complete and ordered; a failure leaves the later steps unreached
const v = verifyToken(CASES.find((c) => c.id === "edited")!.token)
assert.deepEqual(v.steps.map((s) => s.status), ["pass", "pass", "fail", "unreached", "unreached", "unreached", "unreached", "unreached"])
assert.equal(verifyToken(TOKEN).steps.every((s) => s.status === "pass"), true)

// time: exp is the first second that is no longer valid, and the leeway moves it
const at = (now: number) => verifyToken(TOKEN, CAREFUL, now).reason
assert.equal(at(EXP - 1), "accepted sub=alice role=user")
assert.equal(at(EXP + LEEWAY - 1), "accepted sub=alice role=user")
assert.equal(at(EXP + LEEWAY), "rejected: expired")
const timed = (extra: string) => signHs256(HEADER_TEXT, PAYLOAD_TEXT.replace("}", `,${extra}}`))
assert.equal(verifyToken(timed(`"nbf":${NOW + LEEWAY}`)).reason, "accepted sub=alice role=user")
assert.equal(verifyToken(timed(`"nbf":${NOW + LEEWAY + 1}`)).reason, "rejected: not yet valid")
assert.equal(verifyToken(timed('"nbf":"soon"')).reason, "rejected: bad nbf")

// shapes that must be refused, never crash
const [h, p, s] = split(TOKEN)
const shapes: [string, string][] = [
  ["empty", ""], ["one part", h], ["two parts", `${h}.${p}`], ["four parts", `${h}.${p}.${s}.x`], ["empty signature", `${h}.${p}.`],
  ["junk in header", `!${h}.${p}.${s}`], ["junk in signature", `${h}.${p}.${s.slice(0, -1)}+`], ["padding", `${h}.${p}.${s}=`],
  ["short signature", `${h}.${p}.${s.slice(0, 10)}`], ["header not JSON", `${b64urlText("nope")}.${p}.${s}`], ["header is a list", `${b64urlText("[1]")}.${p}.${s}`],
]
for (const [name, t] of shapes) assert.match(verifyToken(t).reason, /^rejected: (malformed|bad signature)$/, name)
assert.equal(verifyToken(`${h}.${p}.`).reason, "rejected: bad signature")
// exp that is missing, text, a boolean, a fraction or a list is refused, whatever is signed
for (const exp of ["", '"exp":"1700000900",', '"exp":true,', '"exp":1700000900.5,', '"exp":[1700000900],', '"exp":null,']) {
  const t = signHs256(HEADER_TEXT, `{"iss":"${ISS}","sub":"alice","aud":"${AUD}","role":"user",${exp}"iat":${IAT}}`)
  assert.equal(verifyToken(t).reason, "rejected: bad exp", exp || "missing exp")
}
// aud may be a list that contains us
assert.equal(verifyToken(signHs256(HEADER_TEXT, PAYLOAD_TEXT.replace('"shop-api"', '["admin-api","shop-api"]'))).accepted, true)
assert.equal(verifyToken(signHs256(HEADER_TEXT, PAYLOAD_TEXT.replace('"shop-api"', '[]'))).reason, "rejected: wrong audience")
// a lowercase or different algorithm name is not HS256
for (const alg of ["hs256", "HS512", "None", "RS256", ""]) assert.equal(verifyToken(signHs256(`{"alg":"${alg}","typ":"JWT"}`, PAYLOAD_TEXT)).reason, "rejected: algorithm", alg)
assert.equal(verifyToken(signHs256('{"typ":"JWT"}', PAYLOAD_TEXT)).reason, "rejected: algorithm", "no alg at all")

// the session listing's access token, built independently with node:crypto (RFC 8032 section 7.1 test 1 and 2 keys)
const PKCS8 = "302e020100300506032b657004220420"
const SPKI = "302a300506032b6570032100"
const seeds = { k1: "9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60", k2: "4ccd089b28ff96da9db6c346ec114e0f5b8a319f35aba624da8cf6ed4fb8a6fb" }
const pubs = { k1: "d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a", k2: "3d4017c3e843895a92b70aa74d1b7ebc9c982ccf2ec4968cc0cd55f12af4660c" }
for (const k of ["k1", "k2"] as const) {
  const priv = createPrivateKey({ key: Buffer.from(PKCS8 + seeds[k], "hex"), format: "der", type: "pkcs8" })
  const pub = createPublicKey({ key: Buffer.from(SPKI + pubs[k], "hex"), format: "der", type: "spki" })
  assert.equal(createPublicKey(priv).export({ format: "der", type: "spki" }).toString("hex"), SPKI + pubs[k], `${k} public key from the seed`)
  const input = `${b64urlText(`{"alg":"EdDSA","kid":"${k}","typ":"at+jwt"}`)}.${b64urlText(`{"iss":"${ISS}","sub":"alice","aud":"${AUD}","iat":${IAT},"exp":${EXP},"jti":"a-${k}"}`)}`
  const signature = edSign(null, Buffer.from(input), priv)
  assert.equal(signature.length, 64)
  assert.ok(edVerify(null, Buffer.from(input), pub, signature))
  console.log(`session ${k} token: ${input}.${signature.toString("base64url")}`)
}
// the cases the `jwt` listing prints, word for word
assert.deepEqual(listingCases(), [
  ["genuine", "accepted sub=alice role=user"], ["edited role", "rejected: bad signature"], ["alg none", "rejected: algorithm"], ["expired", "rejected: expired"],
  ["other aud", "rejected: wrong audience"], ["exp as text", "rejected: bad exp"], ["no exp", "rejected: bad exp"], ["two parts", "rejected: malformed"], ["padding added", "rejected: malformed"],
])
// the refresh token the `session` listing prints a store key for: sha256 of the token, where the token is base64url of sha256("demo refresh token 1")
import { createHash } from "node:crypto"
const rt1 = createHash("sha256").update("demo refresh token 1").digest("base64url")
console.log("session store key 1:", createHash("sha256").update(rt1).digest("hex"))
console.log("jwt ok")
