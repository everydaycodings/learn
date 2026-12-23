# The account side of passkeys: the options we send at registration, the checks on the response, what we store, and what keeps Alice from locking herself out.
# Python standard library only. The registration response below is built the way a browser builds it (attestation "none"); a real server gets it from navigator.credentials.create().
import base64
import hashlib
import json

RP_ID = "example.com"
RP_NAME = "Example"
ORIGINS = ["https://login.example.com"]
LIFE = 120
ISSUED_AT = 1000
HANDLE = bytes.fromhex(  # 64 random bytes in real code (os.urandom(64)); no name, no email
    "c33365947ebc596bd3176c740ce8b1d9b79597663fae9158be49fa5ec44825091034fb42c9a95f4ea0bf357dd99d32234c751e9e778534a4113dd517456d8650")
CHALLENGES = {  # issued for the registration page; the value is the session
    "RAQG0CbLDiYMoqnaohGi9nsIXpAHp-bXpHP16KTu7mo": "r1",
    "DUeK1pCi041n6yJsy1TTnrvNLMeiUwX_8e65VpYY7wI": "r2",
}
CLIENT = '{"type":"webauthn.create","challenge":"RAQG0CbLDiYMoqnaohGi9nsIXpAHp-bXpHP16KTu7mo","origin":"https://login.example.com","crossOrigin":false}'
CLIENT_2 = '{"type":"webauthn.create","challenge":"DUeK1pCi041n6yJsy1TTnrvNLMeiUwX_8e65VpYY7wI","origin":"https://login.example.com","crossOrigin":false}'
# rpIdHash (32) | flags 45 (UP, UV, AT) | counter (4) | AAGUID (16) | id length (2) | id (16) | public key in COSE form (77)
AUTH = "a379a6f6eeafb9a55e378c118034e2751e682fab9f2d30ab13d2125586ce1947450000000000000000000000000000000000000000001098ae178307cf96da4d8b9b83d8a0d77ba501020326200121582060fed4ba255a9d31c961eb74c6356d68c049b8923b61fa6ce669622e60f29fb62258207903fe1008b8bc99a41ae9e95628bc64f2f1b20c2d7e9f5177a3c294d4462299"
RECOVERY_HASHES = ["2a0f1f4a5cb998c54c4d890b4a7bd22697b48d9cf31c9272c43cd66fd93cc33f", "ce0f2615fa62d1d23a736e72ff7fabfffd2380ab10655d2c82927fed903ed291"]


def sha256(b):
    return hashlib.sha256(b).digest()


def b64url(b):
    return base64.urlsafe_b64encode(b).decode().rstrip("=")


def new_server():
    return {"known_ids": set(), "used": set()}


# @step options
def options(existing_ids):
    return {
        "challenge": next(iter(CHALLENGES)),  # @note 32 random bytes from the operating system, remembered with the session that asked. Here a fixed one, so the output repeats.
        "rp": {"id": RP_ID, "name": RP_NAME},
        "user": {"id": b64url(HANDLE), "name": "alice@example.com", "displayName": "Alice"},  # @note The id is the user handle: random, at most 64 bytes, never an email or a name. The name is only shown on screen.
        "pubKeyCredParams": [{"type": "public-key", "alg": -7}, {"type": "public-key", "alg": -257}],  # @note Algorithms we can verify, best first: -7 is ES256 (ECDSA on P-256), -257 is RS256.
        "excludeCredentials": [{"type": "public-key", "id": i} for i in existing_ids],  # @note Passkeys Alice already has here. The browser will not make a second one on the same device.
        "authenticatorSelection": {"residentKey": "required", "userVerification": "required"},  # @note A discoverable credential, so sign-in can start with no username, and a fingerprint, face or PIN every time.
        "attestation": "none",  # @note We do not ask which device model made the key.
    }
# @end


# @step cose
def parse_cose(b):
    # a5 = map of five; 1:2 = key type EC2; 3:alg; -1:1 = curve P-256; -2 = x (32 bytes); -3 = y (32 bytes)
    fixed = {0: 0xA5, 1: 1, 2: 2, 3: 3, 5: 0x20, 6: 1, 7: 0x21, 8: 0x58, 9: 0x20, 42: 0x22, 43: 0x58, 44: 0x20}
    if len(b) != 77 or any(b[i] != v for i, v in fixed.items()) or not 0x20 <= b[4] <= 0x37:  # @note This reads exactly one layout and refuses everything else. A real server uses a CBOR library.
        return None
    return -1 - (b[4] - 0x20), b"\x04" + b[10:42] + b[45:77]
