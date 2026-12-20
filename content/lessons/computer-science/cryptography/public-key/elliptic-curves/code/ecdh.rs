// P-256 key agreement with the RustCrypto `p256` crate (features: ecdh).
// The private keys are the ones in RFC 5903 section 8.1, so the answer can be checked against the RFC. Real keys come from a random generator.
use p256::ecdh::diffie_hellman;
use p256::elliptic_curve::sec1::ToEncodedPoint;
use p256::{PublicKey, SecretKey};

const ALICE: &str = "C88F01F510D9AC3F70A292DAA2316DE544E9AAB8AFE84049C62A9C57862D1433";
const BOB: &str = "C6EF9C5D78AE012A011164ACB397CE2088685D8F06BF9BE0B283AB46476BEE53";

fn unhex(s: &str) -> Vec<u8> {
    (0..s.len()).step_by(2).map(|i| u8::from_str_radix(&s[i..i + 2], 16).unwrap()).collect()
}

fn hex(b: &[u8]) -> String {
    b.iter().map(|x| format!("{:02x}", x)).collect()
}

fn main() {
    // @step keys
    let alice = SecretKey::from_slice(&unhex(ALICE)).unwrap(); // @note The private key is just a number. P-256 is the curve this crate is built for.
    let bob = SecretKey::from_slice(&unhex(BOB)).unwrap();
    let alice_pub = alice.public_key().to_encoded_point(false); // @note The public point: the generator hopped private-key times. false means the long form, 04 then x and y.
    let bob_pub = bob.public_key().to_encoded_point(false);
    println!("alice public x: {}", hex(&alice_pub.as_bytes()[1..33])); // @note The standard way to send a point: 04, then x and y as 32 bytes each, 65 bytes in all.
    println!("bob public x  : {}", hex(&bob_pub.as_bytes()[1..33]));
    // @end

    // @step agree
    let bob_key = PublicKey::from_sec1_bytes(bob_pub.as_bytes()).unwrap(); // @note Loading a public key checks that the point is on the curve, and fails if not.
    let alice_key = PublicKey::from_sec1_bytes(alice_pub.as_bytes()).unwrap();
    let secret_a = diffie_hellman(alice.to_nonzero_scalar(), bob_key.as_affine()); // @note Alice hops Bob's point her private-key times. Only the x coordinate is kept, 32 bytes.
    let secret_b = diffie_hellman(bob.to_nonzero_scalar(), alice_key.as_affine()); // @note Bob does the same with Alice's point and lands on the same place.
    println!("alice secret  : {}", hex(secret_a.raw_secret_bytes()));
    println!("bob secret    : {}", hex(secret_b.raw_secret_bytes()));
    println!("match         : {}", if secret_a.raw_secret_bytes() == secret_b.raw_secret_bytes() { "True" } else { "False" });
    // @end

    // @step validate
    let mut bad = bob_pub.as_bytes().to_vec();
    bad[64] ^= 1; // @note Change the last bit of y. The point no longer lies on the curve.
    if PublicKey::from_sec1_bytes(&bad).is_err() { // @note A good library says no here. Code that skips this check is open to the invalid-curve attack.
        println!("off-curve     : rejected");
    }
    // @end
}
