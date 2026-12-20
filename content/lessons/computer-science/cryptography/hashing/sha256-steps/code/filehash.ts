// Hash a file in chunks with Node's built-in crypto, then compare the result safely. Run: node filehash.ts
import { createHash, timingSafeEqual } from "node:crypto"
import { closeSync, mkdtempSync, openSync, readSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

// @step write
const path = join(mkdtempSync(join(tmpdir(), "dl-")), "download.bin") // @note A stand-in for a file you downloaded.
writeFileSync(path, "abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq") // @note 56 bytes, the NIST two-block example.
// @end

// @step stream
const h = createHash("sha256") // @note A hashing object that keeps the running value inside it.
const buf = Buffer.alloc(4) // @note Four bytes at a time so the loop shows. Real code reads 64 KiB or more.
const fd = openSync(path, "r")
let chunks = 0
for (let n = readSync(fd, buf, 0, 4, null); n > 0; n = readSync(fd, buf, 0, 4, null)) {
  h.update(buf.subarray(0, n)) // @note Feed one piece. The file is never held in memory all at once.
  chunks++
}
closeSync(fd)
const digest = h.digest("hex") // @note The final padding is added here, once, and the 32 bytes come out as 64 hex digits.
console.log("sha256 :", digest)
console.log("chunks :", chunks)
// @end

// @step compare
const published = "248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1" // @note What the download page says the hash should be.
const altered = "0" + published.slice(1) // @note The same text with its first digit changed, as if the file were damaged.
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b)) // @note timingSafeEqual takes the same time wherever the texts differ. It throws on different lengths, so check them first.
console.log("match   :", same(digest, published))
console.log("altered :", same(digest, altered)) // @note A single changed digit is enough to fail.
// @end
