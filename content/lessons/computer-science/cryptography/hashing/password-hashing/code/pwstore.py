# Register, log in, and upgrade the cost at the next login, with scrypt. Standard library only.
import hashlib
import hmac
import os

WANT = 14  # @note The cost we want today: scrypt with N = 2^14, which needs 16 MiB for each hash. Raise it when your servers allow.
db = {}  # @note The "database": user name to one record string. Everything needed to check a password is inside it.
hashes = 0  # @note Counts hash computations, so the output can show that an unknown user costs the same as a known one.

def derive(password: str, salt: bytes, ln: int) -> bytes:
    global hashes
    hashes += 1
    return hashlib.scrypt(password.encode(), salt=salt, n=2**ln, r=8, p=1, maxmem=2**26, dklen=32)  # @note The password hash. The salt is a separate input, and N, r and p are the cost settings.

# @step register
def make_record(password: str, ln: int) -> str:
    salt = os.urandom(16)  # @note A fresh random 16-byte salt for every record, including every time the cost is raised.
    return f"$scrypt$ln={ln},r=8,p=1${salt.hex()}${derive(password, salt, ln).hex()}"  # @note The cost and the salt travel inside the record, so old records keep working after you change WANT.

def register(user: str, password: str, ln: int) -> None:
    db[user] = make_record(password, ln)
# @end

# @step verify
def cost_of(record: str) -> int:
    return int(record.split("$")[2].split(",")[0].removeprefix("ln="))

def check(record: str, password: str) -> bool:
    _, scheme, params, salt_hex, want = record.split("$")  # @note A record has five pieces, the first one empty: $scheme$cost$salt$hash.
    got = derive(password, bytes.fromhex(salt_hex), cost_of(record))  # @note Derive again with the cost and salt stored in the record, not with today's settings.
    return scheme == "scrypt" and hmac.compare_digest(got.hex(), want)  # @note Compare in constant time, so the time taken does not tell how many characters matched.
# @end

# @step login
DUMMY = make_record("no such user", WANT)  # @note A real record for a password nobody has. Unknown names are checked against it, so they cost the same time as records at today's cost. Records still at an older, lower cost answer faster: wrap them, as the text explains.

def login(user: str, password: str) -> bool:
    record = db.get(user)
    if record is None:
        check(DUMMY, password)  # @note Do the whole expensive step even though the answer is already no. A fast refusal would tell an attacker which names exist.
        return False
    if not check(record, password):
        return False
    if cost_of(record) < WANT:  # @note Only now do we hold the real password for a moment: the one time we can re-hash it.
        db[user] = make_record(password, WANT)  # @note Replace the record with one at today's cost and a new salt. The user notices nothing.
    return True
# @end

word = lambda ok: "accepted" if ok else "refused"
register("alice", "hunter2", 12)
print(f"alice registered at cost {cost_of(db['alice'])}")
print(f"wrong password : {word(login('alice', 'hunter3'))}, cost stays {cost_of(db['alice'])}")
print(f"right password : {word(login('alice', 'hunter2'))}, cost now {cost_of(db['alice'])}")
print(f"right again    : {word(login('alice', 'hunter2'))}, cost stays {cost_of(db['alice'])}")
before = hashes
print(f"unknown user   : {word(login('mallory', 'hunter2'))}, hashes computed: {hashes - before}")
print("same password, two records equal:", make_record("hunter2", WANT) == make_record("hunter2", WANT))
