# A server checking a passkey sign-in, with the cryptography package (version 43.0.3 here).
# The data is real: Alice's laptop key is the RFC 6979 A.2.5 test key (never use it), and the bytes below were signed with it. A real server gets them from the browser.
import base64
import hashlib
import json

from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.asymmetric import ec

RP_ID = "example.com"
ORIGINS = ["https://login.example.com"]
LIFE = 120  # a challenge is good for two minutes
ISSUED_AT = 1000
HANDLES = {
    "alice": "c33365947ebc596bd3176c740ce8b1d9b79597663fae9158be49fa5ec44825091034fb42c9a95f4ea0bf357dd99d32234c751e9e778534a4113dd517456d8650",
    "bob": "b79572d09e39423e2911f8b0df89da2a309de66b53ff0bd1d4ad94aca6ecbb4041a67067463fbd63001591673c58c9096f273e382fa21905c18bf29cf466b054",
}
CREDS = [  # what we stored at registration: id, public key, last counter, backup eligible
    {"name": "Alice's laptop", "account": "alice", "id": "98ae178307cf96da4d8b9b83d8a0d77b", "counter": 7, "be": 0,
     "pub": "0460fed4ba255a9d31c961eb74c6356d68c049b8923b61fa6ce669622e60f29fb67903fe1008b8bc99a41ae9e95628bc64f2f1b20c2d7e9f5177a3c294d4462299"},
    {"name": "Alice's phone", "account": "alice", "id": "2119a84fb7add84888dd4736502b8b1e", "counter": 0, "be": 1,
     "pub": "0478e5d7ab7643e980345c1378cc0c2ae8696340f3839aea8655d134c8f646c3852955cd5d192342eb38c07682c84583abbe283cc60767bf590860d0c5add55789"},
    {"name": "Bob's laptop", "account": "bob", "id": "b00d29a939ffa28c4d8b557dadf732d4", "counter": 3, "be": 0,
     "pub": "04bb6c563a3e27dc1f028d6915905d77e4c269c3f2498fd9151ff8bee81c54bf0f654579be306baac8370e60eadd92b048a2ad4e8fb365bd739d8fd462a2ae3af5"},
]
CHALLENGES = {  # issued by this server, one per sign-in page, for sessions s1 to s3
    "gjNGPENM6Ay5mt5iVnphvalvy62fNsaIqlbodGsjSRk": "s1",
    "LEkyHQg3qyEiyZvU25nVlrxoqhVdWiJeMqoEUqk5G28": "s2",
    "cFoYxKiPEKzoo6KrvfjVdA93WW8OVNsGPZX9THCknNQ": "s3",
}
CLIENT = '{"type":"webauthn.get","challenge":"gjNGPENM6Ay5mt5iVnphvalvy62fNsaIqlbodGsjSRk","origin":"https://login.example.com","crossOrigin":false}'
AUTH = "a379a6f6eeafb9a55e378c118034e2751e682fab9f2d30ab13d2125586ce19470500000008"
SIG = "3044022009582e56bc24e586c60b11038b6b896c00cb4511ece3d8f9864f4816d1f2f25c02204ec83cc72bd1fed2641607db14cec447f811e4d033fdcd2722183ebc36b59a41"
CLIENT_B = '{"type":"webauthn.get","challenge":"LEkyHQg3qyEiyZvU25nVlrxoqhVdWiJeMqoEUqk5G28","origin":"https://login.example.com","crossOrigin":false}'
AUTH_B = "a379a6f6eeafb9a55e378c118034e2751e682fab9f2d30ab13d2125586ce19470500000003"
SIG_B = "304402204bc230a358a1ef962523b92e027c3bca29bcc466fd8ec441d9626e01c410846d0220225c91836a7b13e6c08b637d40051cb6a2dfcf77675ecc669deb90ce05caba72"
CLIENT_C = '{"type":"webauthn.get","challenge":"cFoYxKiPEKzoo6KrvfjVdA93WW8OVNsGPZX9THCknNQ","origin":"https://login.example.com","crossOrigin":false}'
AUTH_C = "a379a6f6eeafb9a55e378c118034e2751e682fab9f2d30ab13d2125586ce19471d00000000"
SIG_C = "3044022076577f2d6687e709b253a670b9e55e1e8bfa40594d266cad2e36586e7adc64c0022054178e2dfd4542bbadc910a3e441e59916d59c1145dda3566f142efbc4780286"


def new_server(laptop_counter=7):
    creds = [dict(c) for c in CREDS]
    creds[0]["counter"] = laptop_counter
    return {"creds": creds, "used": set()}


def sha256(b):
    return hashlib.sha256(b).digest()


