// The same message encoded, hashed and encrypted with crates.
// Cargo.toml:  base64 = "=0.22.1"  sha2 = "=0.10.8"  aes-gcm = "=0.10.3"  getrandom = "=0.2.15"
use aes_gcm::aead::{Aead, KeyInit};
use aes_gcm::{Aes128Gcm, Nonce};
use base64::{engine::general_purpose::STANDARD, Engine};
use sha2::{Digest, Sha256};

// @step encrypt
// Only the demo below calls this with a nonce it chose itself. Real code calls seal().
fn seal_with_nonce(key: &[u8; 16], nonce: &[u8; 12], plain: &[u8]) -> Vec<u8> {
    let ct = Aes128Gcm::new(key.into()).encrypt(Nonce::from_slice(nonce), plain).unwrap(); // @note Ciphertext with the 16-byte tag appended. AES-GCM checks the tag when it decrypts.
    [nonce.as_slice(), &ct].concat() // @note Nonce first, so the receiver knows where to find it.
}
// @end

// @step nonce
fn seal(key: &[u8; 16], plain: &[u8]) -> Vec<u8> {
    let mut nonce = [0u8; 12]; // @note A fresh random 12-byte nonce for every message. This is the function real code uses.
    getrandom::getrandom(&mut nonce).unwrap();
    seal_with_nonce(key, &nonce, plain)
}
// @end

// @step open
fn unseal(key: &[u8; 16], blob: &[u8]) -> Option<Vec<u8>> {
    Aes128Gcm::new(key.into()).decrypt(Nonce::from_slice(&blob[..12]), &blob[12..]).ok() // @note Needs the right key, and the tag must match, or it returns an error and no data.
}
// @end

fn hex(b: &[u8]) -> String {
    b.iter().map(|x| format!("{x:02x}")).collect()
}

fn main() {
    let message = b"Hi Bob";

    // @step encode
    let encoded = STANDARD.encode(message); // @note Encoding: a different spelling of the same bytes. There is no key anywhere.
    let decoded = STANDARD.decode(&encoded).unwrap(); // @note Anyone can undo it. The decoder refuses characters it does not know and leftover non-zero bits.
    // @end

    // @step hash
    let digest = Sha256::digest(message); // @note Hashing: 32 bytes written as 64 hex characters. There is no function that goes back.
    // @end

    // @step show
    let key: [u8; 16] = core::array::from_fn(|i| i as u8); // @note A demo key, printed on this page, so it protects nothing. Real keys come from a secure random generator.
    let mut fixed_nonce = [0u8; 12];
    fixed_nonce[11] = 1; // @note Fixed ONLY so the output below is the same every run. Never choose nonces like this in real code.
    println!("message    : {}", String::from_utf8_lossy(message));
    println!("encoded    : {encoded}");
    println!("decoded    : {} (no key needed)", String::from_utf8_lossy(&decoded));
    println!("hashed     : {}", hex(&digest));
    println!("hash again : {}", if Sha256::digest(message) == digest { "same" } else { "different" });
    let blob = seal_with_nonce(&key, &fixed_nonce, message);
    println!("encrypted  : {}", hex(&blob));
    println!("right key  : {}", String::from_utf8_lossy(&unseal(&key, &blob).unwrap()));
    println!("wrong key  : {}", if unseal(&[0u8; 16], &blob).is_none() { "rejected" } else { "opened" });
    println!("two real seals differ : {}", if seal(&key, message) != seal(&key, message) { "yes" } else { "no" });
    // @end
}
