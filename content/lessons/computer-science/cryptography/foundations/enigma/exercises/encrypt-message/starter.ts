// Return the lamps that light as the letters of text (capitals only) are typed, with the rotors starting at the window positions start.
// stepRotors and pressKey are given above.
function encryptMessage(text: string, start: number[]): string {
  let pos = start
  let out = ""
  for (const ch of text) {
    out += ALPHA[pressKey(ALPHA.indexOf(ch), pos)] // not finished: when do the rotors move?
  }
  return out
}
