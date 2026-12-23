// Build Lighthouse's init data for three DRM systems, then read the PlayReady one back the way a player would.

const KID = "7c745cac571cf7d74128e25c83c9a84e"
const COMMON = "1077efecc0b24d02ace33c1e52e2fb4b", WIDEVINE = "edef8ba979d64acea3c827dcd51d21ed", PLAYREADY = "9a04f07998404286ab92e65be0885f95"
const NAMESPACE = "http://schemas.microsoft.com/DRM/2007/03/PlayReadyHeader"
const CBCS = 0x63626373 // the four letters "cbcs" as one number, how Widevine's data writes the scheme
const hex = (b: Uint8Array | number[]) => Buffer.from(b).toString("hex")
const be32 = (n: number) => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]
const le32 = (n: number) => [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255]
const le16 = (n: number) => [n & 255, n >>> 8]

// @step guid-swap
function guidSwap(kid: string): string {
  if (!/^[0-9a-f]{32}$/.test(kid)) throw new Error("key ID must be 32 lowercase hex digits")
  const b = Buffer.from(kid, "hex")
  // @note A GUID is written as 4 bytes, 2 bytes, 2 bytes, then 8 bytes. PlayReady writes the first three groups backwards (little-endian) and the last group as it is.
  return hex([b[3], b[2], b[1], b[0], b[5], b[4], b[7], b[6], ...b.subarray(8)])
}
// @end

// @step common
function pssh(version: number, systemId: string, kids: string[], data: number[]): number[] {
  const body = [version, 0, 0, 0, ...Buffer.from(systemId, "hex")]
  if (version === 1) body.push(...be32(kids.length), ...kids.flatMap((k) => [...Buffer.from(k, "hex")])) // @note Only version 1 lists key IDs outside the system's own data. Version 0 leaves them inside the data.
  body.push(...be32(data.length), ...data)
  return [...be32(8 + body.length), ...Buffer.from("pssh"), ...body]
}

const commonPssh = (kid: string) => pssh(1, COMMON, [kid], []) // @note The W3C common system: version 1, the key ID, and no data at all.
// @end

// @step widevine
function varint(n: number): number[] {
  const out: number[] = []
  while (n > 127) { out.push((n % 128) | 128); n = Math.floor(n / 128) }
  out.push(n)
  return out
}

function widevineData(kid: string, contentId: string, scheme: number): number[] {
  const cid = [...Buffer.from(contentId)]
  // @note Protobuf writes each field as a tag, then the value. 0x12 is field 2 (key_id, length-delimited), 0x22 is field 4 (content_id), 0x48 is field 9 (protection_scheme, a number).
  return [0x12, 16, ...Buffer.from(kid, "hex"), 0x22, cid.length, ...cid, 0x48, ...varint(scheme)]
}

const widevinePssh = (kid: string) => pssh(0, WIDEVINE, [], widevineData(kid, "lighthouse", CBCS))
// @end

// @step playready-header
function playreadyHeader(kid: string): string {
  const value = Buffer.from(guidSwap(kid), "hex").toString("base64") // @note The KID in the header is the swapped GUID, in base64. Writing it unswapped is the classic bug.
  return `<WRMHEADER xmlns="${NAMESPACE}" version="4.3.0.0"><DATA><PROTECTINFO><KIDS>` +
    `<KID ALGID="AESCBC" VALUE="${value}"></KID></KIDS></PROTECTINFO>` +
    "<LA_URL>https://license.example.com/playready</LA_URL></DATA></WRMHEADER>"
}
// @end

// @step playready-object
function playreadyObject(xml: string): number[] {
  const text = [...Buffer.from(xml, "utf16le")] // @note The header is UTF-16, two bytes per letter.
  const record = [...le16(1), ...le16(text.length), ...text] // @note One record: type 1 (a PlayReady Header), its length, its text. All little-endian, unlike the pssh box around it.
  return [...le32(6 + record.length), ...le16(1), ...record]
}
// @end

