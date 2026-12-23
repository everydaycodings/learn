# Decrypt one 'cenc' sample: AES-128 counter mode, with the counter running on across the sample's protected ranges.
from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes

KEY = bytes.fromhex("8a2f2a112c8b2bb32350df1dc6e93ae1")  # the content key, from the license in a real player
IV = bytes.fromhex("9f3b7a1c52d0e468")  # 8 bytes, from this sample's entry in senc
SUBSAMPLES = [(5, 21), (5, 19)]  # (clear bytes, protected bytes), from the same entry
SAMPLE = bytes.fromhex("0000001665a7c00401097b20ae4a92f8906549b7007e71dab6190000001441ad89eedef6c6e8aea1a2a868b6f7da09fdca50")


# @step counter
def counter_block(iv):
    return iv + bytes(8)  # @note The IV fills the first 8 bytes. The last 8 are the block counter, which starts at 0 for every sample.
# @end


# @step decrypt
def decrypt(sample, subsamples, restart=False):
    def new_stream():
        return Cipher(algorithms.AES(KEY), modes.CTR(counter_block(IV))).encryptor()  # @note CTR mode: encrypting and decrypting are the same XOR with the keystream.

    stream = new_stream()
    out, o = bytearray(sample), 0
    for clear, protected in subsamples:
        o += clear  # @note Clear bytes are skipped: copied as they are, and they use up no keystream.
        if restart:
            stream = new_stream()  # @note The mistake: starting the counter over inside one sample.
        out[o:o + protected] = stream.update(sample[o:o + protected])
        o += protected
    return bytes(out)
# @end


# @step show
print("counter block", counter_block(IV).hex())
before = 0
for k, (clear, protected) in enumerate(SUBSAMPLES):
    print(f"subsample {k}: keystream starts at block {before // 16}, byte {before % 16}")  # @note Bytes before it count straight through, so it starts mid-block when they are not a multiple of 16.
    before += protected
good, wrong = decrypt(SAMPLE, SUBSAMPLES), decrypt(SAMPLE, SUBSAMPLES, restart=True)
o = 0
for k, (clear, protected) in enumerate(SUBSAMPLES):
    print(f"nal {k}:", good[o + clear:o + clear + protected].decode())
    o += clear + protected
print("restarted counter, nal 1:", wrong[o - protected:].hex())
# @end
