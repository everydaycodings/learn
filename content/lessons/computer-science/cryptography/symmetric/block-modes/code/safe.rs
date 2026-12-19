// Day-to-day use: seal and open a record with AES-256-GCM (RustCrypto).
// Cargo.toml:  aes-gcm = "0.10.3"
use aes_gcm::aead::{Aead, AeadCore, KeyInit, OsRng, Payload};
use aes_gcm::Aes256Gcm;

// @step seal
fn seal(c: &Aes256Gcm, record_id: &str, plaintext: &[u8]) -> Vec<u8> {
    let nonce = Aes256Gcm::generate_nonce(&mut OsRng); // @note A fresh random nonce for every message. Reusing one with the same key breaks GCM.
    let msg = Payload { msg: plaintext, aad: record_id.as_bytes() }; // @note The record id is authenticated, not encrypted.
    let ct = c.encrypt(&nonce, msg).expect("encrypt"); // @note Returns ciphertext with the 16-byte tag appended.
    [nonce.as_slice(), &ct].concat() // @note Output is nonce || ciphertext || tag.
}
// @end

// @step open
fn open(c: &Aes256Gcm, record_id: &str, blob: &[u8]) -> Option<Vec<u8>> {
    if blob.len() < 12 + 16 { // @note Reject truncated input first. A short blob cannot hold a full tag.
        return None;
    }
    let (nonce, body) = blob.split_at(12);
    let msg = Payload { msg: body, aad: record_id.as_bytes() };
    c.decrypt(nonce.into(), msg).ok() // @note The tag is checked first. On failure you get None and no data.
}
// @end

fn main() {
    // @step key
    // In production the key comes from a KMS or secret manager, never from source code.
    let key = Aes256Gcm::generate_key(OsRng); // @note 32 random bytes from the operating system. This is the only secret.
    let c = Aes256Gcm::new(&key);
    // @end

    let blob = seal(&c, "record:7", b"PAY 100 TO ALICE");
    let plain = open(&c, "record:7", &blob).unwrap();
    println!("opened: {}", String::from_utf8(plain).unwrap());

    // @step tamper
    let mut forged = blob.clone();
    forged[14] ^= 1; // @note Flip one bit of the ciphertext.
    for (id, data) in [("record:7", &forged), ("record:8", &blob)] { // @note A flipped bit, and a valid blob moved to another record. Both fail.
        if open(&c, id, data).is_none() {
            println!("tampered: rejected"); // @note One outcome for every failure, so callers cannot tell which check failed.
        }
    }
    // @end
}
