// X25519 key agreement with x25519-dalek, then a session key made with HKDF-SHA-256.
use hkdf::Hkdf;
use rand_core::OsRng;
use sha2::Sha256;
use x25519_dalek::{EphemeralSecret, PublicKey};

fn session_key(secret: &[u8; 32], info: &[u8]) -> [u8; 32] {
    let mut key = [0u8; 32]; // @note 32 bytes is the size of an AES-256 or ChaCha20 key.
    Hkdf::<Sha256>::new(None, secret).expand(info, &mut key).unwrap(); // @note HKDF with SHA-256. Never use the raw shared secret as a key.
    key
}

fn main() {
    // @step generate
    let alice = EphemeralSecret::random_from_rng(OsRng); // @note A fresh secret from the operating system's random generator. A new one for every connection.
    let bob = EphemeralSecret::random_from_rng(OsRng); // @note Bob does the same on his side.
    let alice_public = PublicKey::from(&alice); // @note 32 bytes. This is the only thing Alice sends.
    let bob_public = PublicKey::from(&bob); // @note 32 bytes from Bob.
    // @end

    // @step exchange
    let alice_secret = alice.diffie_hellman(&bob_public); // @note Alice's secret times Bob's public value.
    let bob_secret = bob.diffie_hellman(&alice_public); // @note Bob's secret times Alice's public value gives the same 32 bytes.
    println!("agreed: {}", alice_secret.as_bytes() == bob_secret.as_bytes());
    // @end

    // @step derive
    let info = [b"dh lesson v1".as_slice(), alice_public.as_bytes(), bob_public.as_bytes()].concat(); // @note A label, plus both public values, so the key is tied to this exact exchange.
    let key = session_key(alice_secret.as_bytes(), &info);
    println!("same key: {} length: {}", key == session_key(bob_secret.as_bytes(), &info), key.len());
    // @end

    // @step reject
    let hostile = PublicKey::from([0u8; 32]); // @note A hostile "public value" of 32 zero bytes. It has tiny order, so the result would be all zeros whatever Alice's secret is.
    let carol = EphemeralSecret::random_from_rng(OsRng);
    println!("rejected: {}", !carol.diffie_hellman(&hostile).was_contributory()); // @note This library hands the result back and lets you ask. Always ask, and abort when it says no.
    // @end
}
