// Return "ok" when the user has paid for the key ID and the device is known. Otherwise return "not entitled" or "unknown device", checking payment first.
function decide(user: string, device: string, keyId: string, table: Record<string, string[]>, devices: string[]): string {
  if (!(table[user] ?? []).includes(keyId)) return "not entitled"
  if (!devices.includes(device)) return "unknown device"
  return "ok"
}
