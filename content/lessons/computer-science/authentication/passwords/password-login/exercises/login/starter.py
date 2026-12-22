# Sign in: db maps a name to a record "$toy$i=<cost>$<salt>$<hash>". Return (ok, message, work): work is the iterations spent.
# Every failure says "wrong user or password" and spends CURRENT iterations, whether the name exists or not and whatever its cost.
# slowHash, CURRENT and DUMMY are given above.
def login(db, name, password):
    rec = db.get(name)
    if rec is None:
        return False, "no such user", 0  # not finished: use DUMMY, and top up an old account
    _, _, cost, salt, hash_ = rec.split("$")
    ok = slow_hash(password, salt, int(cost[2:])) == hash_
    return (True, "welcome", int(cost[2:])) if ok else (False, "wrong password", int(cost[2:]))
