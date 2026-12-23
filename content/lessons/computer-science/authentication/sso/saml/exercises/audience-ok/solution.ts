// True when the assertion names us: there is at least one audience restriction, and every restriction lists our entity ID.
function audienceOk(restrictions: string[][], ours: string): boolean {
  return restrictions.length > 0 && restrictions.every((r) => r.includes(ours))
}