def verify(srv, session, now, cred_id, handle, client, auth, sig):
    lines = []  # (name, ok, detail)

    def step(name, ok, detail):
        lines.append((name, ok, detail))
        return ok

    # @step lookup
    cred = next((c for c in srv["creds"] if c["id"] == cred_id.hex()), None)
    if not step("credential", cred is not None, "found: " + cred["name"] if cred else "unknown credential id"):
        return lines
    if handle is None:  # @note The user was not named before the sign-in, so the answer must say who the passkey belongs to. A passkey with no user handle cannot be used this way.
        step("user handle", False, "no user handle in the response")
        return lines
    if not step("user handle", handle.hex() == HANDLES[cred["account"]], "maps to " + cred["account"] if handle.hex() == HANDLES[cred["account"]] else "handle does not match the credential's account"):  # @note The handle must belong to the same account as the credential id. Otherwise one account's passkey could be used to claim another account.
        return lines
    # @end

    # @step parse
    try:
        c = json.loads(client)
    except ValueError:
        c = None
    if not isinstance(c, dict) or len(auth) < 37:  # @note Look at lengths before indexing. Authenticator data is at least 37 bytes: 32 for the hash, 1 for flags, 4 for the counter.
        step("format", False, "client data is not JSON or authenticator data is under 37 bytes")
        return lines
    flags = auth[32]
    counter = int.from_bytes(auth[33:37], "big")  # @note The counter is four bytes, big-endian: the most significant byte first.
    # @end

    # @step challenge
    if not step("type", c.get("type") == "webauthn.get", '"%s"' % c.get("type")):
        return lines
    issued_to = CHALLENGES.get(c.get("challenge"))  # @note Only a challenge this server issued, for this browser's session, counts. The table is ours, not the client's.
    used = c.get("challenge") in srv["used"]
    if issued_to == session:
        srv["used"].add(c["challenge"])  # @note Burn the challenge on first sight, even if a later check fails. A challenge works once.
    age = now - ISSUED_AT
    if issued_to is None:
        ok, detail = False, "not one we issued"
    elif issued_to != session:
        ok, detail = False, "issued to another session"
    elif used:
        ok, detail = False, "already used"
    elif age >= LIFE:
        ok, detail = False, "expired (%d s old, limit %d)" % (age, LIFE)
    else:
        ok, detail = True, "issued %d s ago, first use" % age
    if not step("challenge", ok, detail):
        return lines
    # @end

    # @step origin
    origin = c.get("origin")
    if not step("origin", origin in ORIGINS and c.get("crossOrigin") is not True, origin if origin in ORIGINS else "%s is not on our list" % origin):  # @note An exact match against our own list. Never startswith, endswith or "in": https://login.example.com.evil.test starts with the right text. https://app.example.com has the right RP ID but is not on the list either.
        return lines
    # @end

    # @step site
    if not step("rpIdHash", auth[:32] == sha256(RP_ID.encode()), "SHA-256 of " + RP_ID if auth[:32] == sha256(RP_ID.encode()) else "hash of another site"):  # @note The first 32 bytes must be the SHA-256 of our own RP ID.
        return lines
    # @end

    # @step flags
    shown = "UP=%d UV=%d BE=%d" % (flags & 1, flags >> 2 & 1, flags >> 3 & 1)
    if not flags & 0x01:
        step("flags", False, "user not present (UP=0)")  # @note Bit 0, UP: someone touched the device.
        return lines
    if not flags & 0x04:
        step("flags", False, "user not verified (UV=0)")  # @note Bit 2, UV: the device checked a fingerprint, face or PIN. We required it in the options, so we require it here.
        return lines
    if flags & 0x10 and not flags & 0x08:
        step("flags", False, "BS=1 but BE=0: impossible")  # @note Bit 4 (BS, backed up) can only be set when bit 3 (BE, backup eligible) is set.
        return lines
    if (flags >> 3 & 1) != cred["be"]:
        step("flags", False, "BE differs from the stored value")  # @note Backup eligibility is fixed when the passkey is made. If it changes, this is not the passkey we stored.
        return lines
    step("flags", True, shown)
    # @end

    # @step signature
    signed = auth + sha256(client.encode())  # @note The signed bytes are the authenticator data followed by the SHA-256 of the client data JSON, as exact bytes. Not the JSON itself, and not a re-encoded copy.
    try:
        key = ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(), bytes.fromhex(cred["pub"]))  # @note This also checks that the point is on the curve.
        key.verify(sig, signed, ec.ECDSA(hashes.SHA256()))  # @note The signature is DER (a wrapper of two integers). verify hashes `signed` with SHA-256 itself and raises when it does not fit. A malformed signature raises too: refuse both.
        good = True
    except (InvalidSignature, ValueError):
        good = False
    if not step("signature", good, "valid over %d bytes" % len(signed) if good else "bad signature"):
        return lines
    # @end

    # @step counter
    if cred["counter"] == 0 and counter == 0:  # @note Many synced passkeys always send 0. Both zero means this passkey keeps no count, which is normal.
        detail = "0 and 0: this passkey keeps no count"
    elif counter > cred["counter"]:
        detail = "%d -> %d" % (cred["counter"], counter)
    else:  # @note Not higher: a signal, not proof. The passkey may be copied, broken, or two sign-ins raced. We accept the sign-in, flag it, and keep the highest value seen.
        detail = "went back: stored %d, got %d; accepted and flagged" % (cred["counter"], counter)
    step("counter", True, detail)
    cred["counter"] = max(cred["counter"], counter)
    return lines
    # @end


