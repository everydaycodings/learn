# A server-side WebAuthn assertion check with the `cryptography` package:  pip install cryptography
# The data is one real assertion: P-256 key from RFC 6979 A.2.5 (a test key, never use it), signed over the bytes shown below. A real server gets these fields from the browser.
import base64
import hashlib
import json
from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.asymmetric import ec

CLIENT_DATA = '{"type":"webauthn.get","challenge":"pqjedRPH69FRuIhfJcJFmAoEiSpwg_YaKAoUZUsbCDs","origin":"https://shop.example","crossOrigin":false}'
AUTH_DATA = bytes.fromhex("0f59463c606c5b0e5d3da81f36e3f7c175ac230c60e75c2144ce3b752247607c1d00000008")
SIGNATURE = bytes.fromhex("3045022100cd39dd1703f3f1dbabe1b0d52396504090f13b723b39623421bfb1985398b4e00220563eec9eb28f51d4fbe4495250b1fe4678d1dabd6f38d3ef313c12a05517b040")
PUBLIC_KEY = bytes.fromhex("0460fed4ba255a9d31c961eb74c6356d68c049b8923b61fa6ce669622e60f29fb67903fe1008b8bc99a41ae9e95628bc64f2f1b20c2d7e9f5177a3c294d4462299")
CHALLENGE = bytes.fromhex("a6a8de7513c7ebd151b8885f25c245980a04892a7083f61a280a14654b1b083b")  # what the server issued for this login
RP_ID = "shop.example"
ORIGINS = ["https://shop.example"]
STORED_COUNTER = 7


def b64url(data):
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


def verify(client_data, auth_data, signature, challenge, stored):
    # @step parse
    try:
        c = json.loads(client_data)
    except ValueError:
        c = None
    if not isinstance(c, dict) or len(auth_data) < 37:  # @note Look at lengths before indexing. Authenticator data is at least 37 bytes: 32 for the hash, 1 for flags, 4 for the counter.
        return "rejected: authenticator data too short or client data not JSON"
    flags = auth_data[32]
    counter = int.from_bytes(auth_data[33:37], "big")  # @note The counter is four bytes, big-endian: the most significant byte first.
    # @end

    # @step client
    if c.get("type") != "webauthn.get":
        return "rejected: wrong type"
    if c.get("challenge") != b64url(challenge):  # @note The challenge must be the one this server issued for this login, and not used before. Here it is a plain comparison; the lesson's exercise adds the use and expiry rules.
        return "rejected: wrong challenge"
    if c.get("origin") not in ORIGINS:  # @note An exact match against a list. Never startswith, endswith or "contains": https://shop.example.evil.test starts with the right text.
        return "rejected: origin not allowed"
    if c.get("crossOrigin") is True:
        return "rejected: cross-origin use not expected"
    # @end

    # @step site
    if auth_data[:32] != hashlib.sha256(RP_ID.encode()).digest():  # @note The first 32 bytes must be the SHA-256 of our own site ID. A passkey made for another site gives another hash.
        return "rejected: rpIdHash is for another site"
    # @end

    # @step flags
    if not flags & 0x01:  # @note Bit 0, UP: someone touched the device.
        return "rejected: user not present"
    if not flags & 0x04:  # @note Bit 2, UV: the device checked a fingerprint, face or PIN. We require it here.
        return "rejected: user not verified"
    if flags & 0x10 and not flags & 0x08:  # @note Bit 4 (BS, backed up) can only be set when bit 3 (BE, may be backed up) is set.
        return "rejected: backup flags impossible"
    # @end

    # @step signature
    signed = auth_data + hashlib.sha256(client_data.encode()).digest()  # @note The signed bytes are the authenticator data followed by the SHA-256 of the client data JSON, as exact bytes. Not the JSON itself, and not a re-encoded copy.
    key = ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(), PUBLIC_KEY)
    try:
        key.verify(signature, signed, ec.ECDSA(hashes.SHA256()))  # @note The signature is DER (a wrapper of two integers), and the library hashes `signed` with SHA-256 itself.
    except (InvalidSignature, ValueError):  # @note A malformed signature may raise ValueError. Both mean: refuse.
        return "rejected: bad signature"
    # @end

    # @step counter
    if (counter != 0 or stored != 0) and counter <= stored:  # @note If either is nonzero, the new counter must be higher. Synced passkeys often send 0 every time, so 0 and 0 passes.
        return "rejected: counter did not go up"
    return "accepted"
    # @end


# @step cases
print("signed bytes     :", len(AUTH_DATA) + 32, "(37 authenticator data + 32 hash of client data)")
print("flags            : 0x%02x UP=%d UV=%d BE=%d BS=%d" % (AUTH_DATA[32], AUTH_DATA[32] & 1, AUTH_DATA[32] >> 2 & 1, AUTH_DATA[32] >> 3 & 1, AUTH_DATA[32] >> 4 & 1))
print("counter          : %d (stored %d)" % (int.from_bytes(AUTH_DATA[33:37], "big"), STORED_COUNTER))
flipped = SIGNATURE[:-1] + bytes([SIGNATURE[-1] ^ 1])
other_site = bytes([AUTH_DATA[0] ^ 1]) + AUTH_DATA[1:]
no_uv = AUTH_DATA[:32] + bytes([AUTH_DATA[32] & ~0x04]) + AUTH_DATA[33:]
cases = [
    ("genuine", CLIENT_DATA, AUTH_DATA, SIGNATURE, CHALLENGE, STORED_COUNTER),
    ("lookalike origin", CLIENT_DATA.replace("shop", "sh0p"), AUTH_DATA, SIGNATURE, CHALLENGE, STORED_COUNTER),
    ("wrong challenge", CLIENT_DATA, AUTH_DATA, SIGNATURE, bytes(32), STORED_COUNTER),
    ("other site's hash", CLIENT_DATA, other_site, SIGNATURE, CHALLENGE, STORED_COUNTER),
    ("user not verified", CLIENT_DATA, no_uv, SIGNATURE, CHALLENGE, STORED_COUNTER),
    ("flipped signature", CLIENT_DATA, AUTH_DATA, flipped, CHALLENGE, STORED_COUNTER),
    ("empty signature", CLIENT_DATA, AUTH_DATA, b"", CHALLENGE, STORED_COUNTER),
    ("replayed counter", CLIENT_DATA, AUTH_DATA, SIGNATURE, CHALLENGE, 8),
    ("36-byte auth data", CLIENT_DATA, AUTH_DATA[:36], SIGNATURE, CHALLENGE, STORED_COUNTER),
    ("empty auth data", CLIENT_DATA, b"", SIGNATURE, CHALLENGE, STORED_COUNTER),
    ("empty client data", "", AUTH_DATA, SIGNATURE, CHALLENGE, STORED_COUNTER),
]
for name, *args in cases:
    print("%-17s: %s" % (name, verify(*args)))
# @end
