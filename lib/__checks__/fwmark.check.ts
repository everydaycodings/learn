// Run: node lib/__checks__/fwmark.check.ts
// CRC-8/SMBUS against the CRC RevEng catalogue (https://reveng.sourceforge.io/crc-catalogue/1-15.htm): check value 0xf4 for "123456789".
// Then the A/B toy: round trips, damage, empty and short input, and the same output as the TypeScript listing.
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { fileURLToPath } from "node:url"
import {
  ALICE, BOB, CAROL, EVENT_SEGMENTS, FRAME_BITS, crc8, damage, extract, frameBits, idBytes, matches, mix, rank, schedule, segmentsNeeded, sessions, story, vote,
} from "../fwmark.ts"

assert.equal(crc8([...Buffer.from("123456789")]), 0xf4)
assert.equal(crc8([]), 0)
assert.equal(frameBits(ALICE).length, FRAME_BITS)
assert.equal(frameBits(0).join(""), "0".repeat(32)) // crc of three zero bytes is 0
assert.equal(frameBits(16777215).slice(0, 24).join(""), "1".repeat(24))

// every ID in a sample reads back from a clean copy, and from the same copy with the 30 first segments cut
for (const id of sessions(300)) {
  const c = schedule(id)
  assert.equal(c.length, EVENT_SEGMENTS)
  assert.equal(extract(c).id, id)
  assert.equal(extract(damage(c, 30)).id, id)
}
// alice's damaged copy: 118 readable, all 32 bits known
const d = damage(schedule(ALICE), 30)
assert.equal(extract(d).readable, 118)
assert.equal(extract(d).unknown.length, 0)
// too much cut: no ID, and no guess
const heavy = extract(damage(schedule(ALICE), 100))
assert.equal(heavy.id, null)
assert.equal(heavy.unknown.length, 1)
// empty and short copies give no ID and do not throw
assert.equal(extract("").id, null)
assert.equal(extract("ABAB").id, null)
assert.equal(extract("?".repeat(160)).unknown.length, 32)
// one flipped segment per bit is outvoted, three of five flipped is not
const c = schedule(CAROL)
const flip = (s: string, i: number) => s.slice(0, i) + (s[i] === "A" ? "B" : "A") + s.slice(i + 1)
let two = c; for (const i of [0, 32]) two = flip(two, i)
assert.equal(extract(two).id, CAROL)
let three = c; for (const i of [0, 32, 64]) three = flip(three, i)
assert.notEqual(extract(three).id, CAROL) // the flipped bit now fails the CRC, so no ID at all
assert.equal(extract(three).id, null)
// vote
assert.equal(vote(["A", "B", "B", "?", "A"]), -1)
assert.equal(vote(["A", "B", "B"]), 1)
assert.equal(vote(["?", "A"]), 0)
assert.equal(vote([]), -1)
// matches ignores unreadable segments
assert.equal(matches("AB?B", "ABAA"), 2)
// the sessions are distinct and alice, bob, carol come first
const ids = sessions()
assert.equal(new Set(ids).size, ids.length)
assert.deepEqual(ids.slice(0, 3), [ALICE, BOB, CAROL])
assert.ok(ids.every((i) => i >= 0 && i < 2 ** 24))
// the numbers quoted in the lesson
assert.equal(segmentsNeeded(32, 2), 32)
assert.equal(segmentsNeeded(32, 4), 16)
assert.equal(segmentsNeeded(8, 2), 8)
assert.equal(segmentsNeeded(33, 4), 17)
// collusion: the plain code does not return either colluder
const a = schedule(ALICE), b = schedule(BOB)
for (const how of ["alternate", "halves"] as const) {
  const m = mix(a, b, how)
  assert.equal(extract(m).id, null)
  assert.ok(rank(m, ids)[0].id !== ALICE || how === "halves")
}
assert.deepEqual(rank(mix(a, b, "alternate"), ids).slice(0, 2).map((r) => r.id), [7202501, 7400678]) // two strangers beat both colluders
assert.deepEqual(rank(mix(a, b, "halves"), ids).slice(0, 2).map((r) => r.id), [BOB, ALICE])
assert.deepEqual(idBytes(ALICE), [112, 163, 160])

// the story the lesson tells is the output of the TypeScript listing
const listing = fileURLToPath(new URL("../../content/lessons/computer-science/drm/beyond-encryption/forensic-watermarking/code/ab-variants.ts", import.meta.url))
const printed = execFileSync("node", [listing], { encoding: "utf8" }).trimEnd()
assert.equal(story().join("\n"), printed)
console.log("fwmark ok: " + story().length + " story lines")
