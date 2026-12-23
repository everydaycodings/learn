# A toy DRM loop: encrypt a film once, a license server that wraps the content key for one device, and a CDM that unwraps it.
# This is a toy of our own. Real license formats differ, and some are not public. The keys are made-up demo values.
from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes
from cryptography.hazmat.primitives.keywrap import InvalidUnwrap, aes_key_unwrap, aes_key_wrap

KEY_ID = bytes.fromhex("7c745cac571cf7d74128e25c83c9a84e")
CONTENT_KEY = bytes.fromhex("8a2f2a112c8b2bb32350df1dc6e93ae1")
IV = bytes.fromhex("f0e1d2c3b4a59687")
RENTAL_ENDS = 7  # the last day a license lets the film play
DEVICES = {  # the license server knows each device's secret key
    "alice-phone": bytes.fromhex("0d1e2f3a4b5c6d7e8f90a1b2c3d4e5f6"),
    "bob-tv": bytes.fromhex("9f8e7d6c5b4a39281706f5e4d3c2b1a0"),
}
ENTITLED = {"alice": [KEY_ID], "bob": []}  # who has paid for which key ID

# @step film
def ctr(key, iv, data):
    c = Cipher(algorithms.AES(key), modes.CTR(iv + bytes(8))).encryptor()  # @note The counter block is the 8-byte IV, then an 8-byte counter that starts at 0.
    return c.update(data) + c.finalize()  # @note Counter mode makes a stream of bytes and XORs it with the data. Running it again with the same key and IV undoes it.
# @end

# @step server
def issue_license(user, device, key_id):
    if key_id not in ENTITLED.get(user, []):
        return None, "not entitled"  # @note Entitlement comes first: no payment, no license, whatever the device.
    if device not in DEVICES:
        return None, "unknown device"  # @note A key can only be wrapped for a device the server knows a secret for.
    payload = CONTENT_KEY + RENTAL_ENDS.to_bytes(8, "big")  # @note The rule travels inside the wrapped data, so editing it breaks the check.
    return aes_key_wrap(DEVICES[device], payload), ""  # @note AES key wrap (RFC 3394): 24 bytes in, 32 bytes out. Only the device key opens it.
# @end

# @step cdm
def cdm_open(device_key, license_bytes, today):
    try:
        payload = aes_key_unwrap(device_key, license_bytes)  # @note Unwrap checks an 8-byte value on the way out. A wrong key or an edited license fails here.
    except InvalidUnwrap:
        return None, "unwrap check failed"
    if today > int.from_bytes(payload[16:], "big"):
        return None, "license expired"  # @note The CDM, not the player, enforces the rule.
    return payload[:16], ""  # @note The content key stays inside the CDM. In this toy that is only a promise; real CDMs get help from the system.
# @end

# @step play
def play(user, device, today, film, cdm_device=None):
    license_bytes, why = issue_license(user, device, KEY_ID)  # @note The player found the key ID in the file and asks the server for a license.
    if license_bytes is None:
        return "refused, " + why
    key, why = cdm_open(DEVICES[cdm_device or device], license_bytes, today)
    if key is None:
        return "refused, " + why
    return 'plays "' + ctr(key, IV, film).decode() + '"'  # @note The CDM decrypts and the screen shows the frames.
# @end

def show(label, text):
    print(label.ljust(24) + ": " + text)

wrapped_test = aes_key_wrap(bytes(range(16)), bytes.fromhex("00112233445566778899aabbccddeeff"))
show("key wrap test", wrapped_test.hex())  # RFC 3394 section 4.1
film = ctr(CONTENT_KEY, IV, b"Lighthouse, frame 1")
show("key ID", KEY_ID.hex())
show("encrypted film", film.hex())
lic, _ = issue_license("alice", "alice-phone", KEY_ID)
show("alice, phone (license)", str(len(lic)) + " bytes " + lic.hex())
show("alice, phone", play("alice", "alice-phone", 3, film))
show("mallory, phone", play("mallory", "alice-phone", 3, film))
show("alice, old laptop", play("alice", "old-laptop", 3, film))
show("copy on bob's tv", play("alice", "alice-phone", 3, film, "bob-tv"))
show("alice, phone, day 9", play("alice", "alice-phone", 9, film))

# @step limit
holder = aes_key_unwrap(DEVICES["alice-phone"], lic)[:16]  # @note Anyone who holds the device key can do exactly what the CDM does.
show("device key holder", holder.hex() + ' plays "' + ctr(holder, IV, film).decode() + '"')
# @end
