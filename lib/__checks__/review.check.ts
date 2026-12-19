// Run: node lib/__checks__/review.check.ts
import assert from "node:assert/strict"
import { answer, day, dueIds, nextDue, parse, schedule } from "../review.ts"

const at = (m: number, d: number, h = 12) => new Date(2026, m - 1, d, h)
const A = "a#x/1"

// Finish on Jan 10 at 23:30: due the next calendar day, not 24h later.
let s = schedule({}, [A], at(1, 10, 23))
assert.deepEqual(dueIds(s, at(1, 10, 23)), [])
assert.deepEqual(dueIds(s, at(1, 11, 0)), [A])
assert.equal(nextDue(s, at(1, 10)), "2026-01-11")

// On-time ladder is measured from the finish: Jan 11 (1), Jan 13 (3), Jan 17 (7), then retired.
s = answer(s, A, true, at(1, 11))
assert.equal(s[A].due, "2026-01-13")
s = answer(s, A, true, at(1, 13))
assert.equal(s[A].due, "2026-01-17")
s = answer(s, A, true, at(1, 17))
assert.equal(s[A].due, null)
assert.deepEqual(dueIds(s, at(3, 1)), [])
assert.equal(nextDue(s, at(1, 17)), null)

// Scheduling an existing id (even retired) changes nothing.
assert.deepEqual(schedule(s, [A], at(2, 1)), s)

// Wrong: back to tomorrow, ladder restarts from today.
let w = schedule({}, [A], at(1, 10))
w = answer(w, A, true, at(1, 11))
w = answer(w, A, false, at(1, 13))
assert.equal(w[A].due, "2026-01-14")
w = answer(w, A, true, at(1, 14))
assert.equal(w[A].due, "2026-01-16") // today + 3 days from restart (Jan 13 + 3)

// Late reviewer is never due the same day again, and month ends roll over.
let l = schedule({}, [A], at(1, 30))
l = answer(l, A, true, at(2, 20))
assert.equal(l[A].due, "2026-02-21")
assert.equal(day(at(12, 31), 1), "2027-01-01")

// Oldest due first; unknown id answer is a no-op.
const two = schedule(schedule({}, ["b"], at(1, 1)), ["c"], at(1, 5))
assert.deepEqual(dueIds(two, at(1, 20)), ["b", "c"])
assert.equal(answer(two, "zzz", true, at(1, 20)), two)

// Malformed storage
for (const raw of [null, "", "{", "[]", "null", "3", '{"a":1}', '{"a":{"start":"x","step":0,"due":null}}', '{"a":{"start":"2026-01-01","step":9,"due":null}}']) assert.deepEqual(parse(raw), {})
assert.deepEqual(Object.keys(parse(JSON.stringify(s))), [A])
console.log("review ok")
