# A toy license exchange: a device certificate chained to a vendor, a signed request with a nonce, a server that seals the key
# for one device, and a CDM that checks and opens it. This is a toy of our own, not the Widevine format (which is not public).
# The keys come from fixed seeds and the demo values are made up, so every run prints the same bytes. Real keys are random.
import hashlib

from cryptography.exceptions import InvalidSignature, InvalidTag
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey, Ed25519PublicKey
from cryptography.hazmat.primitives.asymmetric.x25519 import X25519PrivateKey, X25519PublicKey
from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.hkdf import HKDF

KEY_ID = bytes.fromhex("7c745cac571cf7d74128e25c83c9a84e")
CONTENT_KEY = bytes.fromhex("8a2f2a112c8b2bb32350df1dc6e93ae1")
IV = bytes.fromhex("f0e1d2c3b4a59687")
FILM = b"Lighthouse, frame 1"
LAST_DAY = 7  # the policy in the license: play until day 7
TOKENS = ["alice-token", "bob-token"]  # what the site's own backend accepts as signed in
REVOKED = [b"oldlap01"]  # the server's revocation list
RAW = {"encoding": serialization.Encoding.Raw, "format": serialization.PublicFormat.Raw}

def sha(*parts):
    return hashlib.sha256(b"".join(parts)).digest()

def nonce(n):
    return sha(b"nonce " + str(n).encode())[:16]  # a real device uses 16 random bytes; fixed here so the output repeats

# @step keys
def ed_pair(seed):
    k = Ed25519PrivateKey.from_private_bytes(seed)  # @note Ed25519 signs. The same 32-byte seed always gives the same key pair.
    return k, k.public_key().public_bytes(**RAW)

def x_pair(seed):
    k = X25519PrivateKey.from_private_bytes(seed)  # @note X25519 agrees on a shared secret with someone else's public key.
    return k, k.public_key().public_bytes(**RAW)

VENDOR, ROGUE, SERVER = ed_pair(sha(b"toy vendor ca")), ed_pair(sha(b"toy rogue ca")), ed_pair(sha(b"toy license server"))

def make_device(name, issuer=VENDOR):
    sign, enc = ed_pair(sha(name + b" sign")), x_pair(sha(name + b" enc"))
    body = name + sign[1] + enc[1]  # @note The certificate body: an 8-byte device ID and the two public keys. 72 bytes.
    cert = body + issuer[0].sign(b"cert:" + body)  # @note The vendor signs the body. That signature is the link of the chain.
    return {"id": name, "sign": sign, "enc": enc, "cert": cert}
# @end

ALICE, BOB = make_device(b"alice-01"), make_device(b"bobtv-01")
OLD, MALLORY = make_device(b"oldlap01"), make_device(b"mallory1", ROGUE)

# @step request
def make_request(dev, key_id, n, signer=None):
    body = key_id + n + dev["cert"]  # @note The key ID from the pssh, a fresh nonce and the device certificate: 16 + 16 + 136 bytes.
    return body + (signer or dev["sign"])[0].sign(b"requ:" + body)  # @note The device signs all of it, so nothing can be changed on the way.
# @end

def verify(pub, tag, body, sig):
    try:
        Ed25519PublicKey.from_public_bytes(pub).verify(sig, tag + body)
        return True
    except InvalidSignature:
        return False

def derive(shared, n, eph, enc_pub):
    return HKDF(hashes.SHA256(), 28, n, b"toy-lic" + eph + enc_pub).derive(shared)  # 16 bytes of AES key, then a 12-byte GCM nonce

# @step server
def handle(seen, token, req):
    if token not in TOKENS:
        return None, "not signed in"  # @note The site's own backend checks the viewer, then forwards the request bytes unread.
    return issue(seen, req)

def issue(seen, req):
    if len(req) != 232:
        return None, "malformed request"
    cert = req[32:168]
    body = cert[:72]
    if not verify(VENDOR[1], b"cert:", body, cert[72:]):
        return None, "certificate not signed by the vendor"  # @note The chain check: does the vendor's signature on the certificate hold?
    if body[:8] in REVOKED:
        return None, "device revoked"  # @note A device known to be broken is refused even though its certificate is genuine.
    if not verify(body[8:40], b"requ:", req[:168], req[168:]):
        return None, "bad request signature"  # @note The request was signed with the key in the certificate: whoever sent it holds that key.
    if req[:16] != KEY_ID:
        return None, "unknown key ID"
    n = req[16:32]
    if n in seen:
        return None, "nonce already used"  # @note A request seen before is a copy. Remember a nonce only after every check above has passed.
    seen.append(n)
    eph = x_pair(sha(b"ephemeral", n))  # @note A one-time key pair for this response. Fixed here for repeatable output; real servers use a random one.
    okm = derive(eph[0].exchange(X25519PublicKey.from_public_bytes(body[40:72])), n, eph[1], body[40:72])  # @note The shared secret only this device can also work out.
    plain = KEY_ID + CONTENT_KEY + LAST_DAY.to_bytes(4, "big")  # @note The license: key ID, content key and the policy (the last day).
    sealed = AESGCM(okm[:16]).encrypt(okm[16:], plain, n + body[:8])  # @note AES-GCM seals it. The nonce and device ID are authenticated but not hidden.
    head = n + eph[1] + sealed
    return head + SERVER[0].sign(b"resp:" + head), ""  # @note The server signs the whole response, so the CDM can tell it is genuine.
