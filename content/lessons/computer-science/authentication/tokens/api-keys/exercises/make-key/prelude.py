import zlib

def checksum(text):
    return f"{zlib.crc32(text.encode()):08x}"
