// Say whether this assertion ID was already used. seen maps each used ID to the time it can be forgotten. Return "replay" or "new".
function replayCheck(seen: Record<string, number>, id: string, now: number): string {
  return id in seen && seen[id] > now ? "replay" : "new"
}
