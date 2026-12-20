// The running example for every SHA-256 figure: the message "abc" from FIPS 180-4, computed by lib/sha256.ts.
import { fromText, trace, word } from "@/lib/sha256"

export const ABC = fromText("abc")
export const TWO = fromText("abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq") // the NIST two-block message
export const ABC_TRACE = trace(ABC)
export const TWO_TRACE = trace(TWO)
export const hx = (b: number) => b.toString(16).padStart(2, "0")
export const w8 = word
export const bin32 = (x: number) => (x >>> 0).toString(2).padStart(32, "0").replace(/(.{8})(?=.)/g, "$1 ")
export const VAR_NAMES = ["a", "b", "c", "d", "e", "f", "g", "h"]
