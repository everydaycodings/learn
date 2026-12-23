// Count the other devices whose last heartbeat is less than 120 seconds old. The asking device never counts.
function streamsInUse(sessions: Record<string, number>, device: string, now: number): number {
  return Object.keys(sessions).length // not finished: skip the asking device and the silent ones
}
