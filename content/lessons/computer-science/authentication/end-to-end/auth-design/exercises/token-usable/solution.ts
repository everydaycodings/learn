// Say whether an emailed token can be spent now: right purpose, not used yet (usedAt is null), and now is before expiresAt.
function tokenUsable(purpose: string, wanted: string, usedAt: number | null, expiresAt: number, now: number): boolean {
  return purpose === wanted && usedAt === null && now < expiresAt
}
