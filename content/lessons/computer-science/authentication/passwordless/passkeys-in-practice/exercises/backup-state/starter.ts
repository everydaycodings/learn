// What do the backup bits of the flags byte say? "device-bound" (BE 0, BS 0), "can sync, not yet" (BE 1, BS 0), "synced" (BE 1, BS 1) or "impossible" (BE 0, BS 1).
function backupState(flags: number): string {
  const be = (flags >> 3) & 1
  const bs = (flags >> 4) & 1
  return be ? "synced" : "device-bound" // not finished: what does BS add, and which pair can never happen?
}