# @end


def verify_registration(srv, session, now, client, auth, transports):
    lines = []

    def step(name, ok, detail):
        lines.append((name, ok, detail))
        return ok

    # @step response
    try:
        c = json.loads(client)
    except ValueError:
        c = None
    n = int.from_bytes(auth[53:55], "big") if len(auth) >= 55 else 0
    if not isinstance(c, dict) or len(auth) < 55 + n + 77 or not auth[32] & 0x40:  # @note Attested credential data is only there when the AT flag (bit 6) is set. Check every length before slicing.
        step("format", False, "client data is not JSON or no attested credential data")
        return lines, None
    flags, cred_id, cose = auth[32], auth[55:55 + n], auth[55 + n:]
    step("format", True, "%d bytes of authenticator data" % len(auth))
    if not step("type", c.get("type") == "webauthn.create", '"%s"' % c.get("type")):  # @note A registration response must say webauthn.create. A sign-in answer (webauthn.get) must not register a key.
        return lines, None
    issued_to = CHALLENGES.get(c.get("challenge"))
    used = c.get("challenge") in srv["used"]
    if issued_to == session:
        srv["used"].add(c["challenge"])
    if issued_to is None:
        ok, detail = False, "not one we issued"
    elif issued_to != session:
        ok, detail = False, "issued to another session"
    elif used:
        ok, detail = False, "already used"
    elif now - ISSUED_AT >= LIFE:
        ok, detail = False, "expired"
    else:
        ok, detail = True, "issued by us, first use"
    if not step("challenge", ok, detail):
        return lines, None
    origin = c.get("origin")
    if not step("origin", origin in ORIGINS, origin if origin in ORIGINS else "%s is not on our list" % origin):
        return lines, None
    right = auth[:32] == sha256(RP_ID.encode())
    if not step("rpIdHash", right, "SHA-256 of " + RP_ID if right else "hash of another site"):
        return lines, None
    # @end

    # @step store
    if not step("user", bool(flags & 1 and flags & 4), "UP=%d UV=%d" % (flags & 1, flags >> 2 & 1) if flags & 1 and flags & 4 else "user not present (UP=0)" if not flags & 1 else "user not verified (UV=0)"):  # @note We asked for user verification, so UV must be set. UP must always be set.
        return lines, None
    be, bs = flags >> 3 & 1, flags >> 4 & 1
    if not step("backup", not (bs and not be), "BE=%d BS=%d" % (be, bs) if not (bs and not be) else "BS=1 but BE=0: impossible"):  # @note BE (can be backed up) is fixed for the life of the passkey. BS (is backed up now) can change. BS without BE cannot be true.
        return lines, None
    key = parse_cose(cose)
    if not step("key", key is not None and key[0] == -7, "ES256, P-256 point of 65 bytes" if key and key[0] == -7 else "not an ES256 key layout" if not key else "alg %d is not one we asked for" % key[0]):  # @note The key must use an algorithm from the list we sent in the options.
        return lines, None
    new = cred_id.hex() not in srv["known_ids"] and len(cred_id) <= 1023
    if not step("credential id", new, "%d bytes, new" % len(cred_id) if new else "already registered" if len(cred_id) <= 1023 else "longer than 1023 bytes"):  # @note Two accounts must never share a credential id. Refusing a duplicate stops someone from registering a copy of a victim's passkey as their own.
        return lines, None
    srv["known_ids"].add(cred_id.hex())
    return lines, {  # @note The credential record: everything sign-in will need later. The counter starts at what the passkey reported, and the backup flags are stored for later comparison.
        "id": cred_id.hex(), "public key": key[1].hex(), "sign count": int.from_bytes(auth[33:37], "big"),
        "backup": ("synced" if bs else "can sync, not yet") if be else "device-bound", "user verified": "yes" if flags & 4 else "no", "transports": ",".join(transports),
    }
    # @end