// @step read-back
function readObject(b: number[]): string {
  if (b.length < 10) throw new Error("PlayReady Object is shorter than 10 bytes")
  const total = (b[0] | (b[1] << 8) | (b[2] << 16) | (b[3] << 24)) >>> 0
  if (total !== b.length) throw new Error(`length field says ${total} but there are ${b.length} bytes`)
  if ((b[4] | (b[5] << 8)) === 0) throw new Error("record count is 0")
  const kind = b[6] | (b[7] << 8), n = b[8] | (b[9] << 8) // @note This toy reads the first record only.
  if (10 + n > b.length) throw new Error(`record says ${n} bytes but ${b.length - 10} are left`)
  if (kind !== 1) throw new Error("first record is not a PlayReady Header")
  if (n % 2) throw new Error("header text has an odd number of bytes")
  return Buffer.from(b.slice(10, 10 + n)).toString("utf16le")
}

function headerKid(xml: string): string {
  const i = xml.indexOf('VALUE="')
  const j = i >= 0 ? xml.indexOf('"', i + 7) : -1
  if (j < 0) throw new Error("no KID in the header")
  const raw = Buffer.from(xml.slice(i + 7, j), "base64")
  if (raw.length !== 16) throw new Error(`KID is ${raw.length} bytes, not 16`)
  return guidSwap(raw.toString("hex")) // @note Swapping again undoes the swap: this is the key ID the license server looks up.
}

function psshPayload(box: number[]): [string, number[]] {
  const rd = (o: number) => ((box[o] << 24) | (box[o + 1] << 16) | (box[o + 2] << 8) | box[o + 3]) >>> 0
  if (box.length < 32 || Buffer.from(box.slice(4, 8)).toString() !== "pssh" || rd(0) !== box.length) throw new Error("not exactly one pssh box")
  if (box[8] > 1) throw new Error(`pssh version ${box[8]} is not 0 or 1`)
  const o = 28 + (box[8] === 1 ? 4 + 16 * rd(28) : 0)
  if (o + 4 > box.length) throw new Error("pssh is cut short")
  const size = rd(o)
  if (o + 4 + size !== box.length) throw new Error(`pssh data size is ${size} but ${box.length - o - 4} bytes are left`)
  return [hex(box.slice(12, 28)), box.slice(o + 4)]
}
// @end

// @step show
console.log("key ID", KID)
console.log("PlayReady order", guidSwap(KID))
console.log("PlayReady base64", Buffer.from(guidSwap(KID), "hex").toString("base64"))
const common = commonPssh(KID), wvData = widevineData(KID, "lighthouse", CBCS), wv = widevinePssh(KID)
console.log(`common pssh ${common.length} bytes`, hex(common))
console.log(`widevine data ${wvData.length} bytes`, hex(wvData))
console.log(`widevine pssh ${wv.length} bytes`, hex(wv.slice(0, 28)) + "...")
const xml = playreadyHeader(KID)
console.log(`playready header ${xml.length} characters`)
console.log(xml)
const obj = playreadyObject(xml)
const pr = pssh(0, PLAYREADY, [], obj)
console.log(`playready object ${obj.length} bytes, begins`, hex(obj.slice(0, 10)))
console.log(`playready pssh ${pr.length} bytes`)
const [system, payload] = psshPayload(pr)
console.log("read back:", system, headerKid(readObject(payload)))
const badCount = [...obj.slice(0, 4), 0, 0, ...obj.slice(6)]
const badLong = [...obj.slice(0, 8), 255, 255, ...obj.slice(10)]
const badOdd = [...obj.slice(0, 8), ...le16(obj.length - 11), ...obj.slice(10)]
const badKind = [...obj.slice(0, 6), 2, 0, ...obj.slice(8)]
const tries: [string, () => unknown][] = [
  ["short key ID", () => guidSwap("7c745cac")],
  ["object one byte short", () => readObject(obj.slice(0, -1))],
  ["record count 0", () => readObject(badCount)],
  ["record longer than the object", () => readObject(badLong)],
  ["odd record length", () => readObject(badOdd)],
  ["record of type 2", () => readObject(badKind)],
  ["header without a KID", () => headerKid("<WRMHEADER></WRMHEADER>")],
  ["KID of 3 bytes", () => headerKid('<KID VALUE="AAAA"></KID>')],
  ["pssh version 2", () => psshPayload([...wv.slice(0, 8), 2, ...wv.slice(9)])],
  ["pssh cut short", () => psshPayload(pr.slice(0, -1))],
]
for (const [name, run] of tries) {
  try { run() } catch (e) { console.log(`${name}: refused: ${(e as Error).message}`) }
}
// @end
