# A password login: sign-up rules, a stored record, a sign-in that tells nothing, an upgrade at the next login, a throttle. Standard library only.
# OWASP prefers Argon2id. PBKDF2 is used here because all five languages can do it with the standard tools, and it is the FIPS-approved choice.
import hashlib
import hmac
import os

ITER = 600_000  # @note OWASP's current figure for PBKDF2-HMAC-SHA256. Raise it over time; every record says which cost it was made with.
OLD_ITER = 100_000  # @note What an account made years ago may still use.
FREE_TRIES = 5  # @note Failures allowed before the account refuses to answer for a while.
BLOCKLIST = {"correct horse battery staple", "password1234567"}  # @note A real one is a list of millions of breached and common passwords.
GUESSES = ["123456", "password", "qwerty", "letmein", "dragon", "monkey", "sunshine", "iloveyou", "admin", "welcome", "football", "shadow"]

def pbkdf2(password, salt, iterations):
    return hashlib.pbkdf2_hmac("sha256", password.encode(), salt, iterations, 32)

# @step register
def check_new(password):
    n = len(password)  # @note Count characters, not bytes. This listing uses plain ASCII; real input is normalised to Unicode NFC first.
    if n < 15: return "too short"  # @note NIST SP 800-63B-4: at least 15 characters when the password is the only factor.
    if n > 128: return "too long"  # @note Allow at least 64. A cap stops someone sending a megabyte to be hashed.
    if password.lower() in BLOCKLIST: return "blocklist"  # @note Refuse known passwords. There are no rules about capitals, digits or symbols.
    return "ok"

def make_record(password, iterations):
    salt = os.urandom(16)  # @note A new random salt for every password, every time it is set.
    return f"$pbkdf2-sha256$i={iterations}${salt.hex()}${pbkdf2(password, salt, iterations).hex()}"  # @note One record holds the algorithm, the cost, the salt and the hash.

def register(db, name, password):
    why = check_new(password)
    if why == "ok":
        db[name] = make_record(password, ITER)
    return why
# @end

DUMMY = make_record("a password nobody types", ITER)  # @note Made once at start-up, at today's cost. It is only ever used to burn time.

# @step check
def check(db, name, password, pad=True):
    rec = db.get(name)
    _, _, i, salt_hex, want = (rec or DUMMY).split("$")  # @note An unknown name borrows the dummy record, so it takes the same path as a known one.
    iterations, salt = int(i[2:]), bytes.fromhex(salt_hex)  # @note The record says which cost it was made with, so old and new records both work.
    got = pbkdf2(password, salt, iterations)
    work = iterations
    if pad and iterations < ITER:
        pbkdf2(password, salt, ITER - iterations)  # @note An old, cheaper record would answer faster and give itself away. Top it up to today's cost.
        work = ITER
    if rec is None or not hmac.compare_digest(got.hex(), want):  # @note Compare in constant time, and refuse an unknown name here, after the work was done.
        return False, "wrong user or password", work  # @note One answer for every failure.
    if iterations < ITER:
        db[name] = make_record(password, ITER)  # @note The right password is in hand, so store it again at today's cost. Never re-hash the stored hash.
    return True, "welcome", work
# @end

# @step throttle
def login(db, fails, name, password):
    if fails.get(name, 0) >= FREE_TRIES:  # @note Counted for every name typed, real or not, so the refusal does not show who exists.
        return False, "try again later", 0
    ok, message, work = check(db, name, password)
    fails[name] = 0 if ok else fails.get(name, 0) + 1
    return ok, message, work
# @end

def naive(db, name, password):  # the login to attack: quick exit, two messages, no limit
    rec = db.get(name)
    if rec is None:
        return False, "no such user", 0
    _, _, i, salt_hex, want = rec.split("$")
    got = pbkdf2(password, bytes.fromhex(salt_hex), int(i[2:]))
    return got.hex() == want, "welcome" if got.hex() == want else "wrong password", int(i[2:])

def fresh():
    db = {}
    register(db, "alice", "violet-teapot-marsh-47")
    db["bob"] = make_record("sunshine", OLD_ITER)
    return db

for label, pw in [('"Tr0ub4dor&3"', "Tr0ub4dor&3"), ('"correct horse battery staple"', "correct horse battery staple"), ("129 characters", "x" * 129), ('"violet-teapot-marsh-47"', "violet-teapot-marsh-47")]:
    print(f"policy {label}: {check_new(pw)}")
db = fresh()
algo, i, salt_hex, hash_hex = db["alice"].split("$")[1:]
print(f"record parts: algo={algo} {i} salt={len(bytes.fromhex(salt_hex))} bytes hash={len(bytes.fromhex(hash_hex))} bytes")
for label, name, pw in [("right password", "alice", "violet-teapot-marsh-47"), ("wrong password", "alice", "violet-teapot-marsh-48"), ("unknown user", "nobody", "violet-teapot-marsh-47")]:
    ok, message, work = check(db, name, pw)
    print(f"{label}: {ok} {message}, work {work}")
print(f"old account, wrong password, dummy only: work {check(db, 'bob', 'nope', pad=False)[2]}")
print(f"old account, wrong password, padded: work {check(db, 'bob', 'nope')[2]}")
ok, message, _ = check(db, "bob", "sunshine")
print(f"old account, right password: {ok} {message}, now stored at {db['bob'].split('$')[2]}")
print(f"stored hash typed as the password: {check(db, 'alice', hash_hex)[0]}")
db = fresh()
print(f"attack 1, naive: alice -> {naive(db, 'alice', 'x')[1]}, nobody -> {naive(db, 'nobody', 'x')[1]}")
print(f"attack 1, fixed: alice -> {check(db, 'alice', 'x')[1]}, nobody -> {check(db, 'nobody', 'x')[1]}")
print(f"attack 2, naive work: alice {naive(db, 'alice', 'x')[2]}, nobody {naive(db, 'nobody', 'x')[2]}")
print(f"attack 2, fixed work: alice {check(db, 'alice', 'x')[2]}, nobody {check(db, 'nobody', 'x')[2]}")
found = next((n for n, g in enumerate(GUESSES, 1) if naive(db, "bob", g)[0]), 0)
print(f'attack 3, naive: found "{GUESSES[found - 1]}" at guess {found}')
fails, refused, hit = {}, 0, False
for g in GUESSES:
    ok, message, _ = login(db, fails, "bob", g)
    refused += message == "try again later"
    hit = hit or ok
print(f"attack 3, throttled: {len(GUESSES)} guesses, {refused} refused, {'found' if hit else 'nothing found'}")
