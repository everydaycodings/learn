# Hash a file in chunks with the standard library, then compare the result safely. Python 3, nothing to install.
import hashlib
import hmac
import os
import tempfile

# @step write
path = os.path.join(tempfile.mkdtemp(), "download.bin")  # @note A stand-in for a file you downloaded.
with open(path, "wb") as f:
    f.write(b"abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq")  # @note 56 bytes, the NIST two-block example.
# @end

# @step stream
h = hashlib.sha256()  # @note A hashing object that keeps the running value inside it.
chunks = 0
with open(path, "rb") as f:
    while chunk := f.read(4):  # @note Four bytes at a time so the loop shows. Real code reads 64 KiB or more.
        h.update(chunk)  # @note Feed one piece. The file is never held in memory all at once.
        chunks += 1
digest = h.hexdigest()  # @note The final padding is added here, once, and the 32 bytes come out as 64 hex digits.
print("sha256 :", digest)
print("chunks :", chunks)
# @end

# @step compare
published = "248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1"  # @note What the download page says the hash should be.
altered = "0" + published[1:]  # @note The same text with its first digit changed, as if the file were damaged.
print("match   :", str(hmac.compare_digest(digest, published)).lower())  # @note compare_digest takes the same time wherever the texts differ.
print("altered :", str(hmac.compare_digest(digest, altered)).lower())  # @note A single changed digit is enough to fail.
# @end
