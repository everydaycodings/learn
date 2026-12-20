// True when the record should be replaced at the next successful login: it is not a scrypt record, or its cost (the ln= number) is below wantLn.
// Records look like $scrypt$ln=12,r=8,p=1$<salt hex>$<hash hex>.
function needsRehash(record: string, wantLn: number): boolean {
  const parts = record.split("$")
  if (parts[1] !== "scrypt") return true
  const ln = Number(parts[2].split(",")[0].replace("ln=", ""))
  return ln < wantLn
}
