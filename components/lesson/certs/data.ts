// Shared values for the certificate figures. Everything comes from lib/certs.ts.
import { verify } from "@/lib/signatures"
import { bank, issuing, root, tbs, type Cert } from "@/lib/certs"

export const show = (p: { x: bigint; y: bigint } | null) => (p ? `(${p.x}, ${p.y})` : "infinity")
export const pairOf = (c: Cert) => `(${c.key.x}, ${c.key.y})`
/** The numbers of one signature check: the bank's certificate against the issuing CA's key. */
export const BANK_CHECK = verify(issuing.key, tbs(bank), bank.sig)
export const ISSUING_CHECK = verify(root.key, tbs(issuing), issuing.sig)
export const sigText = (c: Cert) => `R = ${show(c.sig.R)}, s = ${c.sig.s}`
