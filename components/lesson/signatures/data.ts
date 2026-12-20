// Shared values for the signature figures. Everything comes from lib/signatures.ts.
import { D, MALLORY_D, MESSAGE, POINTS, Q, TAMPERED, keyOf, sign, verify, type Point } from "@/lib/signatures"

export const show = (p: Point) => (p ? `(${p.x}, ${p.y})` : "infinity")
export const EX = sign(D, MESSAGE)
export const EX_Q = Q
export { D, MESSAGE, TAMPERED, POINTS, keyOf, sign, verify }
/** A private key for "someone else", never equal to the signer's. */
export const otherKey = (d: bigint) => (d === MALLORY_D ? MALLORY_D + 1n : MALLORY_D)