def verdict(lines):
    name, ok, detail = lines[-1]
    if not ok:
        return "rejected: " + detail
    return "accepted, flagged" if "flagged" in detail else "accepted"


def show(line):
    name, ok, detail = line
    return "  %-12s %s %s" % (name, "ok  " if ok else "FAIL", detail)


# @step cases
a_id, handle_a, handle_b = bytes.fromhex(CREDS[0]["id"]), bytes.fromhex(HANDLES["alice"]), bytes.fromhex(HANDLES["bob"])
args = (a_id, handle_a, CLIENT, bytes.fromhex(AUTH), bytes.fromhex(SIG))
print("== genuine sign-in")
srv = new_server()
lines = verify(srv, "s1", 1012, *args)
print("\n".join(show(x) for x in lines))
print("  => " + verdict(lines))
flipped = bytearray(bytes.fromhex(SIG))
flipped[-1] ^= 1
other_site = bytearray(bytes.fromhex(AUTH))
other_site[0] ^= 1
bad_id = bytearray(a_id)
bad_id[0] ^= 1
cases = [
    ("same answer again", srv, "s1", 1012, a_id, handle_a, CLIENT, bytes.fromhex(AUTH), bytes.fromhex(SIG)),
    ("lookalike origin", new_server(), "s1", 1012, a_id, handle_a, CLIENT.replace("https://login.example.com", "https://login.example.com.evil.test"), bytes.fromhex(AUTH), bytes.fromhex(SIG)),
    ("origin app.example.com", new_server(), "s1", 1012, a_id, handle_a, CLIENT.replace("https://login.", "https://app."), bytes.fromhex(AUTH), bytes.fromhex(SIG)),
    ("other site's hash", new_server(), "s1", 1012, a_id, handle_a, CLIENT, bytes(other_site), bytes.fromhex(SIG)),
    ("another account's handle", new_server(), "s1", 1012, a_id, handle_b, CLIENT, bytes.fromhex(AUTH), bytes.fromhex(SIG)),
    ("no user handle", new_server(), "s1", 1012, a_id, None, CLIENT, bytes.fromhex(AUTH), bytes.fromhex(SIG)),
    ("unknown credential id", new_server(), "s1", 1012, bytes(bad_id), handle_a, CLIENT, bytes.fromhex(AUTH), bytes.fromhex(SIG)),
    ("challenge too old", new_server(), "s1", 1130, *args),
    ("challenge of another session", new_server(), "s2", 1012, *args),
    ("flipped signature", new_server(), "s1", 1012, a_id, handle_a, CLIENT, bytes.fromhex(AUTH), bytes(flipped)),
    ("empty signature", new_server(), "s1", 1012, a_id, handle_a, CLIENT, bytes.fromhex(AUTH), b""),
    ("36-byte auth data", new_server(), "s1", 1012, a_id, handle_a, CLIENT, bytes.fromhex(AUTH)[:36], bytes.fromhex(SIG)),
    ("empty client data", new_server(), "s1", 1012, a_id, handle_a, "", bytes.fromhex(AUTH), bytes.fromhex(SIG)),
    ("counter went back", new_server(8), "s2", 1012, a_id, handle_a, CLIENT_B, bytes.fromhex(AUTH_B), bytes.fromhex(SIG_B)),
    ("synced passkey, counter 0", new_server(), "s3", 1012, bytes.fromhex(CREDS[1]["id"]), handle_a, CLIENT_C, bytes.fromhex(AUTH_C), bytes.fromhex(SIG_C)),
]
for name, s, *rest in cases:
    lines = verify(s, *rest)
    tail = "  [" + lines[-1][2] + "]" if lines[-1][1] and lines[-1][0] == "counter" else ""
    print("%-28s: %s%s" % (name, verdict(lines), tail))
# @end
