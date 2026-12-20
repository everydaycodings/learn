// Hybrid encryption with a toy capsule: Alice locks a file for Bob, who has published one public number.
// The capsule uses the clock of 23 (as in the Diffie-Hellman lesson). The key derivation (HKDF-SHA-256) and the lock (AES-128-GCM) are real.
use aes_gcm::aead::{Aead, KeyInit, Payload};
use aes_gcm::{Aes128Gcm, Nonce};
use hkdf::Hkdf;
use sha2::Sha256;

const P: u64 = 23;
const G: u64 = 5;
const LABEL: &[u8] = b"toy-hybrid v1";
const HEADER: &[u8] = b"keats.txt";
const BOB_SK: u64 = 15; // Bob keeps 15 and publishes 5^15 mod 23 = 19
const BOB_PK: u64 = 19;

fn pow(b: u64, e: u64) -> u64 {
    (0..e).fold(1, |r, _| r * b % P)
}

// @step capsule
fn encap(pk_r: u64, e: u64) -> (u64, u64) {
    (pow(G, e), pow(pk_r, e)) // @note Alice's throwaway number e gives the public enc (5^e) and, with Bob's public number, the shared number. Both come from one e.
}

fn decap(enc: u64, sk: u64) -> Option<u64> {
    if enc < 2 || enc > P - 2 {
        return None; // @note Refuse 0, 1 and 22 (and anything off the clock): they force the shared number to one of two values.
    }
    Some(pow(enc, sk)) // @note Bob raises enc to his private number and gets Alice's number without ever seeing e.
}
// @end

// @step derive
fn derive_key(shared: u64, enc: u64, pk_r: u64) -> [u8; 16] {
    let info = [LABEL, &[enc as u8, pk_r as u8]].concat(); // @note The label says what the key is for. enc and Bob's public number tie the key to this capsule and this recipient.
    let mut key = [0u8; 16]; // @note 16 bytes for AES-128.
    Hkdf::<Sha256>::new(None, &[shared as u8]).expand(&info, &mut key).unwrap(); // @note Never use the shared number itself as a key.
    key
}
// @end

// @step nonce
fn counter_nonce(index: u32, last: bool) -> [u8; 12] {
    let mut n = [0u8; 12];
    n[7..11].copy_from_slice(&index.to_be_bytes()); // @note Seven zero bytes, then the chunk number in four bytes...
    n[11] = last as u8; // @note ...then 1 for the last chunk. A counter is safe here only because the key is new for every package.
    n
}
// @end

// @step seal
fn seal_file(pk_r: u64, e: u64, chunks: &[&[u8]]) -> (u64, Vec<Vec<u8>>, [u8; 16]) {
    let (enc, shared) = encap(pk_r, e);
    let key = derive_key(shared, enc, pk_r);
    let cipher = Aes128Gcm::new(&key.into());
    let sealed = chunks
        .iter()
        .enumerate()
        .map(|(i, c)| {
            let nonce = counter_nonce(i as u32, i == chunks.len() - 1);
            cipher.encrypt(Nonce::from_slice(&nonce), Payload { msg: c, aad: HEADER }).unwrap() // @note The file name is the associated data: checked, not hidden. The last chunk is sealed as the last.
        })
        .collect();
    (enc, sealed, key)
}
// @end

// @step open
fn open_file(sk: u64, pk: u64, enc: u64, sealed: &[Vec<u8>]) -> Option<Vec<u8>> {
    if sealed.is_empty() {
        return None; // @note No chunks at all is a cut-off file too. Without this line it would open as an empty file.
    }
    let key = derive_key(decap(enc, sk)?, enc, pk);
    let cipher = Aes128Gcm::new(&key.into());
    let mut out = Vec::new();
    for (i, blob) in sealed.iter().enumerate() {
        let nonce = counter_nonce(i as u32, i == sealed.len() - 1); // @note Bob treats the chunk he received last as the last one, so a cut-off file fails here.
        out.extend(cipher.decrypt(Nonce::from_slice(&nonce), Payload { msg: blob, aad: HEADER }).ok()?); // @note One bad chunk and nothing is handed back.
    }
    Some(out) // @note Plaintext is released only after every chunk has been checked.
}
// @end

fn hex(b: &[u8]) -> String {
    b.iter().map(|x| format!("{x:02x}")).collect()
}

fn verdict(r: Option<Vec<u8>>, no: &str) -> String {
    if r.is_none() { no.to_string() } else { "accepted".to_string() }
}

fn main() {
    let file = b"Beauty is truth, truth beauty";
    let chunks: Vec<&[u8]> = file.chunks(10).collect();
    let (enc, sealed, key) = seal_file(BOB_PK, 6, &chunks);
    println!("enc={} alice={} bob={}", enc, encap(BOB_PK, 6).1, decap(enc, BOB_SK).unwrap());
    println!("key {}", hex(&key));
    for (i, c) in sealed.iter().enumerate() {
        println!("chunk {} {}", i + 1, hex(c));
    }

    // @step attacks
    println!("opened: {}", String::from_utf8(open_file(BOB_SK, BOB_PK, enc, &sealed).unwrap()).unwrap());
    let mut edited = sealed.clone();
    edited[0][0] ^= 1; // @note One flipped bit in chunk 1.
    println!("edited chunk: {}", verdict(open_file(BOB_SK, BOB_PK, enc, &edited), "rejected"));
    println!("last chunk dropped: {}", verdict(open_file(BOB_SK, BOB_PK, enc, &sealed[..2]), "rejected")); // @note Chunks 1 and 2 are untouched, but chunk 2 was not sealed as the last, so its check fails.
    println!("all chunks dropped: {}", verdict(open_file(BOB_SK, BOB_PK, enc, &[]), "rejected"));
    let swapped = vec![sealed[1].clone(), sealed[0].clone(), sealed[2].clone()];
    println!("chunks swapped: {}", verdict(open_file(BOB_SK, BOB_PK, enc, &swapped), "rejected")); // @note The chunk number is in every nonce, so order matters.
    println!("enc 31 (not 8): {}", verdict(open_file(BOB_SK, BOB_PK, 31, &sealed), "refused")); // @note 31 is 8 on the clock, but it is not a value Bob accepts.
    println!("wrong recipient: {}", verdict(open_file(7, pow(G, 7), enc, &sealed), "rejected")); // @note Carol (private 7, public 17) cannot open a package made for Bob.
    // @end
}
