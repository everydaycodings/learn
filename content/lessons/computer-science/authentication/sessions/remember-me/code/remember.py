# A remember-me cookie that is split into a selector and a validator: issue it, redeem it with rotation, refuse bad ones, and catch a copy.
# Python standard library only. The "random" values are fixed so the output is the same every run; a real server uses secrets.token_hex.
import hashlib
import hmac
import re

DAY = 86400
LIFE = 30 * DAY
GRACE = 10
POOL = [
    "b40fa6ad1c2d7ad2dce0e9418b48d40860b75181c377f8c65fdbfc84fbea5362",
    "a342e5d8eadd1f845348569f3f47fbd5a02e817879fcf18f897a8e2a580f7b41",
    "95b4f9fd20940abbb109b14c8c9b7648761eda4cab44648543d695ae2b76b87c",
    "d8b0ee12fd3eaeb77d3a7061852ed50401abab0d7b28be97c34dab4c09540e72",
    "e4d430c21d053694dcad7ee624c864d86255860af5e18a6db9928443ccd1e1d4",
    "64ff44a4612d352c3d2261a413b49c285bc86ad45cee4d94a617ed4edc453339",
    "193942c35ecefb34cb86c6d7cd4c1e858e0acd1e4ae96b84ad9066532ea41cbf",
]
rows = {}  # selector -> the row the database keeps


def rand(n):
    return POOL.pop(0)[: 2 * n]  # n pretend-random bytes as 2n hex characters


def sha(text):
    return hashlib.sha256(text.encode()).hexdigest()


# @step issue
def issue(user, now):
    selector, validator = rand(6), rand(32)  # @note The selector (12 hex characters) finds the row. The validator (64 hex characters, 256 bits) is the secret.
    rows[selector] = {"user": user, "hash": sha(validator), "prev": "", "rotated": now, "expires": now + LIFE}  # @note Only the hash of the validator is stored. A copy of this table is not a copy of any cookie.
    return selector + ":" + validator
# @end


# @step redeem
def redeem(value, now):
    if not re.fullmatch(r"[0-9a-f]{12}:[0-9a-f]{64}", value):
        return "malformed", None, None  # @note Wrong shape: refuse before touching the table.
    selector, validator = value.split(":")
    row = rows.get(selector)
    if row is None:
        return "unknown", None, None  # @note Never issued, or already revoked.
    h = sha(validator)
    if hmac.compare_digest(h, row["hash"]):  # @note Constant-time compare of two hashes: the time taken says nothing about where they differ.
        if now >= row["expires"]:
            del rows[selector]
            return "expired", None, None  # @note The expiry is fixed when the cookie is issued. Rotating does not extend it.
        validator = rand(32)
        row["prev"], row["hash"], row["rotated"] = row["hash"], sha(validator), now  # @note Rotation: a new validator at every use. The old hash is kept for a few seconds only.
        return "ok", row["user"], selector + ":" + validator
    if row["prev"] and hmac.compare_digest(h, row["prev"]) and now - row["rotated"] <= GRACE and now < row["expires"]:
        return "race", row["user"], None  # @note The validator replaced a moment ago: two tabs sent the same cookie. Let this one in, give no new cookie.
    del rows[selector]  # @note A known selector with an old or invented validator. Assume the cookie was copied and end this device's token.
    return "theft", None, None
# @end


def show(r):
    why, user, cookie = r
    if why == "ok":
        return "ok, %s, new cookie %s" % (user, cookie)
    if why == "race":
        return "race, %s, no new cookie" % user
    return why


c0 = issue("alice", 0)
print("issue                    : cookie " + c0)
print("stored                   : hash " + rows[c0[:12]]["hash"])
r1 = redeem(c0, DAY)
print("day 1                    : " + show(r1))
print("day 1 + 3 s, old cookie  : " + show(redeem(c0, DAY + 3)))
print("day 2, old cookie        : " + show(redeem(c0, 2 * DAY)) + ", rows left %d" % len(rows))
print("day 2, newest cookie     : " + show(redeem(r1[2], 2 * DAY)))
print("empty cookie             : " + show(redeem("", 0)))
print("not a cookie             : " + show(redeem("hello", 0)))
print("unknown selector         : " + show(redeem("ffffffffffff:" + "0" * 64, 0)))
c1 = issue("alice", 0)
print("exactly 30 days later    : " + show(redeem(c1, LIFE)))
c2 = issue("alice", 0)
print("wrong validator          : " + show(redeem(c2[:13] + "0" * 64, 60)) + ", rows left %d" % len(rows))
