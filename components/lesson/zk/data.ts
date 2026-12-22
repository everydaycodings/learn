// Numbers shared by the figures. Every one comes from lib/zk.ts.
import { C, MESSAGE, R, TOY, X, challenge, commit, powers, publicKey, respond } from "@/lib/zk"

export const G = TOY
export const q = Number(G.q)
export const p = Number(G.p)
export const g = Number(G.g)
export const x = Number(X)
export const y = Number(publicKey(G, X)) // 8
export const r = Number(R) // 5
export const c = Number(C) // 3
export const t = Number(commit(G, R)) // 12
export const s = Number(respond(G, R, C, X)) // 4
export const POWERS = powers(G).map(Number) // 4^0 to 4^10 mod 23
export const msg = MESSAGE
export const fsC = Number(challenge(G, publicKey(G, X), commit(G, R), MESSAGE)) // 8
