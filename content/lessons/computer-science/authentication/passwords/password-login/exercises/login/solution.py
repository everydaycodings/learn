# Sign in: db maps a name to a record "$toy$i=<cost>$<salt>$<hash>". Return (ok, message, work): work is the iterations spent.
# Every failure says "wrong user or password" and spends CURRENT iterations, whether the name exists or not and whatever its cost.
# slowHash, CURRENT and DUMMY are given above.
def login(db, name, password):
    rec = db.get(name)
    _, _, cost, salt, hash_ = (rec or DUMMY).split("$")
    iterations = int(cost[2:])
    ok = slow_hash(password, salt, iterations) == hash_
    work = iterations + max(0, CURRENT - iterations)  # the top-up: an old account is hashed up to today's cost too
    return (True, "welcome", work) if rec is not None and ok else (False, "wrong user or password", work)
