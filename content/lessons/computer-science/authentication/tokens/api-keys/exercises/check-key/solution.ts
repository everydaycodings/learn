// Say whether a key is acceptable to read: "empty", "shape" (wrong pieces, lengths or characters), "checksum" (right shape, checksum does not fit) or "ok".
// A key has five pieces joined by underscores: exa, live or test, 8 hex characters, 40 hex characters, 8 hex characters. Hex characters are 0-9 and a-f in lower case.
// Given to you: checksum(text), which returns the checksum of a text as 8 hex characters.
function checkKey(key: string): string {
  if (key === "") return "empty"
  const parts = key.split("_")
  const shaped = parts.length === 5 && parts[0] === "exa" && (parts[1] === "live" || parts[1] === "test") && parts[2].length === 8 && parts[3].length === 40 && parts[4].length === 8 && /^[0-9a-f]+$/.test(parts.slice(2).join(""))
  if (!shaped) return "shape"
  return checksum(key.slice(0, key.lastIndexOf("_"))) === parts[4] ? "ok" : "checksum"
}
