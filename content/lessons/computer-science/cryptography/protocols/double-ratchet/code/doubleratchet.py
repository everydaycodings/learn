# A small, complete double ratchet (Signal specification) with X25519, HKDF-SHA256, HMAC-SHA256 and AES-128-GCM, on fixed test keys.
# For learning. Real products use libsignal. The listing ends by attacking its own receiver and printing what was refused.
import hashlib
import hmac as _hmac
from dataclasses import dataclass, field, replace
from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.asymmetric.x25519 import X25519PrivateKey, X25519PublicKey
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.hkdf import HKDF
from cryptography.hazmat.primitives.serialization import Encoding, PublicFormat

MAX_SKIP = 10  # most keys one message may make us skip
MAX_STORED = 20  # most skipped keys kept in all: the oldest goes first
AD0 = b"alice+bob ratchet v1"  # stands for the identity keys X3DH puts in the associated data

def hmac(key, data):
    return _hmac.new(key, data, hashlib.sha256).digest()

def be32(n):
    return n.to_bytes(4, "big")

# @step kdf
def hkdf(secret, salt, info, n):
    return HKDF(algorithm=hashes.SHA256(), length=n, salt=salt, info=info).derive(secret)

def kdf_ck(ck):
    return hmac(ck, b"\x01"), hmac(ck, b"\x02")  # @note One HMAC with the constant 1 gives the message key, one with 2 gives the next chain key. The chain key then forgets the old one.

def kdf_rk(rk, dh_out):
    o = hkdf(dh_out, rk, b"ratchet root v1", 64)  # @note The root key is the salt and the Diffie-Hellman output is the secret. The first 32 bytes are the new root key, the last 32 the new chain key.
    return o[:32], o[32:]
# @end

# @step lock
def lock_keys(mk):
    o = hkdf(mk, bytes(32), b"ratchet message v1", 28)  # @note A message key is used once, so a key and a nonce made from it are used once too.
    return o[:16], o[16:]

def seal(mk, pt, ad):
    key, nonce = lock_keys(mk)
    return AESGCM(key).encrypt(nonce, pt, ad)

def open_(mk, blob, ad):
    key, nonce = lock_keys(mk)
    try:
        return AESGCM(key).decrypt(nonce, blob, ad)
    except (InvalidTag, ValueError):
        return None
# @end

# @step keys
def public_of(priv):
    return X25519PrivateKey.from_private_bytes(priv).public_key().public_bytes(Encoding.Raw, PublicFormat.Raw)

def dh(priv, pub):
    try:
        out = X25519PrivateKey.from_private_bytes(priv).exchange(X25519PublicKey.from_public_bytes(pub))
    except ValueError:
        return None
    return None if out == bytes(32) else out  # @note A low-order public key gives an all-zero secret that anyone can predict. Refuse it, as RFC 7748 section 6.1 says.

def sha(s):
    return hashlib.sha256(s.encode()).digest()

def priv_of(who, i):
    return sha(f"ratchet test {who} key {i}")  # @note Fixed test keys, so every run and every language prints the same bytes. Real code draws fresh private keys from the system's random source.
# @end

# @step state
@dataclass(frozen=True)
class State:
    dhs_priv: bytes
    dhs_pub: bytes
    dhr: bytes | None
    rk: bytes
    cks: bytes | None
    ckr: bytes | None
    ns: int
    nr: int
    pn: int
    skipped: tuple  # (pub hex, n, message key)
    fresh: tuple

@dataclass(frozen=True)
class Msg:
    pub: bytes
    pn: int
    n: int
    ct: bytes

def header(m):
    return m.pub + be32(m.pn) + be32(m.n)  # @note The header is public: the sender's current ratchet key, how long the previous chain was, and this message's number.

def init_alice(sk, bob_pub, fresh):
    priv = fresh[0]
    rk, cks = kdf_rk(sk, dh(priv, bob_pub))  # @note Alice already knows Bob's first public key, so she can make a sending chain before he has said anything.
    return State(priv, public_of(priv), bob_pub, rk, cks, None, 0, 0, 0, (), tuple(fresh[1:]))

def init_bob(sk, priv, fresh):
    return State(priv, public_of(priv), None, sk, None, None, 0, 0, 0, (), tuple(fresh))

def fingerprint(s):
    parts = [s.dhs_priv, s.dhr or b"", s.rk, s.cks or b"", s.ckr or b"", be32(s.ns), be32(s.nr), be32(s.pn)]
    parts += [k[0].encode() + be32(k[1]) + k[2] for k in s.skipped]
    return hashlib.sha256(b"".join(parts)).hexdigest()
# @end

# @step send
def encrypt(s, pt):
    if s.cks is None:
        raise ValueError("no sending chain yet")
    mk, nxt = kdf_ck(s.cks)
    h = Msg(s.dhs_pub, s.pn, s.ns, b"")
    t = replace(s, cks=nxt, ns=s.ns + 1)  # @note The old chain key is replaced here, and mk is not stored anywhere: after this line the key for this message exists only in this function.
    return t, replace(h, ct=seal(mk, pt, AD0 + header(h)))  # @note The header goes in as associated data: it is not hidden, but changing it breaks the check.
# @end

