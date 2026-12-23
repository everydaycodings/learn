# Build Lighthouse's init data for three DRM systems, then read the PlayReady one back the way a player would.
import base64
import uuid

KID = "7c745cac571cf7d74128e25c83c9a84e"
COMMON, WIDEVINE, PLAYREADY = "1077efecc0b24d02ace33c1e52e2fb4b", "edef8ba979d64acea3c827dcd51d21ed", "9a04f07998404286ab92e65be0885f95"
NAMESPACE = "http://schemas.microsoft.com/DRM/2007/03/PlayReadyHeader"
CBCS = 0x63626373  # the four letters "cbcs" as one number, how Widevine's data writes the scheme


# @step guid-swap
def guid_swap(kid):
    if len(kid) != 32 or any(c not in "0123456789abcdef" for c in kid):
        raise ValueError("key ID must be 32 lowercase hex digits")
    b = bytes.fromhex(kid)
    # @note A GUID is written as 4 bytes, 2 bytes, 2 bytes, then 8 bytes. PlayReady writes the first three groups backwards (little-endian) and the last group as it is.
    return (bytes([b[3], b[2], b[1], b[0], b[5], b[4], b[7], b[6]]) + b[8:]).hex()
# @end


# @step common
def pssh(version, system_id, kids, data):
    body = bytes([version, 0, 0, 0]) + bytes.fromhex(system_id)
    if version == 1:  # @note Only version 1 lists key IDs outside the system's own data. Version 0 leaves them inside the data.
        body += len(kids).to_bytes(4, "big") + b"".join(bytes.fromhex(k) for k in kids)
    body += len(data).to_bytes(4, "big") + data
    return (8 + len(body)).to_bytes(4, "big") + b"pssh" + body


def common_pssh(kid):  # @note The W3C common system: version 1, the key ID, and no data at all.
    return pssh(1, COMMON, [kid], b"")
# @end


# @step widevine
def varint(n):
    out = bytearray()
    while n > 127:
        out.append(n % 128 | 128)
        n //= 128
    out.append(n)
    return bytes(out)


def widevine_data(kid, content_id, scheme):
    cid = content_id.encode()
    # @note Protobuf writes each field as a tag, then the value. 0x12 is field 2 (key_id, length-delimited), 0x22 is field 4 (content_id), 0x48 is field 9 (protection_scheme, a number).
    return b"\x12\x10" + bytes.fromhex(kid) + b"\x22" + bytes([len(cid)]) + cid + b"\x48" + varint(scheme)


def widevine_pssh(kid):
    return pssh(0, WIDEVINE, [], widevine_data(kid, "lighthouse", CBCS))
# @end


# @step playready-header
def playready_header(kid):
    value = base64.b64encode(bytes.fromhex(guid_swap(kid))).decode()  # @note The KID in the header is the swapped GUID, in base64. Writing it unswapped is the classic bug.
    return (f'<WRMHEADER xmlns="{NAMESPACE}" version="4.3.0.0"><DATA><PROTECTINFO><KIDS>'
            f'<KID ALGID="AESCBC" VALUE="{value}"></KID></KIDS></PROTECTINFO>'
            "<LA_URL>https://license.example.com/playready</LA_URL></DATA></WRMHEADER>")
# @end


# @step playready-object
def playready_object(xml):
    text = xml.encode("utf-16-le")  # @note The header is UTF-16, two bytes per letter.
    record = (1).to_bytes(2, "little") + len(text).to_bytes(2, "little") + text  # @note One record: type 1 (a PlayReady Header), its length, its text. All little-endian, unlike the pssh box around it.
    return (6 + len(record)).to_bytes(4, "little") + (1).to_bytes(2, "little") + record
# @end


