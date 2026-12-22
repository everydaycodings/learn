// Sign in: db maps a name to a record "$toy$i=<cost>$<salt>$<hash>". Return [ok, message, work]: work is the iterations spent.
// Every failure says "wrong user or password" and spends CURRENT iterations, whether the name exists or not and whatever its cost.
// slowHash, CURRENT and DUMMY are given above.
function login(db: Record<string, string>, name: string, password: string): [boolean, string, number] {
  const rec = db[name]
  if (rec === undefined) return [false, "no such user", 0] // not finished: use DUMMY, and top up an old account
  const [, , cost, salt, hash] = rec.split("$")
  const ok = slowHash(password, salt, Number(cost.slice(2))) === hash
  return ok ? [true, "welcome", Number(cost.slice(2))] : [false, "wrong password", Number(cost.slice(2))]
}
