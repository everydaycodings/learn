// A server-side WebAuthn assertion check with the p256, sha2, serde_json and base64 crates (the standard library has none of them).
// The data is one real assertion: P-256 key from RFC 6979 A.2.5 (a test key, never use it). A real server gets these fields from the browser.
use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use p256::ecdsa::{signature::Verifier, Signature, VerifyingKey};
use sha2::{Digest, Sha256};

const CLIENT_DATA: &str = r#"{"type":"webauthn.get","challenge":"pqjedRPH69FRuIhfJcJFmAoEiSpwg_YaKAoUZUsbCDs","origin":"https://shop.example","crossOrigin":false}"#;
const AUTH_HEX: &str = "0f59463c606c5b0e5d3da81f36e3f7c175ac230c60e75c2144ce3b752247607c1d00000008";
const SIG_HEX: &str = "3045022100cd39dd1703f3f1dbabe1b0d52396504090f13b723b39623421bfb1985398b4e00220563eec9eb28f51d4fbe4495250b1fe4678d1dabd6f38d3ef313c12a05517b040";
const PUB_HEX: &str = "0460fed4ba255a9d31c961eb74c6356d68c049b8923b61fa6ce669622e60f29fb67903fe1008b8bc99a41ae9e95628bc64f2f1b20c2d7e9f5177a3c294d4462299";
const CHAL_HEX: &str = "a6a8de7513c7ebd151b8885f25c245980a04892a7083f61a280a14654b1b083b"; // what the server issued for this login
const RP_ID: &str = "shop.example";
const ORIGINS: [&str; 1] = ["https://shop.example"];
const STORED_COUNTER: u32 = 7;

fn unhex(s: &str) -> Vec<u8> {
    (0..s.len() / 2).map(|i| u8::from_str_radix(&s[2 * i..2 * i + 2], 16).unwrap()).collect()
}
fn sha256(b: &[u8]) -> Vec<u8> {
    Sha256::digest(b).to_vec()
}

fn verify(client_data: &str, auth: &[u8], signature: &[u8], challenge: &[u8], stored: u32) -> &'static str {
    // @step parse
    let c: serde_json::Value = serde_json::from_str(client_data).unwrap_or(serde_json::Value::Null);
    if !c.is_object() || auth.len() < 37 { // @note Look at lengths before indexing. Authenticator data is at least 37 bytes: 32 for the hash, 1 for flags, 4 for the counter.
        return "rejected: authenticator data too short or client data not JSON";
    }
    let flags = auth[32];
    let counter = u32::from_be_bytes([auth[33], auth[34], auth[35], auth[36]]); // @note The counter is four bytes, big-endian: the most significant byte first.
    // @end

    // @step client
    if c["type"] != "webauthn.get" {
        return "rejected: wrong type";
    }
    if c["challenge"] != URL_SAFE_NO_PAD.encode(challenge) { // @note The challenge must be the one this server issued for this login, and not used before. Here it is a plain comparison; the lesson's exercise adds the use and expiry rules.
        return "rejected: wrong challenge";
    }
    if !ORIGINS.iter().any(|o| c["origin"] == *o) { // @note An exact match against a list. Never starts_with, ends_with or contains: https://shop.example.evil.test starts with the right text.
        return "rejected: origin not allowed";
    }
    if c["crossOrigin"] == true {
        return "rejected: cross-origin use not expected";
    }
    // @end

    // @step site
    if auth[..32] != sha256(RP_ID.as_bytes())[..] { // @note The first 32 bytes must be the SHA-256 of our own site ID. A passkey made for another site gives another hash.
        return "rejected: rpIdHash is for another site";
    }
    // @end

    // @step flags
    if flags & 0x01 == 0 { // @note Bit 0, UP: someone touched the device.
        return "rejected: user not present";
    }
    if flags & 0x04 == 0 { // @note Bit 2, UV: the device checked a fingerprint, face or PIN. We require it here.
        return "rejected: user not verified";
    }
    if flags & 0x10 != 0 && flags & 0x08 == 0 { // @note Bit 4 (BS, backed up) can only be set when bit 3 (BE, may be backed up) is set.
        return "rejected: backup flags impossible";
    }
    // @end

    // @step signature
    let signed = [auth, &sha256(client_data.as_bytes())].concat(); // @note The signed bytes are the authenticator data followed by the SHA-256 of the client data JSON, as exact bytes. Not the JSON itself, and not a re-encoded copy.
    let good = VerifyingKey::from_sec1_bytes(&unhex(PUB_HEX)) // @note from_sec1_bytes checks that the point is on the curve. The verify call hashes `signed` with SHA-256 itself.
        .ok()
        .zip(Signature::from_der(signature).ok()) // @note from_der refuses a malformed signature, so an empty one never reaches verify.
        .map_or(false, |(key, sig)| key.verify(&signed, &sig).is_ok());
    if !good {
        return "rejected: bad signature";
    }
    // @end

    // @step counter
    if (counter != 0 || stored != 0) && counter <= stored { // @note If either is nonzero, the new counter must be higher. Synced passkeys often send 0 every time, so 0 and 0 passes.
        return "rejected: counter did not go up";
    }
    "accepted"
    // @end
}

fn main() {
    // @step cases
    let (auth, sig, chal) = (unhex(AUTH_HEX), unhex(SIG_HEX), unhex(CHAL_HEX));
    println!("signed bytes     : {} (37 authenticator data + 32 hash of client data)", auth.len() + 32);
    let f = auth[32];
    println!("flags            : 0x{:02x} UP={} UV={} BE={} BS={}", f, f & 1, f >> 2 & 1, f >> 3 & 1, f >> 4 & 1);
    println!("counter          : {} (stored {})", u32::from_be_bytes([auth[33], auth[34], auth[35], auth[36]]), STORED_COUNTER);
    let mut flipped = sig.clone();
    *flipped.last_mut().unwrap() ^= 1;
    let mut other_site = auth.clone();
    other_site[0] ^= 1;
    let mut no_uv = auth.clone();
    no_uv[32] &= !0x04;
    let lookalike = CLIENT_DATA.replacen("shop", "sh0p", 1);
    let cases: Vec<(&str, &str, &[u8], &[u8], &[u8], u32)> = vec![
        ("genuine", CLIENT_DATA, &auth, &sig, &chal, STORED_COUNTER),
        ("lookalike origin", &lookalike, &auth, &sig, &chal, STORED_COUNTER),
        ("wrong challenge", CLIENT_DATA, &auth, &sig, &[0u8; 32], STORED_COUNTER),
        ("other site's hash", CLIENT_DATA, &other_site, &sig, &chal, STORED_COUNTER),
        ("user not verified", CLIENT_DATA, &no_uv, &sig, &chal, STORED_COUNTER),
        ("flipped signature", CLIENT_DATA, &auth, &flipped, &chal, STORED_COUNTER),
        ("empty signature", CLIENT_DATA, &auth, &[], &chal, STORED_COUNTER),
        ("replayed counter", CLIENT_DATA, &auth, &sig, &chal, 8),
        ("36-byte auth data", CLIENT_DATA, &auth[..36], &sig, &chal, STORED_COUNTER),
        ("empty auth data", CLIENT_DATA, &[], &sig, &chal, STORED_COUNTER),
        ("empty client data", "", &auth, &sig, &chal, STORED_COUNTER),
    ];
    for (name, client, a, s, c, stored) in cases {
        println!("{:<17}: {}", name, verify(client, a, s, c, stored));
    }
    // @end
}
