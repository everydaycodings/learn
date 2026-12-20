// Ed25519 with the ed25519-dalek crate (the standard library has none).
// The seed is the private key of RFC 8032 section 7.1, test 1, so the public key can be checked against the RFC. Real keys come from a random generator.
use ed25519_dalek::{Signer, SigningKey, Verifier};

fn hex(b: &[u8]) -> String {
    b.iter().map(|x| format!("{:02x}", x)).collect()
}
fn py(b: bool) -> &'static str { if b { "True" } else { "False" } }

fn main() {
    let seed: [u8; 32] = [
        0x9d, 0x61, 0xb1, 0x9d, 0xef, 0xfd, 0x5a, 0x60, 0xba, 0x84, 0x4a, 0xf4, 0x92, 0xec, 0x2c, 0xc4,
        0x44, 0x49, 0xc5, 0x69, 0x7b, 0x32, 0x69, 0x19, 0x70, 0x3b, 0xac, 0x03, 0x1c, 0xae, 0x7f, 0x60,
    ];
    let message = b"pay Bob 5";

    // @step key
    let private = SigningKey::from_bytes(&seed); // @note The private key is 32 bytes. Ed25519 hashes it into the secret scalar and a second secret used to make nonces.
    let public = private.verifying_key(); // @note The public key is 32 bytes too: one curve point, packed.
    println!("public key       : {}", hex(public.as_bytes()));
    // @end

    // @step sign
    let signature = private.sign(message); // @note No hash to choose and no nonce to supply. Ed25519 hashes the message itself and derives the nonce from the key and the message.
    println!("signature        : {}", hex(&signature.to_bytes())); // @note 64 bytes: the point R (32 bytes) and the number s (32 bytes).
    println!("signed twice, same bytes: {}", py(private.sign(message) == signature)); // @note The nonce is not random, so the signature is the same every time. That removes the risk of a bad random generator.
    // @end

    // @step verify
    println!("genuine message  : {}", py(public.verify(message, &signature).is_ok())); // @note verify returns a Result. is_ok() turns it into the yes or no we want.
    // @end

    // @step tamper
    println!("changed message  : {}", py(public.verify(b"pay Bob 50", &signature).is_ok())); // @note One more character and the check fails.
    let mut flipped = signature.to_bytes();
    flipped[63] ^= 1;
    println!("changed signature: {}", py(public.verify(message, &ed25519_dalek::Signature::from_bytes(&flipped)).is_ok())); // @note One flipped bit in s fails it too.
    // @end
}
