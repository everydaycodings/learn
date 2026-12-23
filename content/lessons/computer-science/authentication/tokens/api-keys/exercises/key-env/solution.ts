// Return the environment ("live" or "test") that a key is for. The key is pieces joined by underscores: service, environment, id, secret, checksum.
function keyEnv(key: string): string {
  return key.split("_")[1]
}