# @end

# @step cdm
def open_license(dev, outstanding, resp, today, check_nonce=True):
    if len(resp) != 164:
        return None, "malformed response"
    n, eph, sealed = resp[:16], resp[16:48], resp[48:100]
    if check_nonce and n != outstanding:
        return None, "response is for a different request"  # @note The CDM only accepts an answer to the request it made itself.
    if not verify(SERVER[1], b"resp:", resp[:100], resp[100:]):
        return None, "bad server signature"  # @note The server's public key is built into the CDM.
    okm = derive(dev["enc"][0].exchange(X25519PublicKey.from_public_bytes(eph)), n, eph, dev["enc"][1])  # @note Only this device's private key gives the same secret.
    try:
        plain = AESGCM(okm[:16]).decrypt(okm[16:], sealed, n + dev["id"])  # @note A wrong device, or any changed byte, fails the GCM tag.
    except InvalidTag:
        return None, "license cannot be opened"
    if today > int.from_bytes(plain[32:], "big"):
        return None, "license expired"  # @note The CDM enforces the policy, not the page.
    return plain[16:32], ""  # @note The key stays inside the CDM. In this toy that is only a promise.
# @end

def ctr(key, data):
    c = Cipher(algorithms.AES(key), modes.CTR(IV + bytes(8))).encryptor()
    return c.update(data) + c.finalize()

FILM_CT = ctr(CONTENT_KEY, FILM)

def play(key):
    return ctr(key, FILM_CT).decode()

def result(key, why):
    return 'plays "' + play(key) + '"' if key else "refused, " + why

def show(label, text):
    print(label.ljust(36) + ": " + text)

def flip(b, at):
    return b[:at] + bytes([b[at] ^ 1]) + b[at + 1:]

def through(seen, dev, outstanding, req, token, day=3, tamper=lambda r: r):
    resp, why = handle(seen, token, req)
    if resp is None:
        return result(None, why)
    return result(*open_license(dev, outstanding, tamper(resp), day))

req = make_request(ALICE, KEY_ID, nonce(1))
seen = []
resp, _ = handle(seen, "alice-token", req)
show("request from alice-01", str(len(req)) + " bytes, sha-256 starts " + sha(req).hex()[:16])
show("license response", str(len(resp)) + " bytes, sha-256 starts " + sha(resp).hex()[:16])
show("key bytes visible to the page", "yes" if CONTENT_KEY in req + resp else "no")  # the page sees both messages
for day in (3, 9):
    show("alice-01, day " + str(day), result(*open_license(ALICE, nonce(1), resp, day)))
show("no sign-in at the proxy", through([], ALICE, nonce(1), req, ""))
show("replayed request", through([nonce(1)], BOB, nonce(60), req, "bob-token"))
show("unknown device, rogue vendor", through([], MALLORY, nonce(2), make_request(MALLORY, KEY_ID, nonce(2)), "bob-token"))
show("alice-01 certificate, bobtv-01 key", through([], BOB, nonce(3), make_request(ALICE, KEY_ID, nonce(3), BOB["sign"]), "bob-token"))
show("revoked device oldlap01", through([], OLD, nonce(4), make_request(OLD, KEY_ID, nonce(4)), "alice-token"))
show("request edited in transit", result(*handle([], "alice-token", flip(req, 3))))
show("unknown key ID", result(*handle([], "bob-token", make_request(BOB, bytes.fromhex("11112222333344445555666677778888"), nonce(5)))))
show("response edited in transit", through([], ALICE, nonce(1), req, "alice-token", tamper=lambda r: flip(r, 60)))
show("old response replayed", through([nonce(1)], ALICE, nonce(2), make_request(ALICE, KEY_ID, nonce(2)), "alice-token", tamper=lambda r: resp))
show("alice-01 response on bobtv-01", through([], BOB, nonce(60), req, "alice-token"))
show("same, nonce check skipped", result(*open_license(BOB, nonce(1), resp, 3, check_nonce=False)))
