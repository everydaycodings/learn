// HPKE base mode (RFC 9180) built by hand from X25519, HMAC-SHA-256 and AES-128-GCM: DHKEM(X25519, HKDF-SHA256), HKDF-SHA256, AES-128-GCM.
// First it reproduces the RFC's appendix A.1.1 test vector, then it locks a fresh file for a fresh recipient and tries seven attacks.
use aes_gcm::aead::{Aead, Payload};
use aes_gcm::{Aes128Gcm, KeyInit as _, Nonce};
use hmac::{Hmac, Mac};
use rand_core::OsRng;
use sha2::Sha256;
use x25519_dalek::{PublicKey, StaticSecret};

const KEM_SUITE: &[u8] = b"KEM\x00\x20"; // DHKEM(X25519, HKDF-SHA256)
const SUITE: &[u8] = b"HPKE\x00\x20\x00\x01\x00\x01"; // KEM, KDF (HKDF-SHA256), AEAD (AES-128-GCM)

fn mac(key: &[u8], data: &[u8]) -> Vec<u8> {
    let mut m = <Hmac<Sha256> as Mac>::new_from_slice(key).unwrap();
    m.update(data);
    m.finalize().into_bytes().to_vec()
}

// @step kdf
fn extract(salt: &[u8], ikm: &[u8]) -> Vec<u8> {
    mac(if salt.is_empty() { &[0u8; 32] } else { salt }, ikm) // @note HKDF-Extract. An empty salt means 32 zero bytes.
}

fn expand(prk: &[u8], info: &[u8], n: usize) -> Vec<u8> {
    mac(prk, &[info, &[1]].concat())[..n].to_vec() // @note HKDF-Expand for one block. Every length used here is 32 bytes or less, so one block is enough.
}

fn labeled_extract(suite: &[u8], salt: &[u8], label: &str, ikm: &[u8]) -> Vec<u8> {
    extract(salt, &[b"HPKE-v1", suite, label.as_bytes(), ikm].concat()) // @note The name, version and suite go in front, so a key made for one purpose can never be mistaken for another.
}

fn labeled_expand(suite: &[u8], prk: &[u8], label: &str, info: &[u8], n: usize) -> Vec<u8> {
    expand(prk, &[&(n as u16).to_be_bytes()[..], b"HPKE-v1", suite, label.as_bytes(), info].concat(), n)
}
// @end

// @step kem
fn public_of(sk: &[u8]) -> Vec<u8> {
    PublicKey::from(&StaticSecret::from(<[u8; 32]>::try_from(sk).unwrap())).as_bytes().to_vec()
}

fn dh(sk: &[u8], pk: &[u8]) -> Option<Vec<u8>> {
    let shared = StaticSecret::from(<[u8; 32]>::try_from(sk).unwrap()).diffie_hellman(&PublicKey::from(<[u8; 32]>::try_from(pk).unwrap()));
    shared.was_contributory().then(|| shared.as_bytes().to_vec()) // @note This library hands the result back and lets you ask. RFC 9180 section 7.1.4 says to abort on an all-zero result, so always ask.
}

fn encap(sk_e: &[u8], pk_r: &[u8]) -> (Vec<u8>, Vec<u8>) {
    let enc = public_of(sk_e); // @note enc is the throwaway public key. It travels with the message.
    let eae = labeled_extract(KEM_SUITE, &[], "eae_prk", &dh(sk_e, pk_r).unwrap());
    let shared = labeled_expand(KEM_SUITE, &eae, "shared_secret", &[&enc[..], pk_r].concat(), 32); // @note The context is enc followed by the recipient's public key: both public keys are in the key.
    (enc, shared)
}

fn decap(enc: &[u8], sk_r: &[u8]) -> Option<Vec<u8>> {
    let eae = labeled_extract(KEM_SUITE, &[], "eae_prk", &dh(sk_r, enc)?);
    Some(labeled_expand(KEM_SUITE, &eae, "shared_secret", &[enc, &public_of(sk_r)].concat(), 32))
}
// @end

