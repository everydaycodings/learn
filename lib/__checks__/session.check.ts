// Run: node lib/__checks__/session.check.ts
// HMAC-SHA-256 is checked against RFC 4231 test case 1 (https://www.rfc-editor.org/rfc/rfc4231.html). The cookie header rules are the ones in
// draft-ietf-httpbis-rfc6265bis-22 and the MDN page for Set-Cookie (prefix rules, SameSite=None needs Secure). The rest pins this lesson's own numbers.
import assert from "node:assert/strict"
import {
  ABSOLUTE, ATTACKS, IDLE, KEY, NAME, PROBES, REFUSED, Store, VARIANTS, attackWorks, demoId, demoIds, fixationRun, flagHeader, guessOdds, hmacHex,
  logoutHeader, probeRun, sessionHeader, setCookie, signCookie, verifyCookie, verifyWhy, wellFormed,
} from "../session.ts"

// --- HMAC: RFC 4231 test case 1 ---
assert.equal(hmacHex(new Array(20).fill(0x0b), "Hi There"), "b0344c61d8db38535ca8afceaf0bf12b881dc200c9833da726e9376c2e32cff7")

// --- ids ---
assert.equal(demoId(1), "2a35404b56616c77828d98a3aeb9c4cf")
assert.equal(demoId(1).length, 32) // 32 hex characters are 16 bytes, 128 bits
assert.ok(wellFormed(demoId(7)))
for (const bad of ["", "constructor", "A".repeat(32), "0".repeat(31), "0".repeat(33), null, undefined, 5, "0".repeat(31) + "g"]) assert.equal(wellFormed(bad), false)
assert.equal(guessOdds(1e9).toExponential(1), "2.9e-30") // a billion live sessions, one blind guess
assert.equal(2 ** 128, 3.402823669209385e38)

// --- the store ---
{
  const s = new Store()
  const id = s.create("alice", 0)
  assert.equal(id, demoId(1))
  assert.equal(s.lookup(id, 600), "alice")
  assert.equal(s.lookup(id, 2000), "alice") // 1400 s since the last use: kept, and the idle clock restarts
  assert.equal(s.lookup(id, 3800), null) // 1800 s since the last use: expired exactly at the limit
  assert.equal(s.lookup(id, 3900), null) // and the row is gone
  assert.equal(s.rows.size, 0)
  const a = s.create("", 5000) // anonymous
  assert.equal(s.lookup(a, 5001), "")
  const b = s.login(a, "alice", 5100)
  assert.equal(s.lookup(a, 5101), null) // the old id is dead
  assert.equal(s.lookup(b, 5101), "alice")
  const c = s.rotate(b, 5200)!
  assert.equal(s.lookup(b, 5201), null)
  assert.equal(s.lookup(c, 5202), "alice")
  assert.equal(s.rotate("nope", 5300), null)
  assert.equal(s.lookup("", 1), null)
  assert.equal(s.lookup("constructor", 1), null)
  assert.equal(s.lookup("0".repeat(32), 1), null)
  assert.equal(s.lookup(undefined, 1), null)
  s.destroy(c)
  assert.equal(s.lookup(c, 5203), null)
  s.destroy("not an id"); s.destroy(undefined) // never throws
  // log out everywhere
  const t = new Store()
  t.create("alice", 0); t.create("bob", 0); t.create("alice", 0)
  assert.equal(t.destroyAll("alice"), 2)
  assert.equal(t.rows.size, 1)
  // absolute: used every 1200 s, never idle, still ends at 28800 s
  const u = new Store(); const k = u.create("alice", 0)
  for (let x = 1200; x <= 27600; x += 1200) assert.equal(u.lookup(k, x), "alice")
  assert.equal(u.lookup(k, 28900), null)
  // rotation keeps the absolute clock
  let r = new Store().create("alice", 0); const rs = new Store(); r = rs.create("alice", 0)
  for (let x = 1200; x <= 27600; x += 1200) r = rs.rotate(r, x)!
  assert.equal(rs.lookup(r, 28900), null)
  assert.equal(IDLE, 1800); assert.equal(ABSOLUTE, 28800)
}
{ const n = demoIds(); assert.equal(n(), demoId(1)); assert.equal(n(), demoId(2)) }

