# Check the code alice typed against her stored record. Return a dict with keys "result", "triesLeft" and "used", the record's new state.
# Refuse in this order: empty (after trimming spaces), used, expired (now >= expires), too-many-tries. Then compare hashes: a match is "accepted" and marks the record used; a miss is "wrong" and costs one try.
# Given to you: hash_code(user, code), the stored form of a code.
def check_code(rec, user, typed, now):
    code = typed.strip()
    if code == "":
        return {"result": "empty", "triesLeft": rec["triesLeft"], "used": rec["used"]}
    if rec["used"]:
        return {"result": "used", "triesLeft": rec["triesLeft"], "used": True}
    if now >= rec["expires"]:
        return {"result": "expired", "triesLeft": rec["triesLeft"], "used": False}
    if rec["triesLeft"] <= 0:
        return {"result": "too-many-tries", "triesLeft": 0, "used": False}
    if hash_code(user, code) == rec["hash"]:
        return {"result": "accepted", "triesLeft": rec["triesLeft"], "used": True}
    return {"result": "wrong", "triesLeft": rec["triesLeft"] - 1, "used": False}
