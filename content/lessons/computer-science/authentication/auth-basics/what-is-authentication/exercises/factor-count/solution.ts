// Count the factors in a login: how many different kinds of proof were used. KIND is given above.
function factorCount(proofs: string[]): number {
  return new Set(proofs.map((p) => KIND[p])).size
}
