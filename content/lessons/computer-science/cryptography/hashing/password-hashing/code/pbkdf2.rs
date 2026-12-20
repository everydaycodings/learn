// PBKDF2-HMAC-SHA-256 from scratch (RFC 8018 section 5.2), on top of the language's own HMAC.
use hmac::{Hmac, Mac};
use sha2::Sha256;

// @step prf
fn prf(password: &[u8], data: &[u8]) -> Vec<u8> {
    let mut m = Hmac::<Sha256>::new_from_slice(password).unwrap(); // @note The "pseudo-random function": HMAC-SHA-256 keyed with the password. 32 bytes out. It is the only hash call in the whole algorithm.
    m.update(data);
    m.finalize().into_bytes().to_vec()
}
// @end

// @step block
fn block(password: &[u8], salt: &[u8], iterations: u32, index: u32) -> Vec<u8> {
    let mut first = salt.to_vec();
    first.extend_from_slice(&index.to_be_bytes());
    let mut u = prf(password, &first); // @note U1: the salt followed by the block number as 4 bytes. Different blocks start from different inputs.
    let mut t = u.clone(); // @note T starts as U1 and collects every later U by XOR.
    for _ in 1..iterations { // @note U1 was the first iteration, so iterations minus one more remain.
        u = prf(password, &u); // @note Each U is the HMAC of the one before. This chain cannot be run in parallel: you need U2 to get U3.
        for (a, b) in t.iter_mut().zip(&u) {
            *a ^= b; // @note XOR mixes every U into the answer, so the result depends on every step of the chain.
        }
    }
    t
}
// @end

// @step derive
fn derive(password: &[u8], salt: &[u8], iterations: u32, length: usize) -> Vec<u8> {
    let mut out = Vec::new();
    let mut index = 1u32; // @note Block numbers start at 1, not 0.
    while out.len() < length { // @note One block is 32 bytes. Asking for 64 bytes costs twice the work.
        out.extend(block(password, salt, iterations, index));
        index += 1;
    }
    out.truncate(length); // @note Cut the last block to the length asked for.
    out
}
// @end

fn hex(b: &[u8]) -> String {
    b.iter().map(|x| format!("{x:02x}")).collect()
}

fn main() {
    // @step check
    const RFC_7914: &str = "55ac046e56e3089fec1691c22544b605f94185216dde0465e68b9d57c20dacbc49ca9cccf179b645991664b39d77ef317c71b845b1e30bd509112041d3a19783";
    let alice_salt: Vec<u8> = (0..16).map(|i| u8::from_str_radix(&"5b1e0c7a9d3f42e8a6c1b07d94e2f358"[2 * i..2 * i + 2], 16).unwrap()).collect(); // @note Alice's salt from the salting lesson, so the numbers match.
    let mine = derive(b"hunter2", &alice_salt, 1000, 32);
    let ok = if hex(&derive(b"passwd", b"salt", 1, 64)) == RFC_7914 { "ok" } else { "WRONG" }; // @note The published test vector from RFC 7914 section 11.
    println!("rfc 7914 c=1  : {ok}");
    println!("alice, 1000   : {}", hex(&mine));
    let mut lib = [0u8; 32];
    pbkdf2::pbkdf2_hmac::<Sha256>(b"hunter2", &alice_salt, 1000, &mut lib); // @note Always check your own version against a library. Never ship your own.
    let same = if mine == lib { "True" } else { "False" };
    println!("library agrees: {same}");
    // @end
}