// @step schedule
fn key_schedule(shared: &[u8], info: &[u8]) -> (Vec<u8>, Vec<u8>) {
    let psk_id_hash = labeled_extract(SUITE, &[], "psk_id_hash", &[]); // @note Base mode has no pre-shared key, so this hashes the empty string.
    let info_hash = labeled_extract(SUITE, &[], "info_hash", info); // @note info is whatever the application wants bound to the key, such as a protocol name.
    let context = [&[0u8][..], &psk_id_hash, &info_hash].concat(); // @note The first byte is the mode: 0 is base mode.
    let secret = labeled_extract(SUITE, shared, "secret", &[]);
    (labeled_expand(SUITE, &secret, "key", &context, 16), labeled_expand(SUITE, &secret, "base_nonce", &context, 12))
}
// @end

// @step aead
fn nonce_for(base: &[u8], seq: u32) -> Vec<u8> {
    let mut n = base.to_vec();
    for (i, b) in seq.to_be_bytes().iter().enumerate() {
        n[8 + i] ^= b; // @note The base nonce XOR the message counter. Safe only because the key is new for every setup.
    }
    n
}

fn seal(key: &[u8], base: &[u8], seq: u32, aad: &[u8], pt: &[u8]) -> Vec<u8> {
    Aes128Gcm::new_from_slice(key).unwrap().encrypt(Nonce::from_slice(&nonce_for(base, seq)), Payload { msg: pt, aad }).unwrap()
}

fn open(key: &[u8], base: &[u8], seq: u32, aad: &[u8], ct: &[u8]) -> Option<Vec<u8>> {
    Aes128Gcm::new_from_slice(key).unwrap().decrypt(Nonce::from_slice(&nonce_for(base, seq)), Payload { msg: ct, aad }).ok()
}
// @end

const HEADER: &[u8] = b"keats.txt";
const APP: &[u8] = b"hpke lesson v1"; // info string: it says which application this key is for.

// @step roundtrip
fn lock(pk_r: &[u8], info: &[u8], chunks: &[&[u8]]) -> (Vec<u8>, Vec<Vec<u8>>) {
    let sk_e = StaticSecret::random_from_rng(OsRng).to_bytes(); // @note A fresh throwaway key for every file. Reuse it and the next two files share a key and a nonce.
    let (enc, shared) = encap(&sk_e, pk_r);
    let (key, base) = key_schedule(&shared, info);
    let cts = chunks.iter().enumerate().map(|(i, c)| seal(&key, &base, i as u32, &[HEADER, &[(i == chunks.len() - 1) as u8]].concat(), c)).collect(); // @note The associated data carries the last-chunk mark, so a cut-off file fails.
    (enc, cts)
}

fn unlock(sk_r: &[u8], info: &[u8], enc: &[u8], cts: &[Vec<u8>]) -> Option<Vec<u8>> {
    if cts.is_empty() {
        return None; // @note No chunks at all is a cut-off file too. Without this line it would open as an empty file.
    }
    let (key, base) = key_schedule(&decap(enc, sk_r)?, info);
    let mut out = Vec::new();
    for (i, c) in cts.iter().enumerate() {
        let aad = [HEADER, &[(i == cts.len() - 1) as u8]].concat();
        out.extend(open(&key, &base, i as u32, &aad, c)?); // @note One bad chunk and nothing is handed back. The counter is the chunk position: dropping or swapping a chunk breaks the nonce.
    }
    Some(out)
}
// @end

fn hex(b: &[u8]) -> String {
    b.iter().map(|x| format!("{x:02x}")).collect()
}
fn unhex(s: &str) -> Vec<u8> {
    (0..s.len()).step_by(2).map(|i| u8::from_str_radix(&s[i..i + 2], 16).unwrap()).collect()
}
fn ok(b: bool) -> &'static str {
    if b { "ok" } else { "FAILED" }
}
fn verdict(r: Option<Vec<u8>>) -> &'static str {
    if r.is_none() { "rejected" } else { "accepted" }
}

