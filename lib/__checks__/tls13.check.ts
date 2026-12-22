// Checks lib/tls13.ts against RFC 8448 section 3 ("Simple 1-RTT Handshake", January 2019), whose values were copied from the RFC text:
// the key schedule, traffic keys, Finished, and the encrypted records. Also the RFC 9846 section 4.5.2 CertificateVerify example,
// the CertificateVerify signature against the trace's own certificate (node:crypto), HKDF-Expand-Label against an HMAC loop in node:crypto,
// and every claim the lesson makes about records, downgrade markers and 0-RTT replay.
import assert from "node:assert/strict"
import { X509Certificate, constants, createHmac, verify } from "node:crypto"
import {
  CERTIFICATE, CERTIFICATE_VERIFY, CLIENT_HELLO, CLIENT_PRIV, CLIENT_PUB, DOWNGRADE_11, DOWNGRADE_12, ENCRYPTED_EXTENSIONS, HELLOS, RFC8448, SERVER_HELLO, SERVER_PRIV,
  SERVER_PUB, UP_TO_CV, ZERO, certVerifyContent, clientAcceptsOlder, deriveSecret, expandLabel, finishedVerify, fromHex, fromText, hkdfLabel, keySchedule, openRecord,
  recordNonce, replayEarlyData, runHandshake, sealRecord, sha256, toHex, trafficKeys, x25519, x25519Public,
} from "../tls13.ts"

const EXPECT = {
 "early": "33ad0a1c607ec03b09e6cd9893680ce210adf300aa1f2660e1b22e10f170f92a",
 "derived1": "6f2615a108c702c5678f54fc9dbab69716c076189c48250cebeac3576c3611ba",
 "shared": "8bd4054fb55b9d63fdfbacf9f04b9f0d35e6d63f537563efd46272900f89492d",
 "hsSecret": "1dc826e93606aa6fdc0aadc12f741b01046aa6b99f691ed221a9f0ca043fbeac",
 "hashCHSH": "860c06edc07858ee8e78f0e7428c58edd6b43f2ca3e6e95f02ed063cf0e1cad8",
 "cHs": "b3eddb126e067f35a780b3abf45e2d8f3b1a950738f52e9600746a0e27a55a21",
 "sHs": "b67b7d690cc16c4e75e54213cb2d37b4e9c912bcded9105d42befd59d391ad38",
 "derived2": "43de77e0c77713859a944db9db2590b53190a65b3ee2e4f12dd7a0bb7ce254b4",
 "main": "18df06843d13a08bf2a449844c5f8a478001bc4d4c627984d5a41da8d0402919",
 "sHsKey": "3fce516009c21727d0f2e4e86ee403bc",
 "sHsIv": "5d313eb2671276ee13000b30",
 "sFinished": "9b9b141d906337fbd2cbdce71df4deda4ab42c309572cb7fffee5454b78f0718",
 "hashSFin": "9608102a0f1ccc6db6250b7b7e417b1a000eaada3daae4777a7686c9ff83df13",
 "cAp": "9e40646ce79a7f9dc05af8889bce6552875afa0b06df0087f792ebb7c17504a5",
 "sAp": "a11af9f05531f856ad47116b45a950328204b4f44bfb6b3a4b4f1f3fcb631643",
 "sApKey": "9f02283b6c9c07efc26bb9f2ac92e356",
 "sApIv": "cf782b88dd83549aadf1e984",
 "cHsKey": "dbfaa693d1762c5b666af5d950258d01",
 "cHsIv": "5bd3c71b836e0b76bb73265f",
 "cFinished": "a8ec436d677634ae525ac1fcebe11a039ec17694fac6e98527b642f2edd5ce61",
 "clientFinishedMsg": "14000020a8ec436d677634ae525ac1fcebe11a039ec17694fac6e98527b642f2edd5ce61",
 "clientFinRecord": "170303003575ec4dc238cce60b298044a71e219c56cc77b0517fe9b93c7a4bfc44d87f38f80338ac98fc46deb384bd1caeacab6867d726c40546",
 "hashCFin": "209145a96ee8e2a122ff810047cc952684658d6049e86429426db87c54ad143d",
 "resMaster": "7df235f2031d2a051287d02b0241b0bfdaf86cc856231f2d5aba46c434ec196c",
 "cApKey": "17422dda596ed5d9acd890e3c63f5051",
 "cApIv": "5b78923dee08579033e523d9",
 "serverHsRecord": "17030302a2d1ff334a56f5bff6594a07cc87b580233f500f45e489e7f33af35edf7869fcf40aa40aa2b8ea73f848a7ca07612ef9f945cb960b4068905123ea78b111b429ba9191cd05d2a389280f526134aadc7fc78c4b729df828b5ecf7b13bd9aefb0e57f271585b8ea9bb355c7c79020716cfb9b1183ef3ab20e37d57a6b9d7477609aee6e122a4cf51427325250c7d0e509289444c9b3a648f1d71035d2ed65b0e3cdd0cbae8bf2d0b227812cbb360987255cc744110c453baa4fcd610928d809810e4b7ed1a8fd991f06aa6248204797e36a6a73b70a2559c09ead686945ba246ab66e5edd8044b4c6de3fcf2a89441ac66272fd8fb330ef8190579b3684596c960bd596eea520a56a8d650f563aad27409960dca63d3e688611ea5e22f4415cf9538d51a200c27034272968a264ed6540c84838d89f72c24461aad6d26f59ecaba9acbbb317b66d902f4f292a36ac1b639c637ce343117b659622245317b49eeda0c6258f100d7d961ffb138647e92ea330faeea6dfa31c7a84dc3bd7e1b7a6c7178af36879018e3f252107f243d243dc7339d5684c8b0378bf30244da8c87c843f5e56eb4c5e8280a2b48052cf93b16499a66db7cca71e4599426f7d461e66f99882bd89fc50800becca62d6c74116dbd2972fda1fa80f85df881edbe5a37668936b335583b599186dc5c6918a396fa48a181d6b6fa4f9d62d513afbb992f2b992f67f8afe67f76913fa388cb5630c8ca01e0c65d11c66a1e2ac4c85977b7c7a6999bbf10dc35ae69f5515614636c0b9b68c19ed2e31c0b3b66763038ebba42f3b38edc0399f3a9f23faa63978c317fc9fa66a73f60f0504de93b5b845e275592c12335ee340bbc4fddd502784016e4b3be7ef04dda49f4b440a30cb5d2af939828fd4ae3794e44f94df5a631ede42c1719bfdabf0253fe5175be898e750edc53370d2b",
 "serverAppRecord": "17030300432e937e11ef4ac740e538ad36005fc4a46932fc3225d05f82aa1b36e30efaf97d90e6dffc602dcb501a59a8fcc49c4bf2e5f0a21c0047c2abf332540dd032e167c2955d",
 "serverFinishedMsg": "140000209b9b141d906337fbd2cbdce71df4deda4ab42c309572cb7fffee5454b78f0718"
} as Record<string, string>
const hex = toHex

