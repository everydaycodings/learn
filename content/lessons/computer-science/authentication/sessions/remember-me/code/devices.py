# The devices page and the break-it lab: list remembered devices, revoke one or all, change the password, see what a leaked table gives, and compare rotation on and off.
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
    "77b494255f694ee6d7f073180bab9ac1e5b3f006109e6a8a1fc26b81a7e3fff1",
    "2010d060bdfed948dc572c1ace52581fad3e51986148e843be01054140d619b2",
    "8f19286009685b8bf72997480909f7145ab3c62de1354f8e6b312db3a9971693",
    "f288cffd0603821f0ecf4c4a20ec976d58fff4d4c5c76f7d9ff98ac5ea920906",
    "47ffdde7fe4c7c7777b042cdbad5406987f258a197f8920963fb98cd057f7a68",
    "7e7a3c52bb7249cc0fada06748dfa5bdba704ab7973fb211bd1c469b0346bbf3",
    "277ee9e56cb227988278277f432cb56925d45af709ec248de26cdcac5c37eb7f",
    "829da741aa7a2f50df89a0180d1169aac1f03cbfcc02b382ef0a2aee5b4c0376",
    "ee08eb502006828b34e2b2d4b0cb6c11bc054ff0cef708511e7023ee0d4da74d",
]
rows = {}  # selector -> the row the database keeps
rotate = True


def rand(n):
    return POOL.pop(0)[: 2 * n]  # n pretend-random bytes as 2n hex characters


def sha(text):
    return hashlib.sha256(text.encode()).hexdigest()


def issue(user, device, now):
    selector, validator = rand(6), rand(32)
    rows[selector] = {"user": user, "device": device, "hash": sha(validator), "prev": "", "rotated": now, "used": now, "expires": now + LIFE}
    return selector + ":" + validator


def redeem(value, now):
    if not re.fullmatch(r"[0-9a-f]{12}:[0-9a-f]{64}", value):
        return "malformed", None, None
    selector, validator = value.split(":")
    row = rows.get(selector)
    if row is None:
        return "unknown", None, None
    h = sha(validator)
    if hmac.compare_digest(h, row["hash"]):
        if now >= row["expires"]:
            del rows[selector]
            return "expired", None, None
        row["used"] = now
        if not rotate:
            return "ok", row["user"], None
        validator = rand(32)
        row["prev"], row["hash"], row["rotated"] = row["hash"], sha(validator), now
        return "ok", row["user"], selector + ":" + validator
    if row["prev"] and hmac.compare_digest(h, row["prev"]) and now - row["rotated"] <= GRACE and now < row["expires"]:
        return "race", row["user"], None
    del rows[selector]
    return "theft", None, None


# @step devices
def devices(user):
    mine = [(r["used"], s, r) for s, r in rows.items() if r["user"] == user]
    mine.sort(key=lambda t: (-t[0], t[1]))  # @note Most recently used first.
    return [(s, r["device"], r["used"] // DAY, r["expires"] // DAY) for _, s, r in mine]  # @note Name, selector and times. The hash and the validator are never listed.
# @end


# @step revoke
def revoke(user, selector):
    row = rows.get(selector)
    if row is None or row["user"] != user:  # @note A user may only revoke a row that is theirs. Without this check, anyone could end anyone's login by guessing a selector.
        return False
    del rows[selector]
    return True
# @end


# @step revoke-all
def revoke_all(user, keep=""):
    gone = [s for s, r in rows.items() if r["user"] == user and s != keep]  # @note Used for "log out everywhere" (keep the device that asked) and for a password change (keep nothing).
    for s in gone:
        del rows[s]
    return len(gone)
# @end


def say(label, text):
    print(label.ljust(32) + ": " + text)


def why(value, now):
    return redeem(value, now)[0]


laptop = issue("alice", "laptop", 0)
phone = issue("alice", "phone", 0)
issue("alice", "tablet", 0)
phone = redeem(phone, 2 * DAY)[2]
laptop = redeem(laptop, 5 * DAY)[2]
print("devices on day 6 (most recent first)")
for s, name, used, exp in devices("alice"):
    print("  %-7s %s  last used day %d, expires day %d" % (name, s, used, exp))
say("mallory revokes the phone", "removed" if revoke("mallory", phone[:12]) else "refused")
say("alice revokes the phone", ("removed" if revoke("alice", phone[:12]) else "refused") + ", %d left" % len(rows))
say("phone cookie on day 7", why(phone, 7 * DAY))
say("log out everywhere, keep laptop", "%d removed, %d left" % (revoke_all("alice", laptop[:12]), len(rows)))
say("password changed", "%d removed, %d left" % (revoke_all("alice"), len(rows)))

# A copy of the whole table. Is anything in it a cookie?
cookie = issue("alice", "laptop", 8 * DAY)
selector, validator = cookie.split(":")
plain = {selector: validator}  # the design that stores the validator as it is
say("leak, plain validators stored", "the table holds alice's cookie: " + ("yes" if selector + ":" + plain[selector] == cookie else "no"))
say("leak, hashes stored", "table value as a cookie: " + why(selector + ":" + rows[selector]["hash"], 9 * DAY) + ", rows left %d" % len(rows))

# The same stolen copy, with rotation off and on.
for rotate in (False, True):
    label = "rotation on" if rotate else "rotation off"
    mine = issue("alice", "laptop", 0)
    copy = mine
    r = redeem(mine, 3 * DAY)
    mine = r[2] or mine
    say(label + ", alice day 3", r[0])
    say(label + ", thief day 10", why(copy, 10 * DAY))
    if rotate:
        say(label + ", alice day 11", why(mine, 11 * DAY) + " (the row is gone, she types her password)")
    else:
        say(label + ", thief day 29", why(copy, 29 * DAY))
        say(label + ", alice day 30", why(mine, 30 * DAY))
