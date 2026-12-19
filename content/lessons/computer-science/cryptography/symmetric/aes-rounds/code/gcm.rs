// Cargo.toml:  aes-gcm = "0.10"   (RustCrypto, pure Rust; includes OsRng via aes_gcm::aead)
use aes_gcm::aead::{Aead, AeadCore, KeyInit, OsRng, Payload};
use aes_gcm::Aes256Gcm;

fn main() {
    // @step key
    // In production the key comes from a KMS or secret manager, never from source code.
    let key = Aes256Gcm::generate_key(OsRng); // @note 32 random bytes from the operating system's CSPRNG. This is the only secret in the program.
    let cipher = Aes256Gcm::new(&key); // @note Wraps the key in a ready-to-use AES-256-GCM object.
    // @end

    let message = "transfer $100 to alice".as_bytes(); // @note GCM works on bytes. Rust strings are already UTF-8.
    let aad = b"user:42"; // @note Associated data is authenticated but NOT encrypted. Binds the message to its context.

    // @step nonce
    let nonce = Aes256Gcm::generate_nonce(&mut OsRng); // @note A fresh random 96-bit nonce for every message. Reusing one with the same key breaks GCM completely.
    // @end

    // @step encrypt
    let ct = cipher.encrypt(&nonce, Payload { msg: message, aad }).unwrap(); // @note Returns ciphertext with the 16-byte tag appended. The aad is authenticated along with it.
    let sealed = [nonce.as_slice(), &ct].concat(); // @note Prepend the nonce: nonce || ciphertext || tag. This is what you store or send.
    println!("sealed   : {}", hex(&sealed)); // @note The nonce is not secret, it only has to be unique.
    // @end

    // @step decrypt
    let (n, body) = sealed.split_at(12); // @note Split the nonce off the front of the package.
    let plain = cipher.decrypt(n.into(), Payload { msg: body, aad }).unwrap(); // @note The tag is verified before any plaintext is returned.
    println!("decrypted: {}", String::from_utf8(plain).unwrap()); // @note Same text we started with, and we know nobody altered it.
    // @end

    // @step tamper
    let mut forged = sealed.clone(); // @note A copy, so we can play the attacker.
    forged[15] ^= 1; // @note Flip a single bit inside the ciphertext.
    let (n, body) = forged.split_at(12);
    if cipher.decrypt(n.into(), Payload { msg: body, aad }).is_err() { // @note The tag no longer matches, so decrypt returns an Err and no data.
        println!("tampered : authentication failed"); // @note Never use data after a failure. Reject the message and move on.
    }
    // @end
}

fn hex(b: &[u8]) -> String {
    b.iter().map(|x| format!("{x:02x}")).collect() // @note Tiny helper to print bytes as hex.
}
