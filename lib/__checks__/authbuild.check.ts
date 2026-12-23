// Checks lib/authbuild.ts. The cookie lines are copied from running both stacks (examples/auth-e2e), the hash string was made by pwdlib 0.4.2.
import assert from "node:assert/strict"
import { OWASP, PHC_EXAMPLE, SCRYPT, STEPS, SWITCHES, ATTACKS, attackWorks, betterAuthCookie, hasFlag, hostPrefixOk, originAllowed, parsePhc, rateStep, safeRedirect, slideExpiry, starletteCookie, tokenState } from "../authbuild.ts"

const BA = "__Host-session=Yqs0hDZVFVh2oSxSYqs0hDZVFVh2oSxS.sig%3D; Max-Age=604800; Path=/; HttpOnly; Secure; SameSite=Lax" // Better Auth 1.7.31
const ST = "__Host-session=abc; HttpOnly; Max-Age=604800; Path=/; SameSite=lax; Secure" // Starlette 1.11.2
assert.equal(betterAuthCookie("Yqs0hDZVFVh2oSxSYqs0hDZVFVh2oSxS.sig%3D", { httpOnly: true, secure: true }), BA)
assert.equal(starletteCookie("abc", { httpOnly: true, secure: true }), ST)
for (const line of [BA, ST]) { assert.ok(hostPrefixOk(line)); assert.ok(hasFlag(line, "httponly")) }
assert.ok(!hasFlag(starletteCookie("abc", { httpOnly: false, secure: true }), "HttpOnly"))
assert.ok(!hostPrefixOk(starletteCookie("abc", { httpOnly: true, secure: false })))
assert.ok(!hostPrefixOk(BA + "; Domain=example.com"))
assert.ok(!hostPrefixOk(BA.replace("Path=/", "Path=/app")))
assert.ok(!hostPrefixOk(BA.replace("__Host-", "__Secure-")))

const base = "https://example.com"
assert.equal(originAllowed("GET", "https://evil.example", "cross-site", base), true)
assert.equal(originAllowed("POST", base, "same-origin", base), true)
assert.equal(originAllowed("POST", "", "", base), true)
assert.equal(originAllowed("POST", "https://evil.example", "", base), false)
assert.equal(originAllowed("POST", base, "cross-site", base), false)
assert.equal(originAllowed("POST", "", "same-site", base), false)

// the limit used in the code: 10 a minute
let s: [boolean, number, number] = [true, 0, 0]
const seen: boolean[] = []
for (let t = 0; t < 12; t++) { s = rateStep(s[1], s[2], 100 + t, 10, 60); seen.push(s[0]) }
assert.deepEqual(seen, [true, true, true, true, true, true, true, true, true, true, false, false])
assert.deepEqual(rateStep(10, 100, 160, 10, 60), [true, 1, 160], "a new window")
assert.deepEqual(rateStep(10, 100, 159, 10, 60), [false, 10, 100])

const ok = ["https://example.com"]
assert.equal(safeRedirect("/dashboard?x=1", ok), "/dashboard?x=1")
assert.equal(safeRedirect("//evil.example", ok), "/")
assert.equal(safeRedirect("/\\evil.example", ok), "/")
assert.equal(safeRedirect("https://example.com.evil.example/", ok), "/")
assert.equal(safeRedirect("https://example.com", ok), "https://example.com")
assert.equal(safeRedirect("https://example.com/a", ok), "https://example.com/a")
assert.equal(safeRedirect("javascript:alert(1)", ok), "/")
assert.equal(safeRedirect("", ok), "/")

assert.equal(tokenState(200, null, 100), "ok")
assert.equal(tokenState(200, null, 200), "expired")
assert.equal(tokenState(200, 150, 160), "used")
assert.equal(tokenState(100, 90, 160), "used")

const ttl = 7 * 86400
assert.equal(slideExpiry(1000 + ttl, 1000, ttl), 1000 + ttl)
assert.equal(slideExpiry(1000 + ttl, 1000 + 86400, ttl), 1000 + ttl, "exactly a day: not yet")
assert.equal(slideExpiry(1000 + ttl, 1001 + 86400, ttl), 1001 + 86400 + ttl)

// Argon2id parameters: pwdlib's default is RFC 9106's low-memory choice, 64 MiB, 3 passes, 4 lanes.
assert.deepEqual(parsePhc(PHC_EXAMPLE), { algorithm: "argon2id", version: 19, memoryKiB: 65536, passes: 3, lanes: 4, salt: "aihWFzYaRpQOCOrMaEYxbA", tag: "FkkCiZkMVl2uHBPtU42MnhEMqceQXWDQoC7trMynOlY" })
assert.equal(SCRYPT.memoryMiB, 32)
assert.equal(OWASP.scryptMemoryMiB, 128)

// the lab: with one switch off, only its attack works; with none off, none does
assert.equal(STEPS.length, 11)
for (const a of ATTACKS) assert.equal(attackWorks([], a.id), false)
for (const sw of SWITCHES) for (const a of ATTACKS) assert.equal(attackWorks([sw.id], a.id), sw.opens === a.id)
assert.deepEqual(new Set(SWITCHES.map((x) => x.opens)), new Set(ATTACKS.map((a) => a.id)))
// the audit count never goes down, and each stack adds at most 2 events in a step
for (const k of ["ts", "py"] as const) STEPS.reduce((prev, st) => { assert.ok(st[k].audit >= prev && st[k].audit - prev <= 2, `${k} ${st.id}`); return st[k].audit }, 0)
console.log("authbuild checks passed")
