function keccakRound(state: string[], ir: number): string[] {
  const s = chi(rhoPi(theta(state)))
  return s.map((h, i) => (i === 0 ? hexlane(lane(h) ^ RC[ir]) : h))
}