// both X25519 public keys come from the private keys, and both sides reach the same shared secret (RFC 8448 "IKM" of the handshake extract)
assert.equal(hex(x25519Public(CLIENT_PRIV)), RFC8448.clientPub)
assert.equal(hex(x25519Public(SERVER_PRIV)), RFC8448.serverPub)
assert.equal(hex(x25519(CLIENT_PRIV, SERVER_PUB)), EXPECT.shared)
assert.equal(hex(x25519(SERVER_PRIV, CLIENT_PUB)), EXPECT.shared)
// message sizes printed in the RFC
assert.deepEqual([CLIENT_HELLO.length, SERVER_HELLO.length, ENCRYPTED_EXTENSIONS.length, CERTIFICATE.length, CERTIFICATE_VERIFY.length], [196, 90, 40, 445, 136])

// HkdfLabel: the "info" values printed in RFC 8448 (key info, iv info, derived info, finished info)
assert.equal(hex(hkdfLabel("key", [], 16)), "001009746c733133206b657900")
assert.equal(hex(hkdfLabel("iv", [], 12)), "000c08746c73313320697600")
assert.equal(hex(hkdfLabel("derived", sha256([]), 32)), "00200d746c7331332064657269766564" + "20" + hex(sha256([])))
assert.equal(hkdfLabel("derived", sha256([]), 32).length, 49)
assert.equal(hex(hkdfLabel("finished", [], 32)), "00200e746c7331332066696e697368656400")
assert.equal(hex(sha256([])), "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855")
// our Expand-Label equals an independent HKDF-Expand written with node:crypto's HMAC
function hkdfExpand(prk: number[], info: number[], len: number): string {
  let t = Buffer.alloc(0)
  const out: Buffer[] = []
  for (let i = 1; Buffer.concat(out).length < len; i++) { t = createHmac("sha256", Buffer.from(prk)).update(Buffer.concat([t, Buffer.from(info), Buffer.from([i])])).digest(); out.push(t) }
  return Buffer.concat(out).subarray(0, len).toString("hex")
}
for (const [label, len] of [["key", 16], ["iv", 12], ["finished", 32], ["a longer label than usual", 50]] as const) {
  const prk = sha256(fromText("x")), ctx = [1, 2, 3]
  assert.equal(hex(expandLabel(prk, label, ctx, len)), hkdfExpand(prk, hkdfLabel(label, ctx, len), len))
}

