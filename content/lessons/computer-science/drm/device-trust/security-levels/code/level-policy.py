# A toy license server that reads a device's security level from a vendor-signed certificate and grants keys per level and per
# screen cable (HDCP). A toy of our own: real certificate formats and policies are not public. Keys come from fixed seeds, so every run prints the same text.
import hashlib

from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey, Ed25519PublicKey

KEY_ID = "7c745cac571cf7d74128e25c83c9a84e"
OTHER_KEY_ID = "11112222333344445555666677778888"
HDCP_NAME = ["none", "1.4", "2.2", "2.3"]
REVOKED_MODELS = ["oldtv-x1"]  # a whole model: every device built like it
REVOKED_DEVICES = ["bobtv-02"]  # one single device
RAW = {"encoding": serialization.Encoding.Raw, "format": serialization.PublicFormat.Raw}


def pair(seed_text):
    k = Ed25519PrivateKey.from_private_bytes(hashlib.sha256(seed_text.encode()).digest())
    return k, k.public_key().public_bytes(**RAW)


VENDOR, ROGUE = pair("toy vendor ca"), pair("toy rogue ca")


def verify(pub, tag, body, sig):
    try:
        Ed25519PublicKey.from_public_bytes(pub).verify(sig, tag + body)
        return True
    except InvalidSignature:
        return False


# @step certificate
def make_device(model, dev_id, level, issuer=VENDOR):
    key, pub = pair(dev_id + " sign")
    body = model.encode() + dev_id.encode() + level.encode() + pub  # @note The certificate body: 8-byte model, 8-byte device ID, one level character ("1" or "3") and the device's public key. 49 bytes.
    return key, body + issuer[0].sign(b"cert:" + body)  # @note The vendor signs the body. The level is inside what is signed, so it cannot be changed afterwards.
# @end


# @step request
def make_request(dev, key_id, hdcp, signer=None):
    key, cert = dev
    body = bytes.fromhex(key_id) + hdcp.encode() + cert  # @note The key ID, the HDCP version the CDM reports for the screen cable ("0" none, "1" 1.4, "2" 2.2, "3" 2.3) and the certificate. 130 bytes.
    return body + (signer or key).sign(b"requ:" + body)  # @note The device signs all of it. Only the holder of the device key can make this signature.
# @end


# @step decide
def decide(req, claimed):  # claimed is whatever the page wrote beside the request, such as "level=L1". It is never read.
    if len(req) != 194:
        return "refused: bad request length"
    body, cert = req[:130], req[17:130]
    if not verify(VENDOR[1], b"cert:", cert[:49], cert[49:]):  # @note The chain check: did the vendor sign this certificate, level byte included?
        return "refused: certificate not signed by the vendor"
    if not verify(cert[17:49], b"requ:", body, req[130:]):  # @note The request was signed with the key in the certificate.
        return "refused: bad request signature"
    model, dev_id, level = cert[:8].decode(), cert[8:16].decode(), chr(cert[16])
    if model in REVOKED_MODELS:  # @note Revoke a model and every device of it is refused.
        return "refused: model revoked"
    if dev_id in REVOKED_DEVICES:  # @note Or revoke one device and its siblings still work.
        return "refused: device revoked"
    if level not in "13":  # @note A level this server does not know is refused, even when the vendor signed it.
        return "refused: unknown level"
    if req[:16].hex() != KEY_ID:
        return "refused: unknown key ID"
    hdcp = req[16] - 48
    if not 0 <= hdcp <= 3:
        return "refused: unknown HDCP value"
    tracks = ["sd"]  # @note Every level gets standard definition.
    if level == "1" and hdcp >= 1:
        tracks.append("hd")  # @note High definition: hardware-backed (L1) and at least HDCP 1.4 on the cable.
    if level == "1" and hdcp >= 2:
        tracks.append("uhd")  # @note 4K: hardware-backed (L1) and at least HDCP 2.2. A software device could report any HDCP value, so its report is not trusted for this.
    return f"ok: level=L{level} hdcp={HDCP_NAME[hdcp]} tracks={','.join(tracks)}"
# @end


PHONE = make_device("phone-a1", "alice-01", "1")
TV = make_device("tv4k-b02", "bobtv-01", "1")
TV_REVOKED = make_device("tv4k-b02", "bobtv-02", "1")
OLD_TV = make_device("oldtv-x1", "oldtv-01", "1")
LAPTOP = make_device("lapsoft1", "lap-0001", "3")
ROGUE_PHONE = make_device("phone-a1", "rogue-01", "1", ROGUE)
ODD_LEVEL = make_device("phone-a1", "odd-0001", "9")


def edited(req, at, to):
    b = bytearray(req)
    b[at] = ord(to)
    return bytes(b)


CASES = [
    ("alice phone, L1, HDCP 2.2", lambda: decide(make_request(PHONE, KEY_ID, "2"), "")),
    ("alice phone, L1, HDCP 1.4", lambda: decide(make_request(PHONE, KEY_ID, "1"), "")),
    ("alice phone, L1, no HDCP", lambda: decide(make_request(PHONE, KEY_ID, "0"), "")),
    ("bob tv, L1, HDCP 2.3", lambda: decide(make_request(TV, KEY_ID, "3"), "")),
    ("laptop, L3, HDCP 2.3", lambda: decide(make_request(LAPTOP, KEY_ID, "3"), "")),
    ("laptop, page claims level=L1", lambda: decide(make_request(LAPTOP, KEY_ID, "3"), "level=L1")),
    ("laptop certificate, level edited 3 to 1", lambda: decide(edited(make_request(LAPTOP, KEY_ID, "3"), 33, "1"), "")),
    ("phone request, HDCP edited 1.4 to 2.2", lambda: decide(edited(make_request(PHONE, KEY_ID, "1"), 16, "2"), "")),
    ("phone certificate from a rogue vendor", lambda: decide(make_request(ROGUE_PHONE, KEY_ID, "2"), "")),
    ("revoked model oldtv-x1", lambda: decide(make_request(OLD_TV, KEY_ID, "2"), "")),
    ("revoked device bobtv-02, same model as tv", lambda: decide(make_request(TV_REVOKED, KEY_ID, "2"), "")),
    ("vendor-signed certificate with level 9", lambda: decide(make_request(ODD_LEVEL, KEY_ID, "2"), "")),
    ("signed request with HDCP value 9", lambda: decide(make_request(PHONE, KEY_ID, "9"), "")),
    ("unknown key ID", lambda: decide(make_request(PHONE, OTHER_KEY_ID, "2"), "")),
    ("request cut by one byte", lambda: decide(make_request(PHONE, KEY_ID, "2")[1:], "")),
    ("empty request", lambda: decide(b"", "")),
]
for label, run in CASES:
    print(f"{label:<42}: {run()}")
