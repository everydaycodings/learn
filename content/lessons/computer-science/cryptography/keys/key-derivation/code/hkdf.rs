// HKDF-SHA-256 (RFC 5869) from scratch, on top of the hmac and sha2 crates (the standard library has neither).
use hmac::{Hmac, Mac};
use sha2::Sha256;

const HASH_LEN: usize = 32; // SHA-256 makes 32 bytes

fn hmac_sha256(key: &[u8], msg: &[u8]) -> Vec<u8> {
    let mut m = Hmac::<Sha256>::new_from_slice(key).unwrap(); // @note HMAC takes a key of any length.
    m.update(msg);
    m.finalize().into_bytes().to_vec()
}

fn hex(b: &[u8]) -> String {
    b.iter().map(|x| format!("{:02x}", x)).collect()
}

fn unhex(s: &str) -> Vec<u8> {
    (0..s.len() / 2).map(|i| u8::from_str_radix(&s[2 * i..2 * i + 2], 16).unwrap()).collect()
}

// @step extract
fn extract(salt: &[u8], secret: &[u8]) -> Vec<u8> {
    let zeros = [0u8; HASH_LEN]; // @note No salt means 32 zero bytes.
    hmac_sha256(if salt.is_empty() { &zeros } else { salt }, secret) // @note One HMAC. The salt is the HMAC key and the secret is the message. The result, the PRK, is 32 bytes that look random.
}
// @end

// @step expand
fn expand(prk: &[u8], info: &[u8], length: usize) -> Result<Vec<u8>, &'static str> {
    if length > 255 * HASH_LEN {
        return Err("HKDF cannot make more than 255 blocks"); // @note The counter below is one byte and starts at 1, so 255 blocks of 32 bytes is the most there is.
    }
    let (mut out, mut block) = (Vec::new(), Vec::new());
    for counter in 1..=length.div_ceil(HASH_LEN) { // @note One block for every 32 bytes wanted, rounded up.
        block = hmac_sha256(prk, &[block.as_slice(), info, &[counter as u8]].concat()); // @note The previous block, the label, and a one-byte counter. The PRK is the HMAC key.
        out.extend_from_slice(&block);
    }
    out.truncate(length); // @note The last block is cut to fit. Asking for less never gives different bytes, only fewer.
    Ok(out)
}
// @end

// @step hkdf
fn hkdf(secret: &[u8], salt: &[u8], info: &[u8], length: usize) -> Vec<u8> {
    expand(&extract(salt, secret), info, length).unwrap() // @note The whole function: concentrate, then stretch.
}
// @end

// @step check
fn rfc_case(ikm: &str, salt: &str, info: &str, length: usize, want: &str) -> &'static str {
    if hex(&hkdf(&unhex(ikm), &unhex(salt), &unhex(info), length)) == want { "ok" } else { "WRONG" }
}
// @end

fn main() {
    // @step demo
    println!("rfc 5869 case 1 : {}", rfc_case(&"0b".repeat(22), "000102030405060708090a0b0c", "f0f1f2f3f4f5f6f7f8f9", 42, "3cb25f25faacd57a90434f64d0362f2a2d2d0a90cf1a5a4c5db02d56ecc4c5bf34007208d5b887185865")); // @note Published answers, so a typo in the code shows up here.
    println!("rfc 5869 case 3 : {}", rfc_case(&"0b".repeat(22), "", "", 42, "8da4e775a563c18f715f802a063c5a31b8a11f5c5ee1879ec3454e5f3c738d2d9d201395faa4b61a96c8")); // @note Case 3 has no salt and no info.
    let secret = unhex("9f2e7c41d0b86a35e1f4083c7a95d2b64c81e07fa3592d6bb0c4178e3a5f9d02"); // @note Our running secret: the 32 bytes two sides agreed on.
    let prk = extract(b"salt-8e31c2a7d4", &secret);
    println!("prk     : {}", hex(&prk));
    println!("c2s     : {}", hex(&expand(&prk, b"example v1 client to server key", 32).unwrap())); // @note One label per job. Different labels give unrelated keys.
    println!("s2c     : {}", hex(&expand(&prk, b"example v1 server to client key", 32).unwrap()));
    println!("nonce   : {}", hex(&expand(&prk, b"example v1 nonce base", 12).unwrap()));
    if expand(&prk, b"x", 255 * HASH_LEN + 1).is_err() {
        println!("too long: refused"); // @note HKDF cannot stretch without limit.
    }
    // @end
}