fn main() {
    // @step vector
    let sk_e = unhex("52c4a758a802cd8b936eceea314432798d5baf2d7e9235dc084ab1b9cfa2f736");
    let sk_r = unhex("4612c550263fc8ad58375df3f557aac531d26850903e55a9f23f21d8534e8ac8");
    let info = unhex("4f6465206f6e2061204772656369616e2055726e");
    let pt = unhex("4265617574792069732074727574682c20747275746820626561757479");
    let (enc0, shared0) = encap(&sk_e, &public_of(&sk_r));
    println!("rfc 9180 A.1.1 enc            : {}", ok(hex(&enc0) == "37fda3567bdbd628e88668c3c8d7e97d1d1253b6d4ea6d44c150f741f1bf4431"));
    println!("rfc 9180 A.1.1 shared secret  : {}", ok(hex(&shared0) == "fe0e18c9f024ce43799ae393c7e8fe8fce9d218875e8227b0187c04e7d2ea1fc"));
    let (key0, base0) = key_schedule(&shared0, &info);
    println!("rfc 9180 A.1.1 key and nonce  : {}", ok(hex(&key0) + &hex(&base0) == "4531685d41d65f03dc48f6b8302c05b056d890e5accaaf011cff4b7d"));
    let want = ["f938558b5d72f1a23810b4be2ab4f84331acc02fc97babc53a52ae8218a355a96d8770ac83d07bea87e13c512a", "af2d7e9ac9ae7e270f46ba1f975be53c09f8d875bdc8535458c2494e8a6eab251c03d0c22a56b8ca42c2063b84"];
    let all = want.iter().enumerate().all(|(i, w)| hex(&seal(&key0, &base0, i as u32, format!("Count-{i}").as_bytes(), &pt)) == *w);
    println!("rfc 9180 A.1.1 ciphertexts    : {}", ok(all));
    println!("rfc 9180 A.1.1 recipient side : {}", ok(decap(&enc0, &sk_r).as_deref() == Some(&shared0[..])));
    // @end

    let sk_bob = StaticSecret::random_from_rng(OsRng).to_bytes();
    let pk_bob = public_of(&sk_bob);
    let file = b"Beauty is truth, truth beauty";
    let chunks: Vec<&[u8]> = file.chunks(10).collect();
    let (enc, cts) = lock(&pk_bob, APP, &chunks);
    println!("round trip, 3 chunks          : {}", String::from_utf8(unlock(&sk_bob, APP, &enc, &cts).unwrap()).unwrap());

    // @step attacks
    let mut changed = cts.clone();
    changed[0][0] ^= 1;
    println!("changed ciphertext            : {}", verdict(unlock(&sk_bob, APP, &enc, &changed)));
    println!("wrong info                    : {}", verdict(unlock(&sk_bob, b"another app", &enc, &cts))); // @note The same key pair and enc, but a different info string gives a different key.
    println!("wrong recipient               : {}", verdict(unlock(&StaticSecret::random_from_rng(OsRng).to_bytes(), APP, &enc, &cts)));
    println!("last chunk dropped            : {}", verdict(unlock(&sk_bob, APP, &enc, &cts[..2])));
    println!("all chunks dropped            : {}", verdict(unlock(&sk_bob, APP, &enc, &[])));
    println!("chunks reordered              : {}", verdict(unlock(&sk_bob, APP, &enc, &[cts[1].clone(), cts[0].clone(), cts[2].clone()])));
    println!("all-zero enc                  : {}", verdict(unlock(&sk_bob, APP, &[0u8; 32], &cts))); // @note A hostile enc of 32 zero bytes makes the Diffie-Hellman result all zeros. RFC 9180 says to abort, and the check above does.
    // @end
}