# @step recovery
def remove_check(passkeys, has_recovery):
    if passkeys - 1 >= 1:
        return "ok"
    return "ok, but only a recovery code is left" if has_recovery else "refused: add another passkey first"  # @note Never let the last way in disappear. If one passkey is all there is, ask for a second one first.


def redeem_recovery(hashes, code):
    h = hashlib.sha256(code.strip().lower().encode()).hexdigest()  # @note Codes are 80 random bits, so a fast hash is enough: there is nothing to guess. Normalise what the user typed before hashing.
    if h not in hashes:
        return "refused"
    hashes.remove(h)  # @note Each code works once.
    return "accepted, code used up"
# @end


# @step demo
srv = new_server()
o = options([])
print("== registration options")
print("challenge              : %s (%d characters)" % (o["challenge"], len(o["challenge"])))
print("rp                     : %s (%s)" % (o["rp"]["id"], o["rp"]["name"]))
print("user.id                : %d characters, from %d random bytes" % (len(o["user"]["id"]), len(HANDLE)))
print("user.name              : " + o["user"]["name"])
print("pubKeyCredParams       : " + ", ".join(str(p["alg"]) for p in o["pubKeyCredParams"]))
print("excludeCredentials     : %d passkeys already registered" % len(o["excludeCredentials"]))
print("authenticatorSelection : residentKey=%s userVerification=%s" % (o["authenticatorSelection"]["residentKey"], o["authenticatorSelection"]["userVerification"]))
print("attestation            : " + o["attestation"])
print("== genuine registration")
auth = bytes.fromhex(AUTH)
lines, record = verify_registration(srv, "r1", 1012, CLIENT, auth, ["internal"])
for name, ok, detail in lines:
    print("  %-13s %s %s" % (name, "ok  " if ok else "FAIL", detail))
print("== stored record")
for k, v in record.items():
    print("  %-13s: %s" % (k, v))


def edit(i, value):
    b = bytearray(auth)
    b[i] = value
    return bytes(b)


cases = [
    ("same answer again", srv, "r1", CLIENT, auth),
    ("same passkey, new challenge", srv, "r2", CLIENT_2, auth),
    ("sign-in answer, not a registration", new_server(), "r1", CLIENT.replace("webauthn.create", "webauthn.get"), auth),
    ("lookalike origin", new_server(), "r1", CLIENT.replace(".com", ".com.evil.test"), auth),
    ("other site's hash", new_server(), "r1", CLIENT, edit(0, auth[0] ^ 1)),
    ("user not verified", new_server(), "r1", CLIENT, edit(32, 0x41)),
    ("backed up but not eligible", new_server(), "r1", CLIENT, edit(32, 0x55)),
    ("key for another algorithm", new_server(), "r1", CLIENT, edit(75, 0x27)),
    ("no credential data (AT=0)", new_server(), "r1", CLIENT, edit(32, 0x05)),
    ("cut short", new_server(), "r1", CLIENT, auth[:100]),
    ("empty client data", new_server(), "r1", "", auth),
]
for name, s, session, client, a in cases:
    lines, record = verify_registration(s, session, 1012, client, a, ["internal"])
    print("%-35s: %s" % (name, "stored" if record else "rejected: " + lines[-1][2]))
print("== removing passkeys")
print("%-35s: %s" % ("only passkey, no recovery codes", remove_check(1, False)))
print("%-35s: %s" % ("one of two passkeys", remove_check(2, False)))
print("%-35s: %s" % ("only passkey, recovery codes left", remove_check(1, True)))
print("== recovery codes")
hashes = list(RECOVERY_HASHES)
print("%-35s: %s" % ("right code", redeem_recovery(hashes, "4fa9-27cc-b8e1-0d35-96ab")))
print("%-35s: %s" % ("same code again", redeem_recovery(hashes, "4fa9-27cc-b8e1-0d35-96ab")))
print("%-35s: %s" % ("capitals and spaces", redeem_recovery(hashes, " E03D-5B71-AA42-C8F6-1790 ")))
print("%-35s: %s" % ("wrong code", redeem_recovery(hashes, "0000-0000-0000-0000-0000")))
print("%-35s: %d" % ("codes left", len(hashes)))
# @end
