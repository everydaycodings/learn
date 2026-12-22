// One-time codes the way RFC 4226 and RFC 6238 describe them, with alice's secret. Crates: hmac and sha1 (RustCrypto).
use hmac::{Hmac, Mac};
use sha1::Sha1;

const ALICE: &str = "HKOF44NQJWBPNQPHUCNV2PZENCWOAE2X"; // the secret shown to alice as text, base32
const NOW: u64 = 1_700_000_000; // a moment in unix seconds: 20 seconds into step 56666666

// @step base32
fn base32_decode(text: &str) -> Vec<u8> {
    let alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
    let mut bits = String::new();
    for c in text.to_uppercase().trim_end_matches('=').chars() {
        if let Some(v) = alphabet.find(c) {
            bits += &format!("{:05b}", v); // @note Each letter is five bits: its place in the alphabet.
        }
    }
    (0..bits.len() / 8).map(|i| u8::from_str_radix(&bits[i * 8..i * 8 + 8], 2).unwrap()).collect() // @note Cut into groups of 8 bits. Spare bits at the end are padding and are dropped.
}
// @end

// @step hotp
fn hotp(key: &[u8], counter: u64, digits: u32) -> String {
    let mut mac = Hmac::<Sha1>::new_from_slice(key).unwrap();
    mac.update(&counter.to_be_bytes()); // @note The counter as 8 bytes, biggest byte first (big-endian).
    let digest = mac.finalize().into_bytes(); // @note HMAC-SHA-1: 20 bytes that only someone with the key can make.
    let offset = (digest[19] & 0x0f) as usize; // @note The last 4 bits of the last byte pick where to read.
    let number = u32::from_be_bytes([digest[offset], digest[offset + 1], digest[offset + 2], digest[offset + 3]]) & 0x7fff_ffff; // @note Four bytes from there, with the top bit cleared.
    format!("{:0width$}", number % 10u32.pow(digits), width = digits as usize) // @note Keep the last digits and pad with zeros, so 026920 stays six characters.
}
// @end

// @step totp
fn time_step(unix: u64) -> u64 {
    unix / 30 // @note TOTP is HOTP whose counter is the number of whole 30-second steps since 1970.
}

fn totp(key: &[u8], unix: u64, digits: u32) -> String {
    hotp(key, time_step(unix), digits)
}
// @end

// @step verify
fn same_text(a: &str, b: &str) -> bool {
    let (a, b) = (a.as_bytes(), b.as_bytes());
    let mut diff = (a.len() ^ b.len()) as u8;
    for i in 0..a.len().min(b.len()) {
        diff |= a[i] ^ b[i]; // @note A comparison that takes the same time wherever the texts differ.
    }
    diff == 0
}

fn verify(key: &[u8], code: &str, now: u64, last: i64) -> (&'static str, Option<i64>) {
    let here = time_step(now) as i64;
    let mut replay = None;
    for step in here - 1..=here + 1 { // @note Look one step back and one forward, for clocks that disagree a little.
        if !same_text(&hotp(key, step as u64, 6), code) {
            continue;
        }
        if step > last {
            return ("accepted", Some(step));
        }
        replay = Some(step); // @note The code is right but its step was already used, or is older than one that was. Refuse it.
    }
    match replay {
        Some(s) => ("replay", Some(s)),
        None => ("wrong", None),
    }
}
// @end

// @step demo
fn uri(secret: &str, issuer: &str, account: &str) -> String {
    format!("otpauth://totp/{issuer}:{account}?secret={secret}&issuer={issuer}&algorithm=SHA1&digits=6&period=30") // @note What the QR code carries. The app reads the secret from it.
}

fn show(label: &str, value: impl std::fmt::Display) {
    println!("{:<22} : {}", label, value);
}

fn main() {
    let rfc = b"12345678901234567890";
    show("rfc4226 counter 0", hotp(rfc, 0, 6));
    show("rfc4226 counter 9", hotp(rfc, 9, 6));
    show("rfc6238 t=59, 8 digits", totp(rfc, 59, 8));
    let key = base32_decode(ALICE);
    show("alice secret", ALICE);
    show("alice uri", uri(ALICE, "example.com", "alice@example.com"));
    show("alice step", time_step(NOW));
    show("alice code", totp(&key, NOW, 6));
    let mut last = -1i64;
    let tries = [
        ("submit code", totp(&key, NOW, 6), NOW),
        ("submit it again", totp(&key, NOW, 6), NOW),
        ("step before (slow)", totp(&key, NOW - 30, 6), NOW),
        ("next code, 30 s later", totp(&key, NOW + 30, 6), NOW + 30),
        ("code from 120 s ago", totp(&key, NOW - 90, 6), NOW + 30),
    ];
    for (label, code, at) in tries {
        let (result, step) = verify(&key, &code, at, last);
        if result == "accepted" {
            last = step.unwrap(); // @note Only an accepted code moves lastStep forward.
        }
        match step {
            Some(s) => show(label, format!("{result} step {s}")),
            None => show(label, result),
        }
    }
}
// @end
