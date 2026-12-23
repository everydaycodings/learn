// A server checking a passkey sign-in, with node:crypto (built in, no packages).
// The data is real: Alice's laptop key is the RFC 6979 A.2.5 test key (never use it), and the bytes below were signed with it. A real server gets them from the browser.
import { createHash, createPublicKey, verify as ecdsaVerify } from "node:crypto"

const RP_ID = "example.com"
const ORIGINS = ["https://login.example.com"]
const LIFE = 120 // a challenge is good for two minutes
const ISSUED_AT = 1000
const HANDLES: Record<string, string> = {
  alice: "c33365947ebc596bd3176c740ce8b1d9b79597663fae9158be49fa5ec44825091034fb42c9a95f4ea0bf357dd99d32234c751e9e778534a4113dd517456d8650",
  bob: "b79572d09e39423e2911f8b0df89da2a309de66b53ff0bd1d4ad94aca6ecbb4041a67067463fbd63001591673c58c9096f273e382fa21905c18bf29cf466b054",
}
type Cred = { name: string; account: string; id: string; counter: number; be: number; pub: string }
const CREDS: Cred[] = [ // what we stored at registration: id, public key, last counter, backup eligible
  { name: "Alice's laptop", account: "alice", id: "98ae178307cf96da4d8b9b83d8a0d77b", counter: 7, be: 0,
    pub: "0460fed4ba255a9d31c961eb74c6356d68c049b8923b61fa6ce669622e60f29fb67903fe1008b8bc99a41ae9e95628bc64f2f1b20c2d7e9f5177a3c294d4462299" },
  { name: "Alice's phone", account: "alice", id: "2119a84fb7add84888dd4736502b8b1e", counter: 0, be: 1,
    pub: "0478e5d7ab7643e980345c1378cc0c2ae8696340f3839aea8655d134c8f646c3852955cd5d192342eb38c07682c84583abbe283cc60767bf590860d0c5add55789" },
  { name: "Bob's laptop", account: "bob", id: "b00d29a939ffa28c4d8b557dadf732d4", counter: 3, be: 0,
    pub: "04bb6c563a3e27dc1f028d6915905d77e4c269c3f2498fd9151ff8bee81c54bf0f654579be306baac8370e60eadd92b048a2ad4e8fb365bd739d8fd462a2ae3af5" },
]
const CHALLENGES: Record<string, string> = { // issued by this server, one per sign-in page, for sessions s1 to s3
  gjNGPENM6Ay5mt5iVnphvalvy62fNsaIqlbodGsjSRk: "s1",
  LEkyHQg3qyEiyZvU25nVlrxoqhVdWiJeMqoEUqk5G28: "s2",
  cFoYxKiPEKzoo6KrvfjVdA93WW8OVNsGPZX9THCknNQ: "s3",
}
const CLIENT = '{"type":"webauthn.get","challenge":"gjNGPENM6Ay5mt5iVnphvalvy62fNsaIqlbodGsjSRk","origin":"https://login.example.com","crossOrigin":false}'
const AUTH = "a379a6f6eeafb9a55e378c118034e2751e682fab9f2d30ab13d2125586ce19470500000008"
const SIG = "3044022009582e56bc24e586c60b11038b6b896c00cb4511ece3d8f9864f4816d1f2f25c02204ec83cc72bd1fed2641607db14cec447f811e4d033fdcd2722183ebc36b59a41"
const CLIENT_B = '{"type":"webauthn.get","challenge":"LEkyHQg3qyEiyZvU25nVlrxoqhVdWiJeMqoEUqk5G28","origin":"https://login.example.com","crossOrigin":false}'
const AUTH_B = "a379a6f6eeafb9a55e378c118034e2751e682fab9f2d30ab13d2125586ce19470500000003"
const SIG_B = "304402204bc230a358a1ef962523b92e027c3bca29bcc466fd8ec441d9626e01c410846d0220225c91836a7b13e6c08b637d40051cb6a2dfcf77675ecc669deb90ce05caba72"
const CLIENT_C = '{"type":"webauthn.get","challenge":"cFoYxKiPEKzoo6KrvfjVdA93WW8OVNsGPZX9THCknNQ","origin":"https://login.example.com","crossOrigin":false}'
const AUTH_C = "a379a6f6eeafb9a55e378c118034e2751e682fab9f2d30ab13d2125586ce19471d00000000"
const SIG_C = "3044022076577f2d6687e709b253a670b9e55e1e8bfa40594d266cad2e36586e7adc64c0022054178e2dfd4542bbadc910a3e441e59916d59c1145dda3566f142efbc4780286"
const SPKI_P256 = Buffer.from("3059301306072a8648ce3d020106082a8648ce3d030107034200", "hex") // the wrapper that says "P-256 public key follows"

