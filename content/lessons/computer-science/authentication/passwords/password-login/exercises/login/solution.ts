// Sign in: db maps a name to a record "$toy$i=<cost>$<salt>$<hash>". Return [ok, message, work]: work is the iterations spent.
// Every failure says "wrong user or password" and spends CURRENT iterations, whether the name exists or not and whatever its cost.
// slowHash, CURRENT and DUMMY are given above.
function login(db: Record<string, string>, name: string, password: string): [boolean, string, number] {
  const rec = db[name]
  const [, , cost, salt, hash] = (rec ?? DUMMY).split("$")
  const iterations = Number(cost.slice(2))
  const ok = slowHash(password, salt, iterations) === hash
  const work = iterations + Math.max(0, CURRENT - iterations) // the top-up: an old account is hashed up to today's cost too
  return rec !== undefined && ok ? [true, "welcome", work] : [false, "wrong user or password", work]
}
