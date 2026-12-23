# Write the data of a Widevine pssh as hex: a protobuf with two fields. Field 2 (key_id) is the tag byte 12, a length byte 10 (16 in hex) and the 16 key ID bytes.
# Field 4 (content_id) is the tag byte 22, a length byte, then the letters of contentId as bytes. Keep contentId shorter than 128 letters, so its length fits in one byte.
def widevine_data(kid, content_id):
    letters = content_id.encode().hex()
    return "1210" + kid + "22" + f"{len(content_id):02x}" + letters  # tag, length, value for each field
