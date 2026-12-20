// True when password matches the record "$s256$<salt hex>$<hash hex>".
// fromHex and saltedHash are given above.
function verifyRecord(record: string, password: string): boolean {
  const [, name, saltHex, hash] = record.split("$")
  return name === "s256" && saltedHash(fromHex(saltHex), password) === hash
}