type Server = { creds: Cred[]; used: Set<string> }
type Line = [name: string, ok: boolean, detail: string]
const newServer = (laptopCounter = 7): Server => ({ creds: CREDS.map((c, i) => ({ ...c, counter: i === 0 ? laptopCounter : c.counter })), used: new Set() })
const sha256 = (b: Buffer | string) => createHash("sha256").update(b).digest()
const hex = (s: string) => Buffer.from(s, "hex")

function verify(srv: Server, session: string, now: number, credId: Buffer, handle: Buffer | null, client: string, auth: Buffer, sig: Buffer): Line[] {
  const lines: Line[] = []
  const step = (name: string, ok: boolean, detail: string) => { lines.push([name, ok, detail]); return ok }

  // @step lookup
  const cred = srv.creds.find((c) => c.id === credId.toString("hex"))
  if (!step("credential", !!cred, cred ? "found: " + cred.name : "unknown credential id")) return lines
  if (!handle) { // @note The user was not named before the sign-in, so the answer must say who the passkey belongs to. A passkey with no user handle cannot be used this way.
    step("user handle", false, "no user handle in the response")
    return lines
  }
  const mine = handle.toString("hex") === HANDLES[cred!.account]
  if (!step("user handle", mine, mine ? "maps to " + cred!.account : "handle does not match the credential's account")) return lines // @note The handle must belong to the same account as the credential id. Otherwise one account's passkey could be used to claim another account.
  // @end

  // @step parse
  let c: Record<string, unknown> | null = null
  try {
    const j: unknown = JSON.parse(client)
    if (j && typeof j === "object" && !Array.isArray(j)) c = j as Record<string, unknown>
  } catch { /* not JSON */ }
  if (!c || auth.length < 37) { // @note Look at lengths before indexing. Authenticator data is at least 37 bytes: 32 for the hash, 1 for flags, 4 for the counter.
    step("format", false, "client data is not JSON or authenticator data is under 37 bytes")
    return lines
  }
  const flags = auth[32]
  const counter = auth.readUInt32BE(33) // @note The counter is four bytes, big-endian: the most significant byte first.
  // @end

  // @step challenge
  if (!step("type", c.type === "webauthn.get", `"${String(c.type)}"`)) return lines
  const chal = String(c.challenge)
  const issuedTo = CHALLENGES[chal] // @note Only a challenge this server issued, for this browser's session, counts. The table is ours, not the client's.
  const used = srv.used.has(chal)
  if (issuedTo === session) srv.used.add(chal) // @note Burn the challenge on first sight, even if a later check fails. A challenge works once.
  const age = now - ISSUED_AT
  let ok = false, detail: string
  if (issuedTo === undefined) detail = "not one we issued"
  else if (issuedTo !== session) detail = "issued to another session"
  else if (used) detail = "already used"
  else if (age >= LIFE) detail = `expired (${age} s old, limit ${LIFE})`
  else { ok = true; detail = `issued ${age} s ago, first use` }
  if (!step("challenge", ok, detail)) return lines
  // @end

  // @step origin
  const origin = c.origin
  const allowed = typeof origin === "string" && ORIGINS.includes(origin) && c.crossOrigin !== true // @note An exact match against our own list. Never startsWith, endsWith or includes: https://login.example.com.evil.test starts with the right text. https://app.example.com has the right RP ID but is not on the list either.
  if (!step("origin", allowed, allowed ? String(origin) : `${String(origin)} is not on our list`)) return lines
  // @end

  // @step site
  const rightSite = auth.subarray(0, 32).equals(sha256(RP_ID)) // @note The first 32 bytes must be the SHA-256 of our own RP ID.
  if (!step("rpIdHash", rightSite, rightSite ? "SHA-256 of " + RP_ID : "hash of another site")) return lines
  // @end

  // @step flags
  if (!(flags & 0x01)) { step("flags", false, "user not present (UP=0)"); return lines } // @note Bit 0, UP: someone touched the device.
  if (!(flags & 0x04)) { step("flags", false, "user not verified (UV=0)"); return lines } // @note Bit 2, UV: the device checked a fingerprint, face or PIN. We required it in the options, so we require it here.
  if (flags & 0x10 && !(flags & 0x08)) { step("flags", false, "BS=1 but BE=0: impossible"); return lines } // @note Bit 4 (BS, backed up) can only be set when bit 3 (BE, backup eligible) is set.
  if (((flags >> 3) & 1) !== cred!.be) { step("flags", false, "BE differs from the stored value"); return lines } // @note Backup eligibility is fixed when the passkey is made. If it changes, this is not the passkey we stored.
  step("flags", true, `UP=${flags & 1} UV=${(flags >> 2) & 1} BE=${(flags >> 3) & 1}`)
  // @end

  // @step signature
  const signed = Buffer.concat([auth, sha256(client)]) // @note The signed bytes are the authenticator data followed by the SHA-256 of the client data JSON, as exact bytes. Not the JSON itself, and not a re-encoded copy.
  let good = false
  try {
    const key = createPublicKey({ key: Buffer.concat([SPKI_P256, hex(cred!.pub)]), format: "der", type: "spki" }) // @note This also checks that the point is on the curve.
    good = ecdsaVerify("sha256", signed, key, sig) // @note The signature is DER (a wrapper of two integers), and verify hashes `signed` with SHA-256 itself. A malformed one may throw: that also means refuse.
  } catch { /* malformed */ }
  if (!step("signature", good, good ? `valid over ${signed.length} bytes` : "bad signature")) return lines
  // @end

  // @step counter
  let note: string
  if (cred!.counter === 0 && counter === 0) note = "0 and 0: this passkey keeps no count" // @note Many synced passkeys always send 0. Both zero means this passkey keeps no count, which is normal.
  else if (counter > cred!.counter) note = `${cred!.counter} -> ${counter}`
  else note = `went back: stored ${cred!.counter}, got ${counter}; accepted and flagged` // @note Not higher: a signal, not proof. The passkey may be copied, broken, or two sign-ins raced. We accept the sign-in, flag it, and keep the highest value seen.
  step("counter", true, note)
  cred!.counter = Math.max(cred!.counter, counter)
  return lines
  // @end
}

