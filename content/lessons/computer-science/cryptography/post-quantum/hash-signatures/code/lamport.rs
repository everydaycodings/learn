// A Lamport one-time signature with SHA-256, from scratch. This key signs 8 bits so it fits on a page; a real one signs all 256.
use sha2::{Digest, Sha256};
use std::collections::HashMap;

fn sha(b: &[u8]) -> Vec<u8> { Sha256::digest(b).to_vec() } // @note SHA-256 of some bytes, as a list of 32 bytes.
fn hx(b: &[u8]) -> String { b.iter().map(|x| format!("{:02x}", x)).collect() }
fn bit_string(bits: &[usize]) -> String { bits.iter().map(|b| b.to_string()).collect() }
fn word(ok: bool) -> &'static str { if ok { "accepted" } else { "rejected" } }

const SEED: &[u8] = b"learn-hash-signatures"; // @note Every secret comes from this seed, so every language prints the same key. Real keys use fresh random bytes.
const N: usize = 8; // @note The number of digest bits this key can sign.

// @step keygen
fn secret(i: usize, b: usize) -> Vec<u8> {
    sha(&[SEED, &[0, i as u8, b as u8]].concat()) // @note The secret for position i and bit value b: a hash of the seed and where it belongs.
}

struct Key { sk: Vec<[Vec<u8>; 2]>, pk: Vec<[Vec<u8>; 2]> } // @note 8 pairs of secrets: 16 in all, and the hash of each.

fn keygen() -> Key {
    let sk: Vec<[Vec<u8>; 2]> = (0..N).map(|i| [secret(i, 0), secret(i, 1)]).collect();
    let pk = sk.iter().map(|p| [sha(&p[0]), sha(&p[1])]).collect(); // @note The public key is the hash of every secret. Nobody can run a hash backwards to find a secret.
    Key { sk, pk }
}
// @end

fn digest_bits(message: &str) -> Vec<usize> {
    let d = sha(message.as_bytes());
    (0..N).map(|i| ((d[i >> 3] >> (7 - (i & 7))) & 1) as usize).collect() // @note The first 8 bits of the message's SHA-256, first bit first.
}

// @step sign
fn sign(key: &Key, bits: &[usize]) -> Vec<Vec<u8>> {
    bits.iter().enumerate().map(|(i, &b)| key.sk[i][b].clone()).collect() // @note For each bit, reveal the secret that belongs to its value. The other secret of the pair stays hidden.
}
// @end

// @step verify
fn verify(key: &Key, bits: &[usize], sig: &[Vec<u8>]) -> bool {
    if bits.len() != N || sig.len() != N { return false; } // @note A signature of the wrong length is refused before anything else.
    bits.iter().enumerate().all(|(i, &b)| sig[i].len() == 32 && sha(&sig[i]) == key.pk[i][b]) // @note Hash each revealed secret and compare it with the public hash for that bit.
}
// @end

fn grind(wish: &str, known: &[[bool; 2]; N]) -> String {
    for c in 1.. { // @note Try "wish #1", "wish #2", ... until a message's digest uses only secrets the attacker holds.
        let m = format!("{} #{}", wish, c);
        if digest_bits(&m).iter().enumerate().all(|(i, &v)| known[i][v]) { return m; }
    }
    unreachable!()
}

fn main() {
    let key = keygen();
    let message = "PAY BOB 5";
    let bits = digest_bits(message);
    let sig = sign(&key, &bits);
    println!("message    : {}", message);
    println!("digest     : {}", bit_string(&bits));
    println!("key        : pair 0 hashes {} {}", &hx(&key.pk[0][0])[..6], &hx(&key.pk[0][1])[..6]);
    println!("signature  : {} secrets of 32 bytes = {} bytes", sig.len(), sig.len() * 32);
    println!("verify     : {}", word(verify(&key, &bits, &sig)));
    println!("other text : {} (PAY BOB 6)", word(verify(&key, &digest_bits("PAY BOB 6"), &sig)));
    println!("empty sig  : {}", word(verify(&key, &bits, &[])));
    println!("full size  : 256 pairs, signature {} bytes, public key {} bytes", 256 * 32, 2 * 256 * 32);

    // @step leak
    let second = "PAY EVE 500";
    let bits2 = digest_bits(second);
    let sig2 = sign(&key, &bits2); // @note A careless signer uses the same key for a second message.
    let mut has = [[false; 2]; N];
    let mut secrets: HashMap<(usize, usize), Vec<u8>> = HashMap::new();
    for (b, s) in [(&bits, &sig), (&bits2, &sig2)] {
        for (i, &v) in b.iter().enumerate() {
            has[i][v] = true; // @note Everything revealed is now known to anyone who saw the signatures.
            secrets.insert((i, v), s[i].clone());
        }
    }
    let held = has.iter().flatten().filter(|&&x| x).count();
    let signable: u32 = has.iter().map(|p| if p[0] && p[1] { 2 } else { 1 }).product(); // @note A position with both secrets known can sign either bit, so it doubles the digests the attacker can sign.
    println!("second     : {} digest {}", second, bit_string(&bits2));
    println!("known      : {} of {} secrets", held, 2 * N);
    println!("signable   : {} of {} digests", signable, 1 << N);
    let forged_text = grind("PAY MALLORY 500", &has);
    let forged: Vec<Vec<u8>> = digest_bits(&forged_text).iter().enumerate().map(|(i, &v)| secrets[&(i, v)].clone()).collect(); // @note The forged signature is built only from secrets that were already revealed.
    println!("forged     : {} {}", forged_text, word(verify(&key, &digest_bits(&forged_text), &forged)));
    let mut one = [[false; 2]; N];
    for (i, &b) in bits.iter().enumerate() { one[i][b] = true; }
    println!("one signature only : {}", grind("PAY MALLORY 500", &one));
    // @end
}
