# A refresh token store with three behaviours: no rotation, rotation only, and rotation with reuse detection. Standard library only.
import hashlib

DAY = 86400
LIFETIME = 30 * DAY  # a refresh token works for thirty days from the moment it is made


def sha(text):
    return hashlib.sha256(text.encode()).hexdigest()


def mint(n):
    return "rt_" + sha(f"demo-refresh-{n}")[:32]  # @note Demo only: a counter makes the output repeatable. A real server draws 32 bytes from its secure random generator.


# @step store
def new_store(mode):
    return {"mode": mode, "tokens": {}, "revoked": set(), "count": 0, "families": 0}


def add(store, family, now):
    store["count"] += 1
    token = mint(store["count"])
    store["tokens"][sha(token)] = {"family": family, "used": False, "expires": now + LIFETIME}  # @note Only the hash is stored. A stolen database does not hand out working tokens.
    return token


def login(store, now):
    store["families"] += 1  # @note Each sign-in starts a new family. Every token made by rotating it belongs to the same family.
    return add(store, store["families"], now)
# @end


# @step rotate
def decide(rec, revoked, now):
    if rec is None:
        return "unknown"
    if revoked:
        return "revoked"
    if now >= rec["expires"]:
        return "expired"
    return "reuse" if rec["used"] else "ok"  # @note A token already traded in should never come back. If it does, two parties hold a copy.


def refresh(store, token, now):
    rec = store["tokens"].get(sha(token))
    d = decide(rec, rec is not None and rec["family"] in store["revoked"], now)
    if d == "unknown":
        return "unknown token", None
    if d == "revoked":
        return "family revoked", None
    if d == "expired":
        return "expired", None
    if d == "reuse":
        if store["mode"] != "detect":
            return "refused: used before", None
        store["revoked"].add(rec["family"])  # @note The server cannot tell who is who. It kills the whole family, so the thief's newest token dies too. Alice signs in again.
        return "reuse: family revoked", None
    if store["mode"] == "none":
        return "ok", token  # @note Without rotation the same token works again and again until it expires.
    rec["used"] = True  # @note Rotation: the old token is retired the moment it is traded in...
    return "ok", add(store, rec["family"], now)  # @note ...and the answer carries a new one in the same family.
# @end


# @step demo
def story(title, mode):
    print(title)
    s = new_store(mode)
    held = {"alice": login(s, 0), "attacker": None}  # @note Alice signs in at second 0 and gets the first refresh token.
    held["attacker"] = held["alice"]  # @note A copy leaks at second 100: from here two parties hold the same token.

    def step(who, label, at):
        status, nxt = refresh(s, held[who], at)
        if nxt:
            held[who] = nxt
        print(f"{label:<20}: {status}")

    step("attacker", "attacker, minute 3", 200)
    step("alice", "alice, hour 1", 3600)
    step("attacker", "attacker, day 10", 10 * DAY)
    step("attacker", "attacker, day 29", 29 * DAY)
    step("attacker", "attacker, day 45", 45 * DAY)
    step("attacker", "attacker, day 70", 70 * DAY)


print(f"stored for token 1  : {sha(mint(1))[:16]}...")
story("no rotation", "none")
story("rotation only", "rotate")
story("rotation and reuse detection", "detect")
# @end
