// Checks lib/oidc.ts: ES256 against RFC 7515 Appendix A.3 and node:crypto, the public keys against RFC 6979 A.2.5,
// every validation step in order, and the in-process login the lesson prints.
import assert from "node:assert/strict"
import { createPublicKey, verify as nodeVerify } from "node:crypto"
import {
  CLIENT, EXP, EXPECT, IAT, ISS, K1, K2, LEEWAY, MALLORY, NONCE, NOW, OTHER, OTHER_CLIENT, OTHER_ISS, STEPS, SUB,
  b64urlDecode, claimsText, describe, discovery, headerText, jwkOf, jwksOf, link, mint, newRp, check, provider, rotate, signInput, signingInput, split, unsigned, validate, verifyInput,
} from "../oidc.ts"

// RFC 7515 Appendix A.3: an ES256 JWS with its published key. Our verifier must accept it and refuse a one-character change.
const A3 = {
  token: "eyJhbGciOiJFUzI1NiJ9.eyJpc3MiOiJqb2UiLA0KICJleHAiOjEzMDA4MTkzODAsDQogImh0dHA6Ly9leGFtcGxlLmNvbS9pc19yb290Ijp0cnVlfQ.DtEhU3ljbEg8L38VWAfUAqOyKAM6-Xx-F4GawxaepmXFCgfTjDxw5djxLa8ISlSApmWQxfKTUJqPP3-Kg6NU1Q",
  jwk: { x: "f83OJ3D2xF1Bg8vub9tLe1gHMzV76e8Tus9uPHvRVEU", y: "x_FEzRu9m36HLN_tue659LNpXW6pCyStikYjKIWI5a0" },
}
const [a3h, a3p, a3s] = split(A3.token)
assert.ok(verifyInput(`${a3h}.${a3p}`, a3s, A3.jwk), "RFC 7515 A.3 verifies")
assert.ok(!verifyInput(`${a3h}.${a3p}x`, a3s, A3.jwk), "changed payload refused")
assert.ok(!verifyInput(`${a3h}.${a3p}`, "E" + a3s.slice(1), A3.jwk), "changed signature refused")
assert.ok(!verifyInput(`${a3h}.${a3p}`, "", A3.jwk) && !verifyInput(`${a3h}.${a3p}`, "AAAA", A3.jwk), "empty and short signature refused")

// RFC 6979 A.2.5: the public key of the private key k1 uses
assert.equal(jwkOf(K1).x, "YP7UuiVanTHJYet0xjVtaMBJuJI7Yfps5mliLmDyn7Y", "x of RFC 6979 A.2.5 (60FED4BA... in base64url)")
assert.equal(Buffer.from(jwkOf(K1).y, "base64url").toString("hex"), "7903fe1008b8bc99a41ae9e95628bc64f2f1b20c2d7e9f5177a3c294d4462299")
assert.equal(Buffer.from(jwkOf(K1).x, "base64url").toString("hex"), "60fed4ba255a9d31c961eb74c6356d68c049b8923b61fa6ce669622e60f29fb6")

// node:crypto verifies what we sign, and we verify what node signs
const token = mint(claimsText(), K1)
const [h, p, s] = split(token)
const nodeKey = createPublicKey({ key: { kty: "EC", crv: "P-256", x: jwkOf(K1).x, y: jwkOf(K1).y }, format: "jwk" })
assert.ok(nodeVerify("sha256", Buffer.from(`${h}.${p}`), { key: nodeKey, dsaEncoding: "ieee-p1363" }, Buffer.from(b64urlDecode(s)!)), "node accepts our signature")
assert.equal(b64urlDecode(s)!.length, 64)
assert.equal(mint(claimsText(), K1), token, "RFC 6979: the same input gives the same token")
assert.equal(signInput("a.b", K1), signInput("a.b", K1))
assert.notEqual(signInput("a.b", K1), signInput("a.c", K1))

