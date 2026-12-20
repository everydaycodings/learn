// The lesson's one public key, from lib/lattice.ts. Computed once on the client and the server.
import { M, N, SECRET, errors, makeB, publicMatrix, dot, residuals, solve } from "@/lib/lattice"

export const { A, masks } = publicMatrix()
export const B_OF = (noise: number) => makeB(A, SECRET, errors(noise))
export { M, N, SECRET, dot, residuals, solve }
