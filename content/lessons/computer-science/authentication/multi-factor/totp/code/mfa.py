# The server side of alice's second factor: replay, a limit on wrong guesses, recovery codes stored hashed, and a phishing relay. Standard library only.
import hashlib
import hmac
import struct

KEY = bytes.fromhex("3a9c5e71b04d82f6c1e7a09b5d3f2468ace01357")  # alice's 20-byte secret
NOW = 1700000000  # the moment alice types her code: 20 seconds into step 56666666
LIMIT = 5  # wrong submissions before the account locks
WINDOW = 1  # steps either side of now that are accepted


def hotp(key, counter):
    digest = hmac.new(key, struct.pack(">Q", counter), hashlib.sha1).digest()
    offset = digest[19] & 0x0F
    return str((struct.unpack(">I", digest[offset:offset + 4])[0] & 0x7FFFFFFF) % 10 ** 6).zfill(6)


# @step account
def recovery_hash(code):
    clean = code.replace("-", "").upper()
    return hashlib.sha256(clean.encode()).hexdigest()  # @note Recovery codes are random with 80 bits, so a fast hash is enough. A password would need a slow one.


def new_account():
    return {"last_step": -1, "fails": 0, "locked": False, "recovery": {recovery_hash("ZK4M-7QP2-VN8T-XH3R")}}  # @note Only hashes are stored. A stolen database does not give working codes.
# @end


# @step login
def second_factor(acct, code, now):
    if acct["locked"]:
        return "locked"  # @note Checked first: a locked account does not even look at the code, so a guess cannot be confirmed.
    here = now // 30
    for step in range(here - WINDOW, here + WINDOW + 1):
        if hmac.compare_digest(hotp(KEY, step), code) and step > acct["last_step"]:  # @note A step at or below last_step was used already.
            acct["last_step"], acct["fails"] = step, 0
            return f"accepted step {step}"
    acct["fails"] += 1  # @note A wrong code and a replayed code both count as failures.
    if acct["fails"] >= LIMIT:
        acct["locked"] = True
    return "refused"


def redeem_recovery(acct, code):
    h = recovery_hash(code)
    if h in acct["recovery"]:
        acct["recovery"].discard(h)  # @note Single use: it is removed the moment it works.
        return "accepted"
    return "refused"
# @end


# @step demo
def show(label, value):
    print(f"{label:<26} : {value}")

typed = hotp(KEY, NOW // 30)  # what alice reads from her app and types into the fake page
a = new_account()
show("relay, 12 s after typing", second_factor(a, typed, NOW + 12))
show("alice's own submit", second_factor(a, typed, NOW + 13))  # @note The attacker used the code first, so alice's genuine attempt is the replay.
b = new_account()
show("relay, 45 s after typing", second_factor(b, typed, NOW + 45))
c = new_account()
guesses = 0
for g in range(1000000):
    guesses += 1
    second_factor(c, str(g).zfill(6), NOW)  # @note The attacker counts up from 000000. A code that matches would be accepted, so the limit has to stop it.
    if c["locked"] or c["fails"] == 0:
        break
show("brute force, limit 5", f"locked after {guesses} guesses" if c["locked"] else "got in")
show("chance in those guesses", f"{guesses * (2 * WINDOW + 1)} in 1000000")
show("alice's right code now", second_factor(c, hotp(KEY, NOW // 30), NOW))
d = new_account()
show("stored recovery hash", sorted(d["recovery"])[0][:16] + "...")
show("recovery code", redeem_recovery(d, "zk4m-7qp2-vn8t-xh3r"))
show("recovery code again", redeem_recovery(d, "ZK4M-7QP2-VN8T-XH3R"))
# @end
