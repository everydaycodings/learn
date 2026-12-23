// Say whether a key is acceptable to read: "empty", "shape" (wrong pieces, lengths or characters), "checksum" (right shape, checksum does not fit) or "ok".
// A key has five pieces joined by underscores: exa, live or test, 8 hex characters, 40 hex characters, 8 hex characters. Hex characters are 0-9 and a-f in lower case.
// Given to you: checksum(text), which returns the checksum of a text as 8 hex characters.
function checkKey(key: string): string {
  return "ok" // not finished: refuse the empty key, the wrong shape and the wrong checksum, in that order
}