# @step read-back
def read_object(b):
    if len(b) < 10:
        raise ValueError("PlayReady Object is shorter than 10 bytes")
    total = int.from_bytes(b[0:4], "little")
    if total != len(b):
        raise ValueError(f"length field says {total} but there are {len(b)} bytes")
    if int.from_bytes(b[4:6], "little") == 0:
        raise ValueError("record count is 0")
    kind, n = int.from_bytes(b[6:8], "little"), int.from_bytes(b[8:10], "little")  # @note This toy reads the first record only.
    if 10 + n > len(b):
        raise ValueError(f"record says {n} bytes but {len(b) - 10} are left")
    if kind != 1:
        raise ValueError("first record is not a PlayReady Header")
    if n % 2:
        raise ValueError("header text has an odd number of bytes")
    return b[10:10 + n].decode("utf-16-le")


def header_kid(xml):
    i = xml.find('VALUE="')
    j = xml.find('"', i + 7) if i >= 0 else -1
    if j < 0:
        raise ValueError("no KID in the header")
    raw = base64.b64decode(xml[i + 7:j])
    if len(raw) != 16:
        raise ValueError(f"KID is {len(raw)} bytes, not 16")
    return guid_swap(raw.hex())  # @note Swapping again undoes the swap: this is the key ID the license server looks up.


def pssh_payload(box):
    if len(box) < 32 or box[4:8] != b"pssh" or int.from_bytes(box[0:4], "big") != len(box):
        raise ValueError("not exactly one pssh box")
    if box[8] > 1:
        raise ValueError(f"pssh version {box[8]} is not 0 or 1")
    o = 28 + (4 + 16 * int.from_bytes(box[28:32], "big") if box[8] == 1 else 0)
    if o + 4 > len(box):
        raise ValueError("pssh is cut short")
    size = int.from_bytes(box[o:o + 4], "big")
    if o + 4 + size != len(box):
        raise ValueError(f"pssh data size is {size} but {len(box) - o - 4} bytes are left")
    return box[12:28].hex(), box[o + 4:]
# @end


# @step show
assert guid_swap(KID) == uuid.UUID(bytes=bytes.fromhex(KID)).bytes_le.hex()  # Python's own GUID type agrees
print("key ID", KID)
print("PlayReady order", guid_swap(KID))
print("PlayReady base64", base64.b64encode(bytes.fromhex(guid_swap(KID))).decode())
common, wv_data, wv = common_pssh(KID), widevine_data(KID, "lighthouse", CBCS), widevine_pssh(KID)
print(f"common pssh {len(common)} bytes", common.hex())
print(f"widevine data {len(wv_data)} bytes", wv_data.hex())
print(f"widevine pssh {len(wv)} bytes", wv[:28].hex() + "...")
xml = playready_header(KID)
print(f"playready header {len(xml)} characters")
print(xml)
obj = playready_object(xml)
pr = pssh(0, PLAYREADY, [], obj)
print(f"playready object {len(obj)} bytes, begins", obj[:10].hex())
print(f"playready pssh {len(pr)} bytes")
system, payload = pssh_payload(pr)
print("read back:", system, header_kid(read_object(payload)))
bad_count = obj[:4] + b"\x00\x00" + obj[6:]
bad_long = obj[:8] + b"\xff\xff" + obj[10:]
bad_odd = obj[:8] + (len(obj) - 11).to_bytes(2, "little") + obj[10:]
bad_kind = obj[:6] + b"\x02\x00" + obj[8:]
for name, run in [
    ("short key ID", lambda: guid_swap("7c745cac")),
    ("object one byte short", lambda: read_object(obj[:-1])),
    ("record count 0", lambda: read_object(bad_count)),
    ("record longer than the object", lambda: read_object(bad_long)),
    ("odd record length", lambda: read_object(bad_odd)),
    ("record of type 2", lambda: read_object(bad_kind)),
    ("header without a KID", lambda: header_kid("<WRMHEADER></WRMHEADER>")),
    ("KID of 3 bytes", lambda: header_kid('<KID VALUE="AAAA"></KID>')),
    ("pssh version 2", lambda: pssh_payload(wv[:8] + b"\x02" + wv[9:])),
    ("pssh cut short", lambda: pssh_payload(pr[:-1])),
]:
    try:
        run()
    except ValueError as e:
        print(f"{name}: refused: {e}")
# @end
