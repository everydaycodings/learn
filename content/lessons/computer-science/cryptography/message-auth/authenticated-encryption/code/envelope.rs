// A stored record: version byte, key id, nonce, ciphertext and tag, sealed with AES-256-GCM (RustCrypto).
// Cargo.toml:  aes-gcm = "0.10.3"
use aes_gcm::aead::{Aead, AeadCore, KeyInit, OsRng, Payload};
use aes_gcm::Aes256Gcm;
use std::collections::HashMap;

const VERSION: u8 = 1; // @note The first byte of every record. When the format changes, old and new records can be told apart.

// @step key
// In production the keys come from a KMS or secret manager, never from source code.
fn key_ring() -> HashMap<u8, Aes256Gcm> {
    HashMap::from([(7, Aes256Gcm::new(&Aes256Gcm::generate_key(OsRng)))]) // @note A key ring: key id to key. A new key gets a new id, so old records still open while new ones use the new key.
}
// @end

// @step seal
fn seal(ring: &HashMap<u8, Aes256Gcm>, key_id: u8, context: &str, plaintext: &[u8]) -> Vec<u8> {
    let header = [VERSION, key_id]; // @note The header is stored in the open. It tells the reader how to open the record.
    let nonce = Aes256Gcm::generate_nonce(&mut OsRng); // @note A fresh random nonce for every record. Safe for up to 2^32 records per key.
    let aad = [&header[..], context.as_bytes()].concat(); // @note The header and the context (which row this belongs to) are sealed too, though neither is encrypted.
    let ct = ring[&key_id].encrypt(&nonce, Payload { msg: plaintext, aad: &aad }).expect("encrypt");
    [&header[..], nonce.as_slice(), &ct].concat() // @note Stored as header, nonce, ciphertext, tag. The library puts the 16-byte tag at the end of the ciphertext.
}
// @end

// @step open
fn open_record(ring: &HashMap<u8, Aes256Gcm>, context: &str, blob: &[u8]) -> Option<Vec<u8>> {
    if blob.len() < 2 + 12 + 16 || blob[0] != VERSION || !ring.contains_key(&blob[1]) { // @note Cheap checks first: long enough to hold a tag, a version we know, a key we have.
        return None;
    }
    let aad = [&blob[..2], context.as_bytes()].concat();
    ring[&blob[1]].decrypt(blob[2..14].into(), Payload { msg: &blob[14..], aad: &aad }).ok() // @note The tag is checked before any plaintext is returned. The header and context must be exactly what was sealed.
}
// @end

fn main() {
    let ring = key_ring();
    let blob = seal(&ring, 7, "row=17", b"PAY 100 TO ALICE");
    println!("blob length       : {}", blob.len());
    println!("opened            : {}", String::from_utf8(open_record(&ring, "row=17", &blob).unwrap()).unwrap());

    // @step tamper
    let tampered = |label: &str, context: &str, data: &[u8]| {
        let verdict = if open_record(&ring, context, data).is_some() { "accepted" } else { "rejected" }; // @note A failed attack would print rejected. This line is how you find out an attack worked.
        println!("{:<18}: {}", label, verdict);
    };
    let mut flipped = blob.clone();
    flipped[20] ^= 1; // @note One flipped bit inside the ciphertext.
    tampered("edited ciphertext", "row=17", &flipped);
    tampered("moved to row=42", "row=42", &blob); // @note A valid record read as if it belonged to another row.
    tampered("version set to 2", "row=17", &[&[2u8][..], &blob[1..]].concat()); // @note An unknown version is refused before any decryption.
    tampered("key id set to 8", "row=17", &[&blob[..1], &[8u8][..], &blob[2..]].concat()); // @note A key id we do not hold.
    tampered("replayed", "row=17", &blob); // @note The same genuine record again. GCM cannot see that it is a copy: stopping replay is the job of your own data (a counter, a date).
    // @end
    println!("two seals equal   : {}", seal(&ring, 7, "row=17", b"PAY 100 TO ALICE") == blob);
}