// --- Set-Cookie ---
assert.equal(sessionHeader(demoId(1)), "__Host-sid=2a35404b56616c77828d98a3aeb9c4cf; Max-Age=28800; Path=/; Secure; HttpOnly; SameSite=Lax")
assert.equal(logoutHeader(), "__Host-sid=; Max-Age=0; Path=/; Secure; HttpOnly; SameSite=Lax")
assert.equal(setCookie("sid", "x", {}), "sid=x")
assert.equal(setCookie("sid", "x", { domain: "example.com", path: "/", secure: true, sameSite: "None" }), "sid=x; Domain=example.com; Path=/; Secure; SameSite=None")
const refuse = (f: () => unknown, m: string) => assert.throws(f, { message: m })
refuse(() => setCookie(NAME, "x", { secure: true, path: "/", domain: "example.com" }), REFUSED.host) // MDN: __Host- must not have Domain
refuse(() => setCookie(NAME, "x", { secure: true, path: "/app" }), REFUSED.host)
refuse(() => setCookie(NAME, "x", { path: "/" }), REFUSED.host)
refuse(() => setCookie("sid", "x", { sameSite: "None" }), REFUSED.none)
refuse(() => setCookie("sid", "a;b", {}), REFUSED.value)
refuse(() => setCookie("sid", "a\r\nSet-Cookie: x=1", {}), REFUSED.value)
refuse(() => setCookie("bad name", "x", {}), REFUSED.name)
refuse(() => setCookie("", "x", {}), REFUSED.name)
refuse(() => setCookie("sid", "x", { maxAge: -1 }), REFUSED.age)
refuse(() => setCookie("sid", "x", { maxAge: 1.5 }), REFUSED.age)

// --- signed cookie ---
{
  const v = signCookie("alice", 28800)
  assert.equal(v, "alice.28800.4aea3ac4fd230484d197fd588d34984e4e42a0974b9493258dd4c69ec5704ab0")
  assert.equal(verifyCookie(v, 100), "alice")
  assert.equal(verifyWhy(v, 28799).why, "ok")
  assert.equal(verifyWhy(v, 28800).why, "expired")
  assert.equal(verifyWhy(v.replace("alice", "bob"), 100).why, "tampered")
  assert.equal(verifyWhy(v.replace(".28800.", ".99999."), 100).why, "tampered")
  assert.equal(verifyWhy(v, 100, Array.from(Buffer.from("other key"))).why, "tampered")
  for (const m of ["", "alice", "alice.28800", ".28800." + "0".repeat(64), "alice.x.ab", "alice.28800." + "0".repeat(63)]) assert.equal(verifyWhy(m, 100).why, "malformed", m)
  assert.equal(verifyWhy("a.b.28800." + hmacHex(KEY, "a.b.28800"), 100).user, "a.b") // dots in the name are fine: the last two dots split
}

// --- flag lab: the whole table ---
const F = (httpOnly: boolean, secure: boolean, host: boolean, sameSite: "None" | "Lax" | "Strict") => ({ httpOnly, secure, host, sameSite })
const row = (f: ReturnType<typeof F>) => ATTACKS.map((a) => (attackWorks(f, a.id).works ? "1" : "0")).join("")
assert.equal(row(F(false, false, false, "None")), "110111") // None forces Secure, so sniffing fails, the rest works
assert.equal(row(F(false, false, false, "Lax")), "111011")
assert.equal(row(F(true, true, true, "Strict")), "010000") // everything set: only the script that acts as Alice still works
assert.equal(row(F(true, true, false, "Lax")), "010011")
assert.equal(flagHeader(F(true, false, true, "Lax")), "__Host-sid=a1b2c3; Max-Age=28800; Path=/; Secure; HttpOnly; SameSite=Lax") // __Host- forces Secure
assert.equal(flagHeader(F(false, false, false, "None")), "sid=a1b2c3; Max-Age=28800; Path=/; Secure; SameSite=None") // None forces Secure, so sniff is blocked
assert.equal(attackWorks(F(false, false, false, "None"), "sniff").works, false) // None and the prefix both force Secure, so sniffing is blocked as well

// --- fixation ---
assert.equal(fixationRun(false).attackerIn, true)
assert.equal(fixationRun(true).attackerIn, false)
assert.equal(fixationRun(true).final !== fixationRun(true).planted, true)

// --- probes: every variant, every probe ---
const EXPECTED: Record<string, string> = { plain: ".......X", cleanup: ".XXX....", prefix: "....XX..", reset: "...X....", idleonly: "..XX....", ours: "........" }
for (const v of VARIANTS) assert.equal(PROBES.map((p) => (probeRun(v.id, p.id).fooled ? "X" : ".")).join(""), EXPECTED[v.id], v.id)
assert.equal(probeRun("plain", "proto").got, "undefined")
assert.equal(probeRun("prefix", "empty").got, "alice")
assert.equal((Object as unknown as { seen?: number }).seen, undefined) // the plain-object probe did not write onto Object
console.log("session ok")
