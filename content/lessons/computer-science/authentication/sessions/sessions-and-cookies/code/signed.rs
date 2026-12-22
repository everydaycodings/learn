// A signed cookie with no store: the value carries the user and an expiry, and an HMAC tag from a server key proves nobody changed them.
// Uses the hmac, sha2 and hex crates. The key is a demo value: a real one is 32 random bytes kept out of the code.
use hmac::{Hmac, Mac};
use sha2::Sha256;

const KEY: &[u8] = b"example.com demo key, not a secret";

fn mac_of(body: &str) -> Hmac<Sha256> {
    let mut m = Hmac::<Sha256>::new_from_slice(KEY).unwrap();
    m.update(body.as_bytes());
    m
}

// @step sign
fn sign(user: &str, expires: u64) -> String {
    let body = format!("{}.{}", user, expires); // @note What the cookie says: who, and until when (seconds on the server's clock).
    format!("{}.{}", body, hex::encode(mac_of(&body).finalize().into_bytes())) // @note HMAC-SHA-256 of the body with the server's key. Only someone with the key can make a tag that fits.
}
// @end

// @step verify
fn verify(value: &str, now: u64) -> String {
    let mut parts = value.rsplitn(3, '.'); // @note Split from the right: the tag is the last piece and the expiry the one before, so a dot inside a name cannot confuse it.
    let (tag, expires, user) = match (parts.next(), parts.next(), parts.next()) {
        (Some(t), Some(e), Some(u)) if !u.is_empty() => (t, e, u),
        _ => return "none (malformed)".into(),
    };
    let tag_bytes = match hex::decode(tag) {
        Ok(b) if tag.len() == 64 && tag == tag.to_lowercase() => b,
        _ => return "none (malformed)".into(),
    };
    let expires: u64 = match expires.parse() {
        Ok(e) if expires.bytes().all(|c| c.is_ascii_digit()) => e,
        _ => return "none (malformed)".into(),
    };
    let body = &value[..value.len() - 65];
    if mac_of(body).verify_slice(&tag_bytes).is_err() {
        return "none (tampered)".into(); // @note Compare in constant time, and before looking at anything else in the cookie.
    }
    if now >= expires {
        return "none (expired)".into(); // @note A valid tag does not make an old cookie good. The expiry is inside the signed part, so it cannot be moved.
    }
    user.to_string()
}
// @end

fn main() {
    let cookie = sign("alice", 28800);
    println!("cookie              : {}", cookie);
    println!("t=100               : {}", verify(&cookie, 100));
    println!("t=28799             : {}", verify(&cookie, 28799));
    println!("t=28800             : {}", verify(&cookie, 28800));
    println!("alice changed to bob: {}", verify(&cookie.replacen("alice", "bob", 1), 100));
    println!("expiry moved on     : {}", verify(&cookie.replacen(".28800.", ".99999.", 1), 100));
    println!("tag cut short       : {}", verify(&cookie[..cookie.len() - 2], 100));
    println!("no tag at all       : {}", verify("alice.28800", 100));
    println!("after logout, t=200 : {} (nothing on the server can say no before the expiry)", verify(&cookie, 200));
}
