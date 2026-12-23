// Run: node lib/__checks__/oauth.check.ts
import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import { execFileSync } from "node:child_process"
import {
  ALL, ATTACKS, ATTACKER_BYTES, Client, EVIL_REDIRECT, NOW, REDIRECT, RFC_BYTES, RFC_CHALLENGE, RFC_VERIFIER, VERIFIER_OK, World,
  attack, b64url, challengeS256, flowLines, param, pct, runAttacks, sameText, type Defences,
} from "../oauth.ts"

// RFC 7636 Appendix B: the 32 octets, the code_verifier, the SHA-256 digest and the code_challenge.
assert.equal(RFC_BYTES.length, 32)
assert.equal(RFC_VERIFIER, "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk")
assert.deepEqual(Array.from(createHash("sha256").update(RFC_VERIFIER).digest()), [19, 211, 30, 150, 26, 26, 216, 236, 47, 22, 177, 12, 76, 152, 46, 8, 118, 168, 120, 173, 109, 241, 68, 86, 110, 225, 137, 74, 203, 112, 249, 195])
assert.equal(RFC_CHALLENGE, "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM")
assert.ok(VERIFIER_OK.test(RFC_VERIFIER))

// base64url against node's own, over every length from 0 to 40, and the characters that differ from base64.
for (let n = 0; n <= 40; n++) {
  const b = Array.from({ length: n }, (_, i) => (i * 37 + 250) & 255)
  assert.equal(b64url(b), Buffer.from(b).toString("base64url"), `b64url ${n}`)
}
assert.equal(b64url([251, 255, 254]), "-__-") // base64 would give "+//+"
assert.equal(b64url([255]), "_w") // no "=="

// percent-encoding agrees with encodeURIComponent on text without ! * ' ( )
for (const s of ["photos:read", "https://printshop.example/callback", "a b&c=d", "é€", "~-._"]) assert.equal(pct(s), encodeURIComponent(s))
assert.equal(pct("photos:read photos:write"), "photos%3Aread%20photos%3Awrite")

// verifier rules (RFC 7636 section 4.1): 43 to 128 characters from A-Z a-z 0-9 - . _ ~
assert.ok(VERIFIER_OK.test("a".repeat(43)) && VERIFIER_OK.test("a".repeat(128)))
assert.ok(!VERIFIER_OK.test("a".repeat(42)) && !VERIFIER_OK.test("a".repeat(129)) && !VERIFIER_OK.test("a".repeat(42) + "+"))
assert.equal(challengeS256("a".repeat(43)), createHash("sha256").update("a".repeat(43)).digest("base64url"))
assert.ok(sameText("abc", "abc") && !sameText("abc", "abd") && !sameText("abc", "ab") && !sameText("", "a"))

// all defences on: the happy path works and every attack is stopped by the check that was meant to stop it
const want: Record<string, string> = { stolen: "pkce", redirect: "redirect", state: "state", twice: "once", scope: "scopes" }
for (const r of runAttacks(ALL)) { assert.equal(r.succeeded, false, r.id); assert.equal(r.by, want[r.id], r.id) }
const w = new World(ALL), c = new Client(ALL)
const a = w.authorize(c.request(), NOW)
assert.equal(param(a.location, "state"), c.state)
const t = c.finish(w, a, NOW + 1)
assert.ok(t.access.startsWith("t_") && t.scope === "photos:read")
assert.equal(w.api(t.access, "photos:read", NOW + 2).status, 200)
assert.equal(w.api("t_nothing", "photos:read", NOW + 2).status, 401)
assert.equal(w.api(t.access, "photos:read", NOW + 3601).status, 401) // issued at NOW + 1 with a one-hour life

// a code expires, and a code is for its own client and redirect
const e = new World(ALL), ec = new Client(ALL)
const ea = e.authorize(ec.request(), NOW)
assert.equal(ec.finish(e, ea, NOW + 60).by, "expired")
assert.equal(ec.finish(e, ea, NOW + 59).by, "") // 59 seconds is inside the lifetime, but the code is still unused
// PKCE: the right verifier from the right client is the only thing that passes; other lengths and characters fail
const p = new World(ALL), pc = new Client(ALL)
const pa = p.authorize(pc.request(), NOW)
const base = { grant_type: "authorization_code", code: pa.code, client_id: "printshop", redirect_uri: REDIRECT }
for (const v of ["", "short", "a".repeat(129), RFC_VERIFIER + "!", pc.verifier.slice(1), b64url(ATTACKER_BYTES)]) assert.equal(p.token({ ...base, code_verifier: v }, NOW + 1).by, "pkce", `verifier ${v.length}`)
assert.equal(p.token({ ...base, client_id: "other", code_verifier: pc.verifier }, NOW + 1).by, "client")
assert.equal(p.token({ ...base, redirect_uri: EVIL_REDIRECT, code_verifier: pc.verifier }, NOW + 1).by, "binding")
assert.equal(p.token({ ...base, grant_type: "password", code_verifier: pc.verifier }, NOW + 1).error, "unsupported_grant_type")
assert.equal(p.token({ ...base, code: "", code_verifier: pc.verifier }, NOW + 1).by, "code")
assert.equal(p.token({ ...base, code: "c_nope", code_verifier: pc.verifier }, NOW + 1).by, "code")
assert.equal(p.token({ ...base, code_verifier: pc.verifier }, NOW + 1).error, "") // failed attempts did not burn it
assert.equal(p.token({ ...base, code_verifier: pc.verifier }, NOW + 2).by, "once")
// downgrade: a server that requires PKCE refuses an authorization request with no challenge, or with the plain method
assert.equal(p.authorize({ ...pc.request(), code_challenge: "" }, NOW).by, "pkce")
assert.equal(p.authorize({ ...pc.request(), code_challenge_method: "plain" }, NOW).by, "pkce")
// every other bad authorization request
assert.equal(p.authorize(pc.request({ client_id: "evilshop" }), NOW).by, "client")
assert.equal(p.authorize(pc.request({ response_type: "token" }), NOW).by, "response_type")
assert.equal(p.authorize(pc.request({ scope: "admin" }), NOW).by, "scope")
assert.equal(p.authorize(pc.request({ redirect_uri: REDIRECT + "/" }), NOW).by, "redirect") // exact means exact: one slash more fails

// each defence off, one at a time: exactly the attack it was for succeeds, and the table says which others still hold
const off = (k: keyof Defences): Defences => ({ ...ALL, [k]: false })
const survives = (k: keyof Defences) => runAttacks(off(k)).filter((r) => r.succeeded).map((r) => r.id)
assert.deepEqual(survives("pkce"), ["stolen"])
assert.deepEqual(survives("exactRedirect"), ["redirect"]) // PKCE does not help: the attacker made the link, with his own verifier
assert.deepEqual(survives("state"), []) // PKCE covers the forged callback
assert.deepEqual(survives("once"), ["twice"])
assert.deepEqual(survives("scopes"), ["scope"])
assert.deepEqual(runAttacks({ ...ALL, state: false, pkce: false }).filter((r) => r.succeeded).map((r) => r.id).sort(), ["state", "stolen"])
assert.equal(ATTACKS.length, 5)
assert.equal(attack("state", off("state")).by, "pkce")

// the whole run printed by lib is exactly what the TypeScript listing prints
const printed = execFileSync("node", ["content/lessons/computer-science/authentication/delegated/oauth2/code/flow.ts"], { encoding: "utf8" }).trimEnd().split("\n")
assert.deepEqual(printed, flowLines())
console.log("oauth check ok")
