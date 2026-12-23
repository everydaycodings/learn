// Return what goes in the VALUE of a KID in a PlayReady Header: the key ID in PlayReady's GUID order (the first three groups reversed), turned into bytes and written in base64.
// guidSwap is given and returns the swapped key ID as 32 hex digits.
function playreadyValue(kid: string): string {
  const swapped = kid // not finished: which order does PlayReady want? guidSwap is given
  const bytes = swapped.match(/../g)!.map((h) => parseInt(h, 16)) // hex digits to real bytes
  return btoa(String.fromCharCode(...bytes))
}
