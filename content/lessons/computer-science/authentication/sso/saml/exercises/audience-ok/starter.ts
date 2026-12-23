// True when the assertion names us: there is at least one audience restriction, and every restriction lists our entity ID.
function audienceOk(restrictions: string[][], ours: string): boolean {
  return restrictions.some((r) => r.includes(ours)) // not finished: every restriction must include us, and there must be one
}
