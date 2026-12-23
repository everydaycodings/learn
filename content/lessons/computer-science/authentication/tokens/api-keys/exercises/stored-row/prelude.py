import zlib

def checksum(text):
    return f"{zlib.crc32(text.encode()):08x}"
import hashlib

def sha256_hex(text):
    return hashlib.sha256(text.encode()).hexdigest()
