// Run: node lib/__checks__/drmlimit.check.ts
// A toy store (made-up numbers): when the license server closes, which purchases still play. Checked by hand-worked cases
//. The threat table is checked against what the finished lessons say (STREAM_LIMIT from lib/licserver.ts).
import assert from "node:assert/strict"
import { STREAM_LIMIT } from "../licserver.ts"
import { DEFENCES, EFFECT, ORDER, PURCHASES, SHUTDOWN, THREATS, against, cell, firstDarkDay, playsOn, plays, protectedDays, strongest } from "../drmlimit.ts"

// stream: needs the server for every play
assert.equal(firstDarkDay("stream", 100, -1, 0), 100)
// stored with a 30-day license renewed on day 95: valid through day 124
assert.equal(firstDarkDay("stored", 100, 95, 30), 125)
// a license that would have ended before the shutdown can be renewed while the server still answers, so it never goes dark earlier
assert.equal(firstDarkDay("stored", 100, 60, 30), 100)
assert.equal(firstDarkDay("stored", 100, 60, 0), -1)
assert.equal(firstDarkDay("stored", 100, -1, 0), 100)
assert.equal(firstDarkDay("free", 100, -1, 0), -1)
// boundary days
assert.equal(playsOn(99, 100, 100), true)
assert.equal(playsOn(100, 100, 100), false)
assert.equal(playsOn(124, 100, 125), true)
assert.equal(playsOn(125, 100, 125), false)
assert.equal(playsOn(5000, 100, -1), true)
assert.deepEqual(PURCHASES.map((p) => [99, 100, 125, 130].map((d) => plays(p, d))), [
  [true, false, false, false], [true, true, false, false], [true, true, true, true], [true, false, false, false], [true, true, true, true],
])
// delay
assert.equal(protectedDays(0, 10, 90), 10)
assert.equal(protectedDays(0, 200, 90), 90)
assert.equal(protectedDays(0, 0, 90), 0)
assert.equal(protectedDays(20, 5, 90), 0)
assert.equal(protectedDays(10, 40, 90), 30)
// table shape and the earlier lessons
assert.equal(STREAM_LIMIT, 4) // the license-servers lesson: 4 screens
assert.ok(DEFENCES.find((d) => d.id === "lic")!.says.includes(`${STREAM_LIMIT} screens`))
for (const t of THREATS) assert.equal(EFFECT[t.id].length, DEFENCES.length, t.id)
assert.equal(Object.keys(EFFECT).length, THREATS.length)
for (const row of Object.values(EFFECT)) for (const e of row) assert.ok(ORDER.includes(e))
const all = DEFENCES.map((d) => d.id)
assert.equal(against("copy", all), "stops") // what-is-drm: file alone is noise, a friend's device gets no license
assert.equal(against("copy", ["hdcp", "rev", "mark"]), "none")
assert.equal(against("share", all), "limits") // license-servers: the screen limit
assert.equal(against("swcdm", ["enc", "lic"]), "none") // the keys come out of a CDM that was asked legitimately
assert.equal(against("swcdm", all), "limits") // revocation does not recall licences already issued (license-servers)
assert.equal(against("camera", all), "may trace") // what-is-drm: the analog hole stays; only a mark can follow it
assert.equal(against("camera", all.filter((d) => d !== "mark")), "none")
assert.equal(against("cable", ["enc", "lic", "cdm"]), "none")
assert.equal(cell("share", "mark"), "traces")
// nothing in the course stops a camera, and nothing but encryption and the license server stops plain copying
for (const d of DEFENCES) assert.notEqual(cell("camera", d.id), "stops")
for (const d of DEFENCES) if (cell("copy", d.id) === "stops") assert.ok(["enc", "lic"].includes(d.id))
assert.equal(strongest([]), "none")
assert.equal(strongest(["none", "traces", "limits"]), "limits")
assert.equal(strongest(["may trace", "traces"]), "traces")
assert.equal(SHUTDOWN, 100)
console.log("drmlimit ok")
