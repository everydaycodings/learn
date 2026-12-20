// SHA-3 and SHAKE with Node's built-in crypto module. Run: node shake.ts
import { createHash } from "node:crypto"

// @step fixed
console.log("sha3-256 abc :", createHash("sha3-256").update("abc").digest("hex")) // @note A fixed-size hash: always 32 bytes.
// @end

// @step xof
const long = createHash("shake128", { outputLength: 32 }).update("abc").digest("hex") // @note SHAKE128 lets you ask for any length. Here 32 bytes.
const short = createHash("shake128", { outputLength: 16 }).update("abc").digest("hex") // @note The same input, 16 bytes.
console.log("shake128 32  :", long)
console.log("shake128 16  :", short)
console.log("prefix       :", long.startsWith(short) ? "yes" : "no") // @note The short output is the start of the long one. Ask for 16 and 32 bytes and the first 16 are identical, so never treat them as two separate keys.
// @end

// @step join
function tag(parts: string[], prefix: boolean): string {
  const data = Buffer.concat(parts.map((p) => Buffer.concat([prefix ? Buffer.from([p.length]) : Buffer.alloc(0), Buffer.from(p)]))) // @note With prefix: each part is stored with its length first, so the boundaries count.
  return createHash("shake128", { outputLength: 16 }).update(data).digest("hex")
}

console.log("ab|c, a|bc joined  :", tag(["ab", "c"], false) === tag(["a", "bc"], false) ? "same" : "different") // @note Plain joining: ab+c and a+bc are the same bytes, so the same tag. An attacker can move the boundary.
console.log("with lengths       :", tag(["ab", "c"], true) === tag(["a", "bc"], true) ? "same" : "different") // @note With lengths the two inputs differ. SP 800-185 standardises this idea as TupleHash.
// @end
