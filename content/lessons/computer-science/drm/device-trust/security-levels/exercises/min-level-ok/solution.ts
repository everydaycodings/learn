// A PlayReady client binds a license only if its security level is at least the license's MinimumSecurityLevel.
function minLevelOk(clientLevel: number, minimum: number): boolean {
  return clientLevel >= minimum
}
