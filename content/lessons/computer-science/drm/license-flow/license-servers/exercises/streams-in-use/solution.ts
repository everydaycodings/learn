// Count the other devices whose last heartbeat is less than 120 seconds old. The asking device never counts.
function streamsInUse(sessions: Record<string, number>, device: string, now: number): number {
  return Object.keys(sessions).filter((d) => d !== device && now - sessions[d] < 120).length
}
