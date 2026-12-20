// Signing and verifying a webhook with the hmac and sha2 crates.
use hmac::{Hmac, Mac};
use sha2::Sha256;

const SECRET: &[u8] = b"key-4f9a2c"; // In production this comes from a secrets manager, never from source code.
const TOLERANCE: i64 = 300; // seconds a request may be old or early

fn to_hex(b: &[u8]) -> String {
    b.iter().map(|x| format!("{:02x}", x)).collect()
}
fn from_hex(s: &str) -> Option<Vec<u8>> {
    (0..s.len()).step_by(2).map(|i| s.get(i..i + 2).and_then(|p| u8::from_str_radix(p, 16).ok())).collect()
}

// @step sign
fn mac(secret: &[u8], timestamp: i64, body: &str) -> Hmac<Sha256> {
    let mut m = Hmac::<Sha256>::new_from_slice(secret).unwrap(); // @note The library does the HMAC. Never write your own in production.
    m.update(format!("{}.{}", timestamp, body).as_bytes()); // @note The timestamp is part of what is signed, so an attacker cannot change it without breaking the signature.
    m
}
fn sign(secret: &[u8], timestamp: i64, body: &str) -> String {
    to_hex(&mac(secret, timestamp, body).finalize().into_bytes())
}
// @end

fn verify(secret: &[u8], body: &str, timestamp: i64, signature: &str, now: i64) -> &'static str {
    // @step check
    let ok = match from_hex(signature) {
        Some(given) => mac(secret, timestamp, body).verify_slice(&given).is_ok(), // @note Make the signature again from exactly the bytes that arrived, and compare in a way that takes the same time wherever they differ.
        None => false,
    };
    if !ok {
        return "rejected: bad signature";
    }
    // @end
    // @step age
    if (now - timestamp).abs() > TOLERANCE { // @note A genuine, correctly signed request can still be a copy sent again later. Reject anything too old.
        return "rejected: too old";
    }
    "accepted"
    // @end
}

fn main() {
    // @step demo
    let body = "pay=100&to=alice";
    let t = 1700000000;
    let sig = sign(SECRET, t, body);
    println!("signature : {}", sig);
    println!("fresh     : {}", verify(SECRET, body, t, &sig, t + 60));
    println!("tampered  : {}", verify(SECRET, "pay=900&to=alice", t, &sig, t + 60)); // @note The body changed, so the signature no longer fits.
    println!("replayed  : {}", verify(SECRET, body, t, &sig, t + 3600)); // @note The same genuine request an hour later. The signature is fine, the age is not.
    // @end
}
