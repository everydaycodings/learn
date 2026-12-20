// HMAC-SHA-256 from scratch, on top of the sha2 crate's SHA-256 (the standard library has none).
use sha2::{Digest, Sha256};

const BLOCK: usize = 64; // SHA-256 reads its input 64 bytes at a time

fn hex(b: &[u8]) -> String {
    b.iter().map(|x| format!("{:02x}", x)).collect()
}

// @step key
fn key_block(key: &[u8]) -> Vec<u8> {
    let mut k = if key.len() > BLOCK { Sha256::digest(key).to_vec() } else { key.to_vec() }; // @note A key longer than one block is hashed down to 32 bytes first.
    k.resize(BLOCK, 0); // @note Zero bytes fill it up to exactly 64 bytes.
    k
}
// @end

// @step pads
const IPAD: u8 = 0x36; // @note Two fixed bytes from the standard. They make the inner and outer keys differ.
const OPAD: u8 = 0x5c;
fn xor_with(block: &[u8], pad: u8) -> Vec<u8> {
    block.iter().map(|b| b ^ pad).collect() // @note XOR every byte of the 64-byte key block with one pad byte.
}
// @end

fn hmac_sha256(key: &[u8], msg: &[u8]) -> Vec<u8> {
    let block = key_block(key);
    // @step inner
    let inner = Sha256::digest([xor_with(&block, IPAD), msg.to_vec()].concat()); // @note First pass: hash (key XOR ipad) followed by the message.
    // @end
    // @step outer
    Sha256::digest([xor_with(&block, OPAD), inner.to_vec()].concat()).to_vec() // @note Second pass: hash (key XOR opad) followed by the first result. This is the tag.
    // @end
}

// @step verify
fn verify(key: &[u8], msg: &[u8], tag: &[u8]) -> bool {
    let expected = hmac_sha256(key, msg); // @note The receiver makes the tag again from the message it received.
    let mut diff = expected.len() ^ tag.len();
    for (a, b) in expected.iter().zip(tag) {
        diff |= (a ^ b) as usize; // @note Collect every difference instead of stopping at the first, so the time does not reveal where they differ.
    }
    diff == 0
}
// @end

fn verdict(ok: bool) -> &'static str {
    if ok { "accepted" } else { "rejected" }
}

fn main() {
    // @step demo
    let key = b"key-4f9a2c";
    let msg = b"pay=100&to=alice";
    let tag = hmac_sha256(key, msg);
    println!("tag      : {}", hex(&tag));
    let rfc = hex(&hmac_sha256(b"Jefe", b"what do ya want for nothing?")); // @note RFC 4231 test case 2.
    println!("rfc 4231 : {}", if rfc == "5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843" { "ok" } else { "WRONG" });
    println!("genuine  : {}", verdict(verify(key, msg, &tag)));
    println!("changed  : {}", verdict(verify(key, b"pay=900&to=alice", &tag))); // @note One character differs, so the tag no longer fits.
    // @end
}