# @step skip
def skip_to(t, until):
    if t["ckr"] is None:
        return None
    if t["nr"] + MAX_SKIP < until:
        return "too many skipped messages"  # @note The header says how far to skip, and anyone can write a header. Without this limit one forged message could make us compute billions of keys.
    while t["nr"] < until:
        mk, nxt = kdf_ck(t["ckr"])
        t["skipped"] = (t["skipped"] + [(t["dhr"].hex(), t["nr"], mk)])[-MAX_STORED:]  # @note A skipped key is kept so the late message can still open. Each one is a key that has not been deleted yet, so it weakens forward secrecy until it is used or dropped.
        t["ckr"] = nxt
        t["nr"] += 1
    return None
# @end

# @step ratchet
def dh_ratchet(t, pub):
    t["pn"], t["ns"], t["nr"], t["dhr"] = t["ns"], 0, 0, pub
    d1 = dh(t["dhs_priv"], pub)
    if d1 is None:
        return "the Diffie-Hellman result is all zeros"
    t["rk"], t["ckr"] = kdf_rk(t["rk"], d1)  # @note First the receiving chain, from our old private key and their new public key.
    t["dhs_priv"], t["fresh"] = t["fresh"][0], t["fresh"][1:]  # @note Then a brand new key pair of our own. This is what mixes in a secret the thief of an old state never saw.
    t["dhs_pub"] = public_of(t["dhs_priv"])
    d2 = dh(t["dhs_priv"], pub)
    if d2 is None:
        return "the Diffie-Hellman result is all zeros"
    t["rk"], t["cks"] = kdf_rk(t["rk"], d2)
    return None
# @end

# @step receive
def decrypt(s, m):
    t = dict(s.__dict__)  # @note Work on a copy. The real state is replaced only at the very end, and only if the message authenticates.
    t["skipped"] = list(s.skipped)
    def refuse(error):
        return s, None, error
    def done(plain):
        t["skipped"] = tuple(t["skipped"])
        return State(**t), plain, None
    ad = AD0 + header(m)
    for i, (pub, n, mk) in enumerate(t["skipped"]):
        if pub == m.pub.hex() and n == m.n:
            plain = open_(mk, m.ct, ad)
            if plain is None:
                return refuse("the check failed")
            del t["skipped"][i]  # @note A stored key is used once and then deleted.
            return done(plain)
    if t["dhr"] is None or m.pub != t["dhr"]:
        e = skip_to(t, m.pn) or dh_ratchet(t, m.pub)
        if e:
            return refuse(e)
    if m.n < t["nr"]:
        return refuse("this message number was already used")  # @note A replay lands here: its key was used and deleted.
    e = skip_to(t, m.n)
    if e:
        return refuse(e)
    mk, t["ckr"] = kdf_ck(t["ckr"])
    t["nr"] += 1
    plain = open_(mk, m.ct, ad)
    if plain is None:
        return refuse("the check failed")  # @note A forged message ends here and the caller still holds the old state, untouched.
    return done(plain)
# @end

# @step demo
SK = sha("ratchet test shared secret")  # stands for the secret X3DH or PQXDH agreed
alice = init_alice(SK, public_of(priv_of("bob", 0)), [priv_of("alice", i) for i in (1, 2, 3, 4)])
bob = init_bob(SK, priv_of("bob", 0), [priv_of("bob", i) for i in (1, 2, 3, 4)])
chat = [("A", "hi bob"), ("A", "lunch at noon?"), ("B", "yes, noon works"), ("B", "see you at the cafe"), ("A", "on my way"), ("A", "running 5 minutes late"), ("B", "no problem"), ("A", "arrived")]
first = []
for i, (frm, text) in enumerate(chat, 1):
    if frm == "A":
        alice, m = encrypt(alice, text.encode())
        bob, plain, _ = decrypt(bob, m)
    else:
        bob, m = encrypt(bob, text.encode())
        alice, plain, _ = decrypt(alice, m)
    first.append(m)
    print(f"{i} {'alice -> bob' if frm == 'A' else 'bob -> alice'}  pub {m.pub.hex()[:8]} pn {m.pn} n {m.n}  ct {m.ct.hex()[:8]}  opened: {plain.decode()}")

# Alice sends four more. Number 4 arrives first, number 2 never arrives.
later = []
for w in ("one", "two", "three", "four"):
    alice, m = encrypt(alice, w.encode())
    later.append(m)

def line(name, plain, error, state):
    got = f"opened {plain.decode()}" if plain else f"refused ({error})"
    print(f"{name:<26}: {got}, stored keys {len(state.skipped)}")

for i in (3, 0, 2):
    bob, plain, error = decrypt(bob, later[i])
    line(f"delivered {('one', 'two', 'three', 'four')[i]}", plain, error, bob)

kept = fingerprint(bob)
_, fifth = encrypt(alice, b"five")
attacks = [
    ("replay of three", later[2]),
    ("replay of message 1", first[0]),
    ("forged message", replace(fifth, ct=bytes([fifth.ct[0] ^ 1]) + fifth.ct[1:])),
    ("changed number in header", replace(fifth, n=fifth.n + 1)),
    ("n = 1000000", replace(fifth, n=1000000)),
    ("all-zero public key", replace(fifth, pub=bytes(32), pn=0)),
]
for name, m in attacks:
    state, plain, error = decrypt(bob, m)
    print(f"{name:<26}: {'ACCEPTED' if plain else f'refused ({error})'}, state unchanged: {'yes' if fingerprint(state) == kept else 'NO'}")
bob, plain, error = decrypt(bob, fifth)
line("genuine five", plain, error, bob)
# @end
