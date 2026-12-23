// A Clear Key license server: read a license request, look up the keys, answer with a JWK Set. Rejects what it cannot trust.
const KEYS: Record<string, string> = { "7c745cac571cf7d74128e25c83c9a84e": "8a2f2a112c8b2bb32350df1dc6e93ae1" } // key ID -> content key, made up for this course

// @step base64url
function b64urlEncode(raw: Buffer): string {
  return raw.toString("base64url") // @note RFC 4648 section 5 alphabet (- and _), and no = padding at the end.
}

function b64urlDecode(text: string): Buffer | null {
  if (!/^[A-Za-z0-9_-]*$/.test(text) || text.length % 4 === 1) return null // @note Node's decoder skips junk, so the text is checked first.
  const raw = Buffer.from(text, "base64url")
  return b64urlEncode(raw) === text ? raw : null // @note Encoding the result must give the text back, which also rules out non-zero spare bits.
}
// @end

// @step parse-request
function parseRequest(text: string): { kids: string[]; type: string } | string {
  let req: { kids?: unknown; type?: unknown } | null
  try {
    req = JSON.parse(text)
  } catch {
    return "bad-json"
  }
  if (typeof req !== "object" || req === null || !Array.isArray(req.kids) || req.kids.length === 0 || !req.kids.every((k: unknown) => typeof k === "string") || typeof req.type !== "string") {
    return "bad-shape" // @note "kids" must be a non-empty list of strings and "type" a string.
  }
  if (req.type !== "temporary" && req.type !== "persistent-license") return "bad-type" // @note These are the two MediaKeySessionType values.
  const kids: string[] = []
  for (const k of req.kids) {
    const raw = b64urlDecode(k)
    if (raw === null || raw.length !== 16) return "bad-kid" // @note A key ID is exactly 16 bytes, written in base64url without padding.
    kids.push(raw.toString("hex"))
  }
  return { kids, type: req.type }
}
// @end

// @step build-license
function serve(text: string): { license?: string; error?: string } {
  const parsed = parseRequest(text)
  if (typeof parsed === "string") return { error: parsed }
  const keys = []
  for (const kid of parsed.kids) {
    if (!(kid in KEYS)) return { error: "unknown-kid" } // @note All or nothing: one unknown key ID refuses the whole request.
    keys.push({ kty: "oct", k: b64urlEncode(Buffer.from(KEYS[kid], "hex")), kid: b64urlEncode(Buffer.from(kid, "hex")) })
  }
  return { license: JSON.stringify({ keys, type: parsed.type }) } // @note A JWK Set: kty "oct" is a symmetric key, k its value, kid its name.
}
// @end

const KID_B64 = b64urlEncode(Buffer.from("7c745cac571cf7d74128e25c83c9a84e", "hex"))
const UNKNOWN = b64urlEncode(Buffer.from("00112233445566778899aabbccddeeff", "hex"))
console.log("kid b64url:", KID_B64)
console.log("kid back:", b64urlDecode(KID_B64)!.toString("hex"))
const request = `{"kids":["${KID_B64}"],"type":"temporary"}`
console.log("request:", request)
const licenseText = serve(request).license!
console.log("license:", licenseText)
console.log("key back:", b64urlDecode(JSON.parse(licenseText).keys[0].k)!.toString("hex"))
const cases: [string, string][] = [
  ["bad json", `{"kids":["${KID_B64}"],"type":"temporary",}`],
  ["kids not a list", `{"kids":"${KID_B64}","type":"temporary"}`],
  ["type permanent", `{"kids":["${KID_B64}"],"type":"permanent"}`],
  ["padded kid", `{"kids":["${KID_B64}=="],"type":"temporary"}`],
  ["unknown kid", `{"kids":["${UNKNOWN}"],"type":"temporary"}`],
  ["mixed kids", `{"kids":["${KID_B64}","${UNKNOWN}"],"type":"temporary"}`],
  ["empty text", ""],
  ["not an object", "[]"],
  ["empty kids", `{"kids":[],"type":"temporary"}`],
  ["no type", `{"kids":["${KID_B64}"]}`],
  ["kid in hex", `{"kids":["7c745cac571cf7d74128e25c83c9a84e"],"type":"temporary"}`],
]
for (const [label, text] of cases) console.log(`refused ${label}: ${serve(text).error}`)
