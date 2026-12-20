// True when the record should be replaced at the next successful login: it is not a scrypt record, or its cost (the ln= number) is below wantLn.
// Records look like $scrypt$ln=12,r=8,p=1$<salt hex>$<hash hex>.
function needsRehash(record: string, wantLn: number): boolean {
  const parts = record.split("$")
  return false // replace this
}