// the schedule, step by step, against the RFC
const run = runHandshake()
assert.equal(hex(run.hashHellos), EXPECT.hashCHSH, "hash of ClientHello...ServerHello")
const s = run.schedule
assert.equal(hex(s.get("early")), EXPECT.early)
assert.equal(hex(s.get("derived1")), EXPECT.derived1)
assert.equal(hex(s.get("handshake")), EXPECT.hsSecret)
assert.equal(hex(s.get("c hs")), EXPECT.cHs)
assert.equal(hex(s.get("s hs")), EXPECT.sHs)
assert.equal(hex(s.get("derived2")), EXPECT.derived2)
assert.equal(hex(s.get("main")), EXPECT.main)
assert.equal(hex(run.hashThrough), EXPECT.hashSFin, "hash of ClientHello...server Finished")
assert.equal(hex(s.get("c ap")), EXPECT.cAp)
assert.equal(hex(s.get("s ap")), EXPECT.sAp)
// traffic keys
const cHsKeys = trafficKeys(s.get("c hs"))
assert.deepEqual([hex(run.sHsKeys.key), hex(run.sHsKeys.iv)], [EXPECT.sHsKey, EXPECT.sHsIv])
assert.deepEqual([hex(cHsKeys.key), hex(cHsKeys.iv)], [EXPECT.cHsKey, EXPECT.cHsIv])
assert.deepEqual([hex(run.sApKeys.key), hex(run.sApKeys.iv)], [EXPECT.sApKey, EXPECT.sApIv])
assert.deepEqual([hex(run.cApKeys.key), hex(run.cApKeys.iv)], [EXPECT.cApKey, EXPECT.cApIv])
// Finished, both directions, and the whole Finished message
assert.equal(hex(run.serverFinished), EXPECT.sFinished)
assert.equal(hex(run.finishedMsg), EXPECT.serverFinishedMsg)
assert.equal(hex(finishedVerify(s.get("c hs"), run.hashThrough)), EXPECT.cFinished)
// the resumption secret needs the client Finished too: RFC 8448 prints the hash of ClientHello...client Finished
const clientThrough = [...run.through, ...fromHex(EXPECT.clientFinishedMsg)]
assert.equal(hex(sha256(clientThrough)), EXPECT.hashCFin)
assert.equal(hex(deriveSecret(s.get("main"), "res master", clientThrough)), EXPECT.resMaster)
// a different shared secret gives a different tree
assert.notEqual(hex(keySchedule(ZERO, HELLOS, run.through).get("handshake")), EXPECT.hsSecret)

// records: the server's encrypted flight (679 bytes, sequence 0 under the server handshake keys) and the application records (sequence 0)
const flight = fromHex(EXPECT.serverHsRecord)
assert.equal(flight.length, 679)
const opened = openRecord(run.sHsKeys.key, run.sHsKeys.iv, 0, flight)!
assert.equal(opened.type, 22, "content type handshake")
assert.equal(hex(opened.content), hex([...ENCRYPTED_EXTENSIONS, ...CERTIFICATE, ...CERTIFICATE_VERIFY, ...run.finishedMsg]))
assert.equal(hex(sealRecord(run.sHsKeys.key, run.sHsKeys.iv, 0, opened.content, 22)), EXPECT.serverHsRecord, "sealing gives the same 679 bytes")
const clientApp = fromHex(RFC8448.clientAppRecord)
const payload = fromHex(RFC8448.appPayload)
assert.deepEqual(payload, Array.from({ length: 50 }, (_, i) => i))
assert.equal(hex(sealRecord(run.cApKeys.key, run.cApKeys.iv, 0, payload)), RFC8448.clientAppRecord)
assert.deepEqual(openRecord(run.cApKeys.key, run.cApKeys.iv, 0, clientApp), { type: 23, content: payload })
// the server sent a NewSessionTicket first (sequence 0), so its application record is sequence 1
assert.equal(hex(sealRecord(run.sApKeys.key, run.sApKeys.iv, 1, payload)), EXPECT.serverAppRecord)
assert.equal(hex(sealRecord(cHsKeys.key, cHsKeys.iv, 0, fromHex(EXPECT.clientFinishedMsg), 22)), EXPECT.clientFinRecord)
assert.equal(clientApp.length, 72) // 5 header + 50 content + 1 type + 16 tag
// what the lesson claims about records
const open0 = (rec: number[], seq = 0) => openRecord(run.cApKeys.key, run.cApKeys.iv, seq, rec)
assert.equal(open0(clientApp, 1), null, "wrong sequence number: the nonce differs")
assert.equal(open0(clientApp.map((b, i) => (i === 20 ? b ^ 1 : b))), null, "one flipped bit")
assert.equal(open0(clientApp.map((b, i) => (i === 4 ? b ^ 1 : b))), null, "the header is authenticated: length changed")
assert.equal(open0([]), null)
assert.equal(open0(clientApp.slice(0, 20)), null)
assert.equal(open0([...clientApp, 0]), null, "trailing byte")
const padded = sealRecord(run.cApKeys.key, run.cApKeys.iv, 0, payload, 23, 10)
assert.equal(padded.length, clientApp.length + 10)
assert.deepEqual(open0(padded), { type: 23, content: payload }, "padding is stripped")
assert.equal(open0(sealRecord(run.cApKeys.key, run.cApKeys.iv, 0, [], 23, 0))?.content.length, 0, "an empty record is fine")
assert.equal(open0(sealRecord(run.cApKeys.key, run.cApKeys.iv, 0, [0, 0, 0], 23, 0))?.content.length, 3, "zero bytes of content survive: the type byte stops the scan")
assert.equal(hex(recordNonce(run.cApKeys.iv, 0)), hex(run.cApKeys.iv))
assert.equal(hex(recordNonce(run.cApKeys.iv, 1)), EXPECT.cApIv.slice(0, 22) + (parseInt(EXPECT.cApIv.slice(22), 16) ^ 1).toString(16).padStart(2, "0"))
assert.equal(hex(recordNonce(new Array(12).fill(0), 2 ** 40 + 5)), "000000000000010000000005", "sequence 2^40 + 5, big-endian in 8 bytes")
assert.notEqual(hex(recordNonce(run.cApKeys.iv, 5)), hex(recordNonce(run.sApKeys.iv, 5)), "the two directions have different IVs")

