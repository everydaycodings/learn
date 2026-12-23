// Values shared by the figures: alice's first token and its hash, made by lib/magic.ts.
import { hashToken, pretend, tokenFrom } from "@/lib/magic"

export const T1 = tokenFrom(pretend(1))
export const H1 = hashToken(T1)
export const short = (s: string, n = 16) => (s.length > n ? s.slice(0, n) + "…" : s)
export const LINK = `https://login.example.com/magic?t=${short(T1, 16)}`
