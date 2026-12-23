// Return the wanted tracks the device may have: the "hd" track only for level "L1".
function allowedKeys(level: string, wanted: string[]): string[] {
  return wanted.filter((t) => t !== "hd" || level === "L1")
}
