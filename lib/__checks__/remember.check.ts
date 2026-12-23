// Run: node lib/__checks__/remember.check.ts
// SHA-256 is checked against the FIPS 180-4 example "abc" (https://csrc.nist.gov/projects/cryptographic-standards-and-guidelines/example-values, SHA-256 of "abc").
// The split cookie follows Paragon Initiative, "Secure Authentication in PHP with Long-Term Persistence" (2015): selector to look up, SHA-256 of the validator stored, hash_equals compare, expiry.
// NIST SP 800-63B-4 (final, Aug 2025): overall reauthentication timeout SHOULD be at most 30 days at AAL1, 24 hours at AAL2, SHALL be at most 12 hours at AAL3. The rest pins this lesson's own numbers.
import assert from "node:assert/strict"
import {
  COPY_DAY, DAY, FRESH, GRACE, LIFETIME, NAME, Store, THIEF_DAYS, USER, allowed, demoHex, demoRand, hashValidator, leak, parse, race, rememberHeader, selectorOf, simulate,
} from "../remember.ts"

// --- the hash ---
assert.equal(hashValidator("abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad")
assert.equal(LIFETIME, 2592000)

// --- fixed demo bytes ---
assert.equal(demoHex(1, 6), "b40fa6ad1c2d")
assert.equal(demoHex(1, 6), demoHex(1, 32).slice(0, 12)) // a shorter request is the start of the longer one (the listings rely on it)
assert.equal(demoHex(2, 32), "a342e5d8eadd1f845348569f3f47fbd5a02e817879fcf18f897a8e2a580f7b41")
{ const r = demoRand(); assert.equal(r(6), demoHex(1, 6)); assert.equal(r(32), demoHex(2, 32)) }

// --- parse: exactly 12 hex, a colon, 64 hex ---
const good = `${demoHex(1, 6)}:${demoHex(2, 32)}`
assert.deepEqual(parse(good), { selector: demoHex(1, 6), validator: demoHex(2, 32) })
for (const bad of ["", ":", "a:b", good + "0", good.toUpperCase(), good.replace(":", ";"), good.replace(":", "::"), `${demoHex(1, 6)}:${demoHex(2, 31)}`, null, undefined, 7, {}, ["a"]]) assert.equal(parse(bad), null)
assert.equal(selectorOf(good), demoHex(1, 6))

// --- the header ---
assert.equal(rememberHeader(good), `${NAME}=${good}; Max-Age=2592000; Path=/; Secure; HttpOnly; SameSite=Lax`)
assert.equal(rememberHeader(""), `${NAME}=; Max-Age=0; Path=/; Secure; HttpOnly; SameSite=Lax`)
assert.throws(() => rememberHeader("alice"))

// --- issue and redeem, as in the listing ---
{
  const s = new Store()
  const c0 = s.issue(USER, "laptop", 0)
  assert.equal(c0, good)
  const row = s.rows.get(selectorOf(c0))!
  assert.equal(row.hash, "e5dfc3915fcea15c8f3992de39a8797bcc5cb1916a450e19d5c65789e55a0169")
  assert.notEqual(row.hash, demoHex(2, 32)) // the table never holds the validator
  assert.equal(JSON.stringify([...s.rows]).includes(demoHex(2, 32)), false)
  const r1 = s.redeem(c0, DAY)
  assert.equal(r1.why, "ok"); assert.equal(r1.user, "alice")
  assert.equal(r1.cookie, `${demoHex(1, 6)}:${demoHex(3, 32)}`) // same selector, new validator
  assert.deepEqual(s.redeem(c0, DAY + 3), { user: "alice", cookie: null, why: "race" })
  assert.equal(s.redeem(c0, DAY + 3).cookie, null) // the forgiven request gets no new cookie
  assert.equal(s.redeem(c0, 2 * DAY).why, "theft") // the old one, later: a copy
  assert.equal(s.rows.size, 0)
  assert.equal(s.redeem(r1.cookie, 2 * DAY).why, "unknown") // alice's own newest cookie is revoked too
}
// grace boundary: 10 seconds is forgiven, 11 is not
{
  const s = new Store(); const c = s.issue(USER, "laptop", 0)
  s.redeem(c, 100)
  assert.equal(s.redeem(c, 110).why, "race")
  const t = new Store(); const d = t.issue(USER, "laptop", 0)
  t.redeem(d, 100)
  assert.equal(t.redeem(d, 111).why, "theft")
}
// refusals
{
  const s = new Store(); const c = s.issue(USER, "laptop", 0)
  for (const bad of ["", "hello", c + "x", null, undefined, 42, c.toUpperCase(), c.replace(":", "-")]) assert.equal(s.redeem(bad, 5).why, "malformed")
  assert.equal(s.redeem(`ffffffffffff:${"0".repeat(64)}`, 5).why, "unknown")
  assert.equal(s.rows.size, 1) // refusals do not touch the table
  assert.equal(s.redeem(c.slice(0, 13) + "0".repeat(64), 5).why, "theft") // known selector, invented validator
  assert.equal(s.rows.size, 0)
  const e = new Store(); const x = e.issue(USER, "laptop", 0)
  assert.equal(e.redeem(x, LIFETIME - 1).why, "ok")
  assert.equal(new Store().redeem(x, 0).why, "unknown")
  const f = new Store(); const y = f.issue(USER, "laptop", 0)
  assert.equal(f.redeem(y, LIFETIME).why, "expired") // exactly 30 days
  assert.equal(f.rows.size, 0)
}
// rotation does not extend the life
{
  const s = new Store(); let c = s.issue(USER, "laptop", 0)
  for (let d = 1; d < 30; d++) { const r = s.redeem(c, d * DAY); assert.equal(r.why, "ok"); c = r.cookie! }
  assert.equal(s.redeem(c, 30 * DAY).why, "expired")
}
// rotation off: the cookie never changes
{
  const s = new Store({ rotate: false }); const c = s.issue(USER, "laptop", 0)
  assert.deepEqual(s.redeem(c, DAY), { user: "alice", cookie: null, why: "ok" })
  assert.equal(s.redeem(c, 20 * DAY).why, "ok")
}

// --- the devices page ---
{
  const s = new Store()
  const laptop = s.issue(USER, "laptop", 0), phone = s.issue(USER, "phone", 0), tablet = s.issue(USER, "tablet", 0)
  s.issue("bob", "desktop", 0)
  s.redeem(phone, 2 * DAY); s.redeem(laptop, 5 * DAY)
  assert.deepEqual(s.devices(USER).map((d) => [d.device, d.lastUsed / DAY, d.expires / DAY]), [["laptop", 5, 30], ["phone", 2, 30], ["tablet", 0, 30]])
  assert.equal(JSON.stringify(s.devices(USER)).includes(demoHex(2, 32)), false)
  assert.equal(s.revoke("mallory", selectorOf(phone)), false)
  assert.equal(s.revoke("alice", selectorOf(phone)), true)
  assert.equal(s.revoke("alice", selectorOf(phone)), false) // already gone
  assert.equal(s.revoke("alice", 5), false)
  assert.equal(s.revokeAll(USER, selectorOf(laptop)), 1)
  assert.equal(s.devices(USER).length, 1)
  assert.equal(s.devices("bob").length, 1) // another user is untouched
  assert.equal(s.changePassword(USER), 1)
  assert.equal(s.devices(USER).length, 0)
  assert.equal(s.redeem(tablet, 7 * DAY).why, "unknown")
}

// --- thirty days ---
const word = (r: ReturnType<typeof simulate>, who: "alice" | "thief") => r.map((c) => c[who]).join(",")
{
  const off = simulate(false, false)
  assert.equal(off.length, 30)
  assert.deepEqual(off.filter((c) => c.thief === "in").map((c) => c.day), [10, 15, 20, 25]) // a copy works until the cookie expires
  assert.equal(off[29].thief, "locked out"); assert.equal(off[29].alice, "password") // day 30: the cookie is 30 days old
  assert.equal(off.filter((c) => c.alice === "password").length, 1)
  for (const first of [false, true]) {
    const on = simulate(true, first)
    assert.equal(on.filter((c) => c.thief === "in").length, first ? 1 : 0, "the thief gets in at most once")
    assert.equal(on.filter((c) => c.thief === "caught").length, first ? 0 : 1)
    assert.equal(on.filter((c) => c.alice === "password").length, 1, "alice types her password once, the day the copy is detected")
    assert.equal(on[first ? 9 : 10].alice, "password") // thief first: alice is stopped on day 10; thief second: on day 11
    assert.equal(on.slice(10).filter((c) => c.thief === "in").length, 0)
  }
  assert.equal(THIEF_DAYS.join(), "10,15,20,25,30"); assert.equal(COPY_DAY, 9)
  assert.equal(word(simulate(true, false), "alice").split(",").filter((x) => x === "remembered").length, 29)
}

// --- two tabs ---
assert.equal(race(3)[1].why, "race")
assert.equal(race(3, 0)[1].why, "theft") // no grace: the same two tabs look like theft
assert.equal(race(GRACE)[1].why, "race"); assert.equal(race(GRACE + 1)[1].why, "theft")

// --- a leak ---
{
  const l = leak()
  assert.equal(l.plainWorks, true); assert.equal(l.hashedWorks, false); assert.equal(l.hashedWhy, "theft")
  assert.equal(l.hash.length, 64)
}

// --- re-authentication ---
assert.equal(allowed("read inbox", "remember", 5 * DAY), "allow")
assert.equal(allowed("pay", "remember", 0), "ask for the password")
assert.equal(allowed("pay", "password", FRESH), "allow")
assert.equal(allowed("pay", "password", FRESH + 1), "ask for the password")
assert.equal(allowed("change email", "password", 60 * DAY), "ask for the password")
console.log("remember: ok")