const verdict = (lines: Line[]) => {
  const [, ok, detail] = lines[lines.length - 1]
  return !ok ? "rejected: " + detail : detail.includes("flagged") ? "accepted, flagged" : "accepted"
}
const show = ([name, ok, detail]: Line) => `  ${name.padEnd(12)} ${ok ? "ok  " : "FAIL"} ${detail}`

// @step cases
const aId = hex(CREDS[0].id), handleA = hex(HANDLES.alice), handleB = hex(HANDLES.bob)
const args = [aId, handleA, CLIENT, hex(AUTH), hex(SIG)] as const
console.log("== genuine sign-in")
const srv = newServer()
const first = verify(srv, "s1", 1012, ...args)
console.log(first.map(show).join("\n"))
console.log("  => " + verdict(first))
const flipped = Buffer.from(hex(SIG)); flipped[flipped.length - 1] ^= 1
const otherSite = Buffer.from(hex(AUTH)); otherSite[0] ^= 1
const badId = Buffer.from(aId); badId[0] ^= 1
type Case = [string, Server, string, number, Buffer, Buffer | null, string, Buffer, Buffer]
const cases: Case[] = [
  ["same answer again", srv, "s1", 1012, aId, handleA, CLIENT, hex(AUTH), hex(SIG)],
  ["lookalike origin", newServer(), "s1", 1012, aId, handleA, CLIENT.replace("https://login.example.com", "https://login.example.com.evil.test"), hex(AUTH), hex(SIG)],
  ["origin app.example.com", newServer(), "s1", 1012, aId, handleA, CLIENT.replace("https://login.", "https://app."), hex(AUTH), hex(SIG)],
  ["other site's hash", newServer(), "s1", 1012, aId, handleA, CLIENT, otherSite, hex(SIG)],
  ["another account's handle", newServer(), "s1", 1012, aId, handleB, CLIENT, hex(AUTH), hex(SIG)],
  ["no user handle", newServer(), "s1", 1012, aId, null, CLIENT, hex(AUTH), hex(SIG)],
  ["unknown credential id", newServer(), "s1", 1012, badId, handleA, CLIENT, hex(AUTH), hex(SIG)],
  ["challenge too old", newServer(), "s1", 1130, ...args],
  ["challenge of another session", newServer(), "s2", 1012, ...args],
  ["flipped signature", newServer(), "s1", 1012, aId, handleA, CLIENT, hex(AUTH), flipped],
  ["empty signature", newServer(), "s1", 1012, aId, handleA, CLIENT, hex(AUTH), Buffer.alloc(0)],
  ["36-byte auth data", newServer(), "s1", 1012, aId, handleA, CLIENT, hex(AUTH).subarray(0, 36), hex(SIG)],
  ["empty client data", newServer(), "s1", 1012, aId, handleA, "", hex(AUTH), hex(SIG)],
  ["counter went back", newServer(8), "s2", 1012, aId, handleA, CLIENT_B, hex(AUTH_B), hex(SIG_B)],
  ["synced passkey, counter 0", newServer(), "s3", 1012, hex(CREDS[1].id), handleA, CLIENT_C, hex(AUTH_C), hex(SIG_C)],
]
for (const [name, s, ...rest] of cases) {
  const lines = verify(s, ...rest)
  const [last, ok, detail] = lines[lines.length - 1]
  console.log(`${name.padEnd(28)}: ${verdict(lines)}${ok && last === "counter" ? `  [${detail}]` : ""}`)
}
// @end
