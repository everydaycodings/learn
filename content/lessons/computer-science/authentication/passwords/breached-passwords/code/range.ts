import { createHash } from "node:crypto"

// The sample replies: made up for this lesson, except that the hash of "password" is real. No network is used.
const REPLIES: Record<string, string[]> = {
  "5BAA6": [
    "075B2ADBE5876BD30689A245D5279EF4200:269",
    "1296C967D993C36654644B3C11D89D855A3:346",
    "1E4C9B93F3F0682250B6CF8331B7EE68FD8:9800000",
    "302F4D97B83682169D02C574D212D0D0AB3:170",
    "37D0DF52384A679C93E3D01E8A83A202D76:236",
    "5C2B0D3F1A9E47B8826D0F13A5E7C940B21:0",
    "A8C7011220CC902D9FFC5B6FDD8904088B0:51",
    "E8F5CB3F02BDF672D1686C692F47C1D4F48:163",
    "F61166034634547BAD770328C44B56D4F16:373",
    "FA09C3D8E1B5724F60A8D93E27C1B05E4D6:0",
  ],
  "D8EEF": [
    "147C2AB7E84CAE79E55F640EBF03967CAEF:267",
    "14D78FED1F8A4DF7EF51ABBB23FBE05F71D:157",
    "6A1CF7FC98B6A3ACD88752500E445782DEE:101",
    "6A3AA2D3DEFFE57EC8D31FAF7EB4146A840:327",
    "DAAFBF599660D547AAF18A1E63878F3F310:153",
    "EC768E494BB6658507312503C8D21E46914:80",
    "FFED2FDCB289F5C47C23897FC4F3A2DAA88:305",
  ],
}

const fetchRange = (prefix: string) => (REPLIES[prefix] ?? []).join("\r\n")

// @step hash
function sha1Hex(password: string): string {
  return createHash("sha1").update(password, "utf8").digest("hex").toUpperCase() // @note SHA-1 of the UTF-8 bytes, in upper-case hex: 40 characters. The service uses this form.
}
// @end

// @step split
function splitHash(h: string): [string, string] {
  return [h.slice(0, 5), h.slice(5)] // @note The prefix goes to the service. The 35-character suffix never leaves this machine.
}
// @end

// @step parse
function parseRange(body: string): [string, number][] {
  const rows: [string, number][] = []
  const seen = new Set<string>()
  for (const raw of body.split(/\r?\n/)) {
    const line = raw.trim()
    const at = line.indexOf(":")
    const suffix = at < 0 ? line : line.slice(0, at)
    const count = at < 0 ? "" : line.slice(at + 1)
    if (!/^[0-9A-Fa-f]{35}$/.test(suffix)) continue // @note Blank lines and junk are skipped, not trusted.
    if (!/^[0-9]{1,15}$/.test(count)) continue
    const up = suffix.toUpperCase()
    if (!seen.has(up)) {
      seen.add(up)
      rows.push([up, Number(count)])
    }
  }
  return rows
}
// @end

// @step find
function countIn(rows: [string, number][], suffix: string): number {
  for (const [s, count] of rows) {
    if (s === suffix.toUpperCase()) return count // @note A padding row has count 0, so it can never look like a match.
  }
  return 0
}
// @end

// @step check
function check(password: string) {
  const [prefix, suffix] = splitHash(sha1Hex(password))
  const rows = parseRange(fetchRange(prefix))
  return { prefix, suffix, rows, n: countIn(rows, suffix) }
}
// @end

for (const pw of ["password", "violet-teapot-marsh-47"]) {
  const { prefix, suffix, rows, n } = check(pw)
  const pad = rows.filter(([, c]) => c === 0).length
  console.log(pw)
  console.log(`  sha-1   ${sha1Hex(pw)}`)
  console.log(`  prefix  ${prefix} (sent)`)
  console.log(`  suffix  ${suffix} (kept)`)
  console.log(`  reply   ${rows.length} lines, ${pad} padding`)
  console.log(`  found   ${n} times: ${n > 0 ? "breached" : "not breached"}`)
}
console.log("edge cases")
const D = REPLIES["D8EEF"]
console.log(`  empty reply            : ${countIn(parseRange(""), "1E4C9B93F3F0682250B6CF8331B7EE68FD8")}`)
console.log(`  lower-case suffix      : ${countIn(parseRange(fetchRange("5BAA6")), "1e4c9b93f3f0682250b6cf8331b7ee68fd8")}`)
console.log(`  junk and blank lines   : ${parseRange("\noops\nAB:3\n" + D[0] + ":x\n" + D[1]).length} usable row`)
console.log(`  padding row asked for  : ${countIn(parseRange(fetchRange("5BAA6")), "5C2B0D3F1A9E47B8826D0F13A5E7C940B21")}`)
console.log(`  repeated suffix        : ${countIn(parseRange(D[0] + "\n" + D[0].slice(0, 35) + ":999"), "147C2AB7E84CAE79E55F640EBF03967CAEF")}`)
console.log(`  empty password         : ${splitHash(sha1Hex(""))[0]}`)
