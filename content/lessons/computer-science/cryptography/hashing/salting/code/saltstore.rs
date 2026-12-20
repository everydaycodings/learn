// Storing a password with a random salt, a pepper and PBKDF2.
// PBKDF2 (RFC 8018) is the one password hash all five languages have built in. Prefer Argon2id where you can: see the next lesson.
// Cargo.toml: pbkdf2 = "=0.12.2", sha2 = "=0.10.8", hmac = "=0.12.1", hex = "=0.4.3", getrandom = "=0.2.15"
use hmac::{Hmac, Mac};
use sha2::{Digest, Sha256};

const ITERATIONS: u32 = 600_000; // @note OWASP's current figure for PBKDF2-HMAC-SHA256. Each guess an attacker makes costs this many hash calls.
const PEPPER: &[u8] = b"demo-pepper-from-a-secrets-manager"; // @note A secret shared by every record, kept OUT of the database. In production it comes from a vault or an HSM.

fn peppered(dk: &[u8], pepper: &[u8]) -> Hmac<Sha256> {
    let mut m = Hmac::<Sha256>::new_from_slice(pepper).unwrap(); // @note The pepper: one more step with a key the database does not hold. Without it a stolen table cannot even be checked.
    m.update(dk);
    m
}

// @step store
fn store(password: &str, pepper: &[u8]) -> String {
    let mut salt = [0u8; 16]; // @note A fresh 16-byte random salt for every password, every time the password changes.
    getrandom::getrandom(&mut salt).unwrap();
    let mut dk = [0u8; 32];
    pbkdf2::pbkdf2_hmac::<Sha256>(password.as_bytes(), &salt, ITERATIONS, &mut dk); // @note The slow, salted part. The salt is an input of the function itself, so no careless joining.
    let tag = hex::encode(peppered(&dk, pepper).finalize().into_bytes());
    format!("$pbkdf2-sha256$i={}${}${}", ITERATIONS, hex::encode(salt), tag) // @note A record in the style of the PHC string format: the algorithm, its cost, the salt, the result.
}
// @end

// @step verify
fn verify(record: &str, password: &str, pepper: &[u8]) -> bool {
    let p: Vec<&str> = record.split('$').collect(); // @note Everything needed except the pepper is in the record itself.
    let iterations: u32 = p[2].trim_start_matches("i=").parse().unwrap(); // @note Read the cost from the record, so you can raise it for new users without breaking old ones.
    let mut dk = [0u8; 32];
    pbkdf2::pbkdf2_hmac::<Sha256>(password.as_bytes(), &hex::decode(p[3]).unwrap(), iterations, &mut dk);
    p[1] == "pbkdf2-sha256" && peppered(&dk, pepper).verify_slice(&hex::decode(p[4]).unwrap()).is_ok() // @note verify_slice compares in constant time.
}
// @end

// @step migrate
fn wrap_legacy(old_hash_hex: &str, pepper: &[u8]) -> String {
    store(old_hash_hex, pepper).replacen('$', "$wrapped-", 1) // @note The database only ever held sha256(password). Treat that old hash as the password and store it properly. No user has to log in. The name wrapped- marks it, so the normal verify refuses it.
}

fn verify_legacy(record: &str, password: &str, pepper: &[u8]) -> bool {
    let Some(inner) = record.strip_prefix("$wrapped-") else { return false }; // @note Only accept a wrapped record here. Without the mark, a thief could type a stolen old hash as the password and get in.
    verify(&format!("${inner}"), &hex::encode(Sha256::digest(password.as_bytes())), pepper) // @note At login, compute the old hash first, then check the wrapper.
}
// @end

fn yes(b: bool) -> &'static str {
    if b { "True" } else { "False" }
}

fn main() {
    let (a, b) = (store("hunter2", PEPPER), store("hunter2", PEPPER));
    let parts: Vec<&str> = a.split('$').collect();
    println!("record format: {}$<salt>$<hash>", parts[..3].join("$"));
    println!("salt bytes in the record: {}", hex::decode(parts[3]).unwrap().len());
    println!("same password, two records equal: {}", yes(a == b));
    println!("verify right password: {}", yes(verify(&a, "hunter2", PEPPER)));
    println!("verify wrong password: {}", yes(verify(&a, "hunter3", PEPPER)));
    println!("verify with the wrong pepper: {}", yes(verify(&a, "hunter2", b"another-pepper")));
    let old = hex::encode(Sha256::digest(b"hunter2"));
    let wrapped = wrap_legacy(&old, PEPPER);
    println!("migrated old hash verifies: {}", yes(verify_legacy(&wrapped, "hunter2", PEPPER)));
    println!("migrated, wrong password: {}", yes(verify_legacy(&wrapped, "hunter3", PEPPER)));
    println!("stolen old hash typed as the password: {}", yes(verify(&wrapped, &old, PEPPER)));
}
