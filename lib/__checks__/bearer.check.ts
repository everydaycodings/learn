// Run: node lib/__checks__/bearer.check.ts
import assert from "node:assert/strict"
import { createHmac, createHash } from "node:crypto"
import {
  ACCESS_TTL, AUD, DAY, KEY, NOW, OPAQUE_TOKEN, OTHER_AUD, TOKEN, bearerOf, decide, fromText, handle, hashOf, issueAccess, login, mint, newStore,
  opaqueCheck, payloadText, refresh, respond, scenario, sign, swapPayload, thiefSeconds, toHex, unsigned, verifyAccess, HEADER_TEXT,
} from "../bearer.ts"
import { hmacSha256 } from "../jwt.ts"

// HMAC-SHA-256 against RFC 4231 test case 1 (key 20 bytes of 0x0b, data "Hi There") and against node:crypto.
assert.equal(toHex(hmacSha256(new Array(20).fill(0x0b), fromText("Hi There"))), "b0344c61d8db38535ca8afceaf0bf12b881dc200c9833da726e9376c2e32cff7")
assert.equal(toHex(hmacSha256(KEY, fromText("x.y"))), createHmac("sha256", Buffer.from(KEY)).update("x.y").digest("hex"))

// RFC 6750 section 2.1: credentials = "Bearer" 1*SP b64token; the example token in the RFC is mF_9.B5f-4.1JqM.
assert.equal(bearerOf("Bearer mF_9.B5f-4.1JqM"), "mF_9.B5f-4.1JqM")
assert.equal(bearerOf("bearer abc"), "abc") // scheme names are not case sensitive (RFC 9110 section 11.1)
assert.equal(bearerOf("BEARER   abc=="), "abc==") // 1*SP: several spaces, and = padding at the end
for (const bad of [null, "", "Bearer", "Bearer ", "Bearer  ", "Basic abc", "Bearerabc", "Bearer a b", "Bearer abc\n", " Bearer abc", "Bearer =abc", "Bearer a=b", "Bearer abc!", "Token abc"]) assert.equal(bearerOf(bad), null, JSON.stringify(bad))

// The signature is HMAC-SHA-256 over "header.payload", base64url, and the three parts decode back.
const [h, p, s] = TOKEN.split(".")
assert.equal(Buffer.from(h, "base64url").toString(), HEADER_TEXT)
assert.equal(Buffer.from(p, "base64url").toString(), payloadText())
assert.equal(s, createHmac("sha256", Buffer.from(KEY)).update(`${h}.${p}`).digest("base64url"))
assert.equal(TOKEN, issueAccess())

// Every refusal the lesson names, and the boundary of exp.
const claims = verifyAccess(TOKEN, NOW)
assert.deepEqual(claims, { ok: true, reason: "ok", sub: "alice", scope: "read" })
assert.equal(verifyAccess(TOKEN, NOW + ACCESS_TTL - 1).ok, true)
assert.equal(verifyAccess(TOKEN, NOW + ACCESS_TTL).reason, "expired")
assert.equal(verifyAccess("", NOW).reason, "empty token")
assert.equal(verifyAccess(swapPayload(TOKEN, payloadText({ scope: "admin" })), NOW).reason, "bad signature")
assert.equal(verifyAccess(unsigned(payloadText({ scope: "admin" })), NOW).reason, "algorithm")
assert.equal(verifyAccess(sign('{"alg":"hs256","typ":"JWT"}', payloadText()), NOW).reason, "algorithm")
assert.equal(verifyAccess(sign('{"alg":"HS512","typ":"JWT"}', payloadText()), NOW).reason, "algorithm")
assert.equal(verifyAccess(issueAccess({ aud: OTHER_AUD }), NOW).reason, "wrong audience")
assert.equal(verifyAccess(issueAccess({ exp: "1700000900" }), NOW).reason, "bad exp")
assert.equal(verifyAccess(issueAccess({ exp: null }), NOW).reason, "bad exp")
assert.equal(verifyAccess(issueAccess({}, fromText("another-key-another-key-another-1")), NOW).reason, "bad signature")
assert.equal(verifyAccess(TOKEN.split(".").slice(0, 2).join("."), NOW).reason, "malformed")
assert.equal(verifyAccess(TOKEN + "=", NOW).reason, "malformed")
assert.equal(verifyAccess(TOKEN, NOW, KEY, OTHER_AUD).reason, "wrong audience")
assert.equal(respond(TOKEN, NOW), "200 sub=alice scope=read")
assert.equal(handle("Bearer " + TOKEN, NOW), "200 sub=alice scope=read")
assert.equal(handle("Basic abc", NOW), "401 no credentials")
assert.equal(handle(null, NOW), "401 no credentials")
assert.equal(AUD, "api.example.com")