// the validator: the genuine token, then one failure per step, each stopping at its own step
const jwks = jwksOf(K1)
const ok = (t: string, over: Partial<typeof EXPECT> = {}, now = NOW) => validate(t, jwks, { ...EXPECT, ...over }, now)
assert.equal(ok(mint(`{"iss":"${ISS}","sub":"${SUB}","aud":["${CLIENT}"],"exp":${EXP},"nonce":"${NONCE}"}`, K1)).accepted, true, "a list holding only ours")
assert.equal(describe(ok(token)), `accepted sub=${SUB}`)
assert.deepEqual(ok(token).steps.map((x) => x.status), Array(8).fill("pass"))
assert.deepEqual(STEPS.map((x) => x.id), ["shape", "alg", "kid", "signature", "iss", "aud", "exp", "nonce"])
const cases: [string, string, string][] = [
  ["two parts", `${h}.${p}`, "malformed"],
  ["garbage payload", `${h}.@@.${s}`, "malformed"],
  ["alg none", unsigned(claimsText()), "algorithm"],
  ["alg HS256", mint(claimsText(), K1, headerText("k1", "HS256")), "algorithm"],
  ["unknown kid", mint(claimsText(), K2), "unknown key"],
  ["no kid", mint(claimsText(), K1, '{"alg":"ES256"}'), "unknown key"],
  ["mallory signs as k1", mint(claimsText(), MALLORY), "bad signature"],
  ["edited sub", `${h}.${Buffer.from(claimsText({ sub: "1" })).toString("base64url")}.${s}`, "bad signature"],
  ["empty signature", `${h}.${p}.`, "bad signature"],
  ["wrong iss", mint(claimsText({ iss: "https://accounts.example.org" }), K1), "wrong issuer"],
  ["wrong aud", mint(claimsText({ aud: OTHER_CLIENT }), K1), "wrong audience"],
  ["two audiences", mint(`{"iss":"${ISS}","sub":"${SUB}","aud":["${CLIENT}","${OTHER_CLIENT}"],"exp":${EXP},"nonce":"${NONCE}"}`, K1), "wrong audience"],
  ["wrong azp", mint(claimsText({ azp: OTHER_CLIENT }), K1), "wrong audience"],
  ["expired", mint(claimsText({ exp: NOW - LEEWAY }), K1), "expired"],
  ["no exp", mint('{"iss":"' + ISS + '","sub":"1","aud":"' + CLIENT + '","nonce":"' + NONCE + '"}', K1), "expired"],
  ["wrong nonce", mint(claimsText({ nonce: "other" }), K1), "nonce mismatch"],
  ["missing nonce", mint(claimsText({ nonce: null }), K1), "nonce mismatch"],
]
for (const [name, t, reason] of cases) assert.equal(ok(t).reason, reason, name)
assert.equal(ok(mint(claimsText({ exp: NOW - LEEWAY + 1 }), K1)).accepted, true, "inside the leeway")
assert.equal(ok(token, {}, EXP + LEEWAY - 1).accepted, true)
assert.equal(ok(token, {}, EXP + LEEWAY).reason, "expired")
assert.equal(ok(token, { nonce: null }).reason, "nonce mismatch", "no stored nonce: never accept")
assert.equal(ok(mint(claimsText({ nonce: "x" }), K1), { nonce: "x" }).accepted, true)
assert.equal(validate(mint(claimsText({ aud: OTHER_CLIENT }), K1), jwks, EXPECT, NOW, ["aud"]).accepted, true, "skipping aud lets it in")
assert.equal(validate(unsigned(claimsText()), jwks, EXPECT, NOW, ["alg", "kid", "signature"]).accepted, true, "skipping three steps lets a forged token in")

// the in-process login
const op = provider(ISS, K1)
const rp = newRp(op)
const mintFor = (o: Parameters<typeof claimsText>[0], key = op.active) => mint(claimsText({ email: "alice@example.com", ...o }), key)
assert.equal(check(rp, op, mintFor({}), EXPECT).verdict.accepted, true)
rotate(op, K2)
const afterRotation = check(rp, op, mintFor({}), EXPECT)
assert.deepEqual([afterRotation.refetched, afterRotation.verdict.accepted, rp.fetches, rp.jwks.map((k) => k.kid)], [true, true, 2, ["k1", "k2"]])
assert.equal(JSON.parse(discovery(op)).jwks_uri, `${ISS}/jwks.json`)
assert.equal(check(rp, op, mintFor({ aud: OTHER_CLIENT }), EXPECT).verdict.reason, "wrong audience")
assert.equal(check(rp, op, unsigned(claimsText()), EXPECT).verdict.reason, "algorithm")
assert.equal(check(rp, op, mintFor({}), { ...EXPECT, nonce: "n2-fresh" }).verdict.reason, "nonce mismatch")
// account takeover: a second provider lets anyone claim any email
const evil = mint(claimsText({ iss: OTHER_ISS, sub: "m-77", email: "alice@example.com", email_verified: false }), OTHER, headerText("o1"))
const evilClaims = JSON.parse(Buffer.from(split(evil)[1], "base64url").toString())
assert.equal(link(newRp(op), evilClaims, "email"), 1, "naive linking hands over alice's account")
assert.equal(link(newRp(op), evilClaims, "iss+sub"), 2, "iss + sub makes a new account")
assert.equal(signingInput("{}", "{}"), "e30.e30")
void IAT
console.log("oidc ok")
