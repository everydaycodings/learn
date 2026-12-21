// The flags byte of authenticator data. Bit 0 = user present, bit 2 = user verified, bit 3 = backup eligible, bit 4 = backed up.
// Return [present, verified, eligible, backedUp].
function readFlags(flags: number): boolean[] {
  return [(flags & 1) !== 0, (flags & 4) !== 0, (flags & 8) !== 0, (flags & 16) !== 0]
}