// Thief window: self-contained tokens ignore sign-out, opaque ones stop at it.
assert.equal(thiefSeconds(900, 300, "self", 360), 600)
assert.equal(thiefSeconds(900, 300, "opaque", 360), 60)
assert.equal(thiefSeconds(900, 300, "opaque", null), 600)
assert.equal(thiefSeconds(900, 300, "opaque", 100), 0) // signed out before the copy: nothing left
assert.equal(thiefSeconds(900, 900, "self", null), 0)
assert.equal(opaqueCheck(null, NOW), "unknown token")
assert.equal(opaqueCheck({ exp: NOW + 900, revoked: true }, NOW), "revoked")
assert.equal(opaqueCheck({ exp: NOW + 900, revoked: false }, NOW + 900), "expired")
assert.equal(opaqueCheck({ exp: NOW + 900, revoked: false }, NOW), "active")
assert.equal(OPAQUE_TOKEN, "at_" + createHash("sha256").update("opaque-demo").digest("hex").slice(0, 32))

// decide: every branch.
const rec = { family: 1, used: false, expires: 100 }
assert.equal(decide(null, false, 0), "unknown")
assert.equal(decide(rec, true, 0), "revoked")
assert.equal(decide(rec, false, 100), "expired")
assert.equal(decide({ ...rec, used: true }, false, 99), "reuse")
assert.equal(decide({ ...rec, used: true }, false, 100), "expired") // a used token that has also expired is simply expired
assert.equal(decide(rec, false, 99), "ok")

// Refresh store: the three modes, and the state a real store is in.
const t = (m: "none" | "rotate" | "detect") => scenario(m).map((l) => `${l.label}: ${l.status}`)
assert.deepEqual(t("none"), ["attacker, minute 3: ok", "alice, hour 1: ok", "attacker, day 10: ok", "attacker, day 29: ok", "attacker, day 45: expired", "attacker, day 70: expired"])
assert.deepEqual(t("rotate"), ["attacker, minute 3: ok", "alice, hour 1: refused: used before", "attacker, day 10: ok", "attacker, day 29: ok", "attacker, day 45: ok", "attacker, day 70: ok"])
assert.deepEqual(t("detect"), ["attacker, minute 3: ok", "alice, hour 1: reuse: family revoked", "attacker, day 10: family revoked", "attacker, day 29: family revoked", "attacker, day 45: family revoked", "attacker, day 70: family revoked"])
const st = newStore("detect")
const r1 = login(st, 0)
assert.deepEqual(Object.keys(st.tokens), [hashOf(r1)]) // only the hash is stored, never the token
assert.ok(!JSON.stringify(st).includes(r1))
assert.equal(mint(1), mint(1)); assert.notEqual(mint(1), mint(2))
const a = refresh(st, r1, 10)
assert.equal(a.status, "ok"); assert.notEqual(a.token, r1)
const b = refresh(st, a.token!, 20) // the newest token still works while the family is alive
assert.equal(b.status, "ok")
assert.equal(refresh(st, r1, 30).status, "reuse: family revoked") // an old one comes back
assert.equal(refresh(st, b.token!, 40).status, "family revoked") // so even the newest dies, for the thief and for alice
assert.equal(refresh(st, "rt_nonsense", 40).status, "unknown token")
assert.equal(refresh(st, "", 40).status, "unknown token")
const other = login(st, 50) // another family is untouched by the revocation
assert.equal(refresh(st, other, 60).status, "ok")
assert.equal(refresh(newStore("rotate"), r1, 0).status, "unknown token")
assert.equal(DAY, 86400)
console.log("bearer: ok")