// CertificateVerify: the RFC 9846 section 4.5.2 example, then the real signature in the trace, checked with the trace's own certificate
assert.equal(hex(certVerifyContent(new Array(32).fill(1))), "20".repeat(64) + "544c5320312e332c207365727665722043657274696669636174655665726966" + "79" + "00" + "01".repeat(32))
// the Certificate message: type 0b, 3-byte length, empty request context (1 byte), 3-byte list length, then a 3-byte cert length and the certificate
const certLen = (CERTIFICATE[8] << 16) | (CERTIFICATE[9] << 8) | CERTIFICATE[10]
const certDer = Buffer.from(CERTIFICATE.slice(11, 11 + certLen))
const cert = new X509Certificate(certDer)
const signed = Buffer.from(certVerifyContent(sha256([...CLIENT_HELLO, ...SERVER_HELLO, ...ENCRYPTED_EXTENSIONS, ...CERTIFICATE])))
const sig = Buffer.from(CERTIFICATE_VERIFY.slice(8)) // 2 bytes algorithm (0804 = rsa_pss_rsae_sha256), 2 bytes length, then the signature
assert.deepEqual(CERTIFICATE_VERIFY.slice(4, 6), [0x08, 0x04])
const pss = { key: cert.publicKey, padding: constants.RSA_PKCS1_PSS_PADDING, saltLength: 32 }
assert.equal(verify("sha256", signed, pss, sig), true, "CertificateVerify checks")
assert.equal(verify("sha256", Buffer.concat([signed, Buffer.from([0])]), pss, sig), false)
assert.equal(UP_TO_CV.length, 196 + 90 + 40 + 445 + 136)

// downgrade markers: RFC 9846 section 4.2.3
assert.equal(hex(DOWNGRADE_12), "444f574e47524401")
assert.equal(hex(DOWNGRADE_11), "444f574e47524400")
const rnd = (end: number[]) => [...new Array(24).fill(7), ...end]
assert.equal(clientAcceptsOlder("1.2", rnd(DOWNGRADE_12)).ok, false)
assert.equal(clientAcceptsOlder("1.1", rnd(DOWNGRADE_11)).ok, false)
assert.equal(clientAcceptsOlder("1.2", rnd([1, 2, 3, 4, 5, 6, 7, 8])).ok, true)
assert.equal(clientAcceptsOlder("1.2", rnd(DOWNGRADE_12).slice(1)).ok, true, "a 31-byte random is not checked here")

// 0-RTT replay: byte-for-byte copies of one request
assert.equal(replayEarlyData("none", "POST", 2), 3)
assert.equal(replayEarlyData("once", "POST", 2), 1)
assert.equal(replayEarlyData("safe-only", "POST", 2), 0)
assert.equal(replayEarlyData("safe-only", "GET", 2), 3)
assert.equal(replayEarlyData("none", "POST", 0), 1)
console.log("tls13 ok")
