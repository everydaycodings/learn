// Session keys: two direction keys and a nonce base from one shared secret, with the hkdf, hmac and sha2 crates.
use hkdf::Hkdf;
use hmac::{Hmac, Mac};
use sha2::Sha256;

const SALT: &[u8] = b"salt-8e31c2a7d4"; // public; in real use fresh and random, or the handshake's own values

fn hex(b: &[u8]) -> String {
    b.iter().map(|x| format!("{:02x}", x)).collect()
}

fn unhex(s: &str) -> Vec<u8> {
    (0..s.len() / 2).map(|i| u8::from_str_radix(&s[2 * i..2 * i + 2], 16).unwrap()).collect()
}

// @step library
fn derive(secret: &[u8], salt: &[u8], label: &[u8], length: usize) -> Vec<u8> {
    let mut out = vec![0u8; length];
    Hkdf::<Sha256>::new(Some(salt), secret).expand(label, &mut out).unwrap(); // @note The library does extract and expand. The label (info) says what the bytes are for.
    out
}

fn session_keys(secret: &[u8]) -> [Vec<u8>; 3] {
    [
        derive(secret, SALT, b"example v1 client to server key", 32), // @note One label per job: the client's sending key,
        derive(secret, SALT, b"example v1 server to client key", 32), // @note the server's sending key,
        derive(secret, SALT, b"example v1 nonce base", 12), // @note and 12 bytes to build nonces from.
    ]
}
// @end

fn accepts(key: &[u8], msg: &[u8], t: &[u8]) -> bool {
    let mut m = Hmac::<Sha256>::new_from_slice(key).unwrap();
    m.update(msg);
    m.verify_slice(t).is_ok() // @note The library compares in constant time.
}

fn tag(key: &[u8], msg: &[u8]) -> Vec<u8> {
    let mut m = Hmac::<Sha256>::new_from_slice(key).unwrap();
    m.update(msg);
    m.finalize().into_bytes().to_vec()
}

fn word(ok: bool, yes: &'static str, no: &'static str) -> &'static str {
    if ok { yes } else { no }
}

fn main() {
    let secret = unhex("9f2e7c41d0b86a35e1f4083c7a95d2b64c81e07fa3592d6bb0c4178e3a5f9d02"); // the 32 bytes both sides agreed on
    // @step derive
    let [c2s, s2c, nonce] = session_keys(&secret);
    println!("c2s                      : {}", hex(&c2s));
    println!("s2c                      : {}", hex(&s2c));
    println!("nonce base               : {}", hex(&nonce));
    // @end

    // @step agree
    let other = session_keys(&secret.clone()); // @note The other side has its own copy of the secret and runs the same code. Nothing else is sent.
    println!("other side agrees        : {}", word(other == [c2s.clone(), s2c.clone(), nonce.clone()], "yes", "no"));
    println!("c2s equals s2c           : {}", word(c2s == s2c, "yes", "no")); // @note Different labels, so the two directions never share a key.
    // @end

    // @step reflect
    let msg = b"pay=100&to=alice";
    let sent = tag(&c2s, msg); // @note The client's message, sealed with the client's sending key. An attacker records it and sends it back to the client.
    println!("reflected, one key       : {}", word(accepts(&c2s, msg, &sent), "accepted", "rejected")); // @note If one key served both directions, the client would check it with that key and accept its own message.
    println!("reflected, two keys      : {}", word(accepts(&s2c, msg, &sent), "accepted", "rejected")); // @note The client checks incoming messages with the server's key, so its own seal fails.
    // @end

    // @step wrong
    let mut flipped = secret.clone();
    flipped[0] ^= 1; // @note One bit of the secret changed.
    let w = session_keys(&flipped);
    println!("one bit flipped, all differ: {}", word(w[0] != c2s && w[1] != s2c && w[2] != nonce, "yes", "no"));
    // @end

    // @step files
    let main_key = unhex("c3a1f07d52e9b68410dc9a2f7be3145d8e60a9c7f2b4351d0e8a6c93b7f2d541");
    let salt_a = unhex("1d4be07a93c52f68a0e1b7d34c9f5028");
    let salt_b = unhex("e8f25a0c71b39d46c2a8e5f01b7d3694");
    let key_a = derive(&main_key, &salt_a, b"file key v1", 32); // @note A fresh key for each file: the main key, a random salt stored beside the file, and a fixed label.
    let key_b = derive(&main_key, &salt_b, b"file key v1", 32);
    println!("file key A               : {}", hex(&key_a));
    println!("file key B               : {}", hex(&key_b));
    println!("file A again             : {}", word(derive(&main_key, &salt_a, b"file key v1", 32) == key_a, "same key", "different")); // @note Opening the file later: read the salt, derive again.
    // @end
}
