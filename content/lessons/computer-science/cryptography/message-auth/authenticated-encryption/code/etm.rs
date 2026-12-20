// Encrypt-then-MAC from two parts: AES-128-CTR for secrecy, HMAC-SHA-256 for the seal (RustCrypto).
// Cargo.toml:  aes = "0.8.4"  ctr = "0.9.2"  hmac = "0.12.1"  sha2 = "0.10.8"
use aes::cipher::{KeyIvInit, StreamCipher};
use hmac::{Hmac, Mac};
use sha2::Sha256;

// @step key
const ENC_KEY: [u8; 16] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]; // @note The encryption key. In real code it comes from a key store, and it is random.
const MAC_KEY: &[u8] = b"mac-key-4f9a2c"; // @note A second, separate key for the seal. Never use one key for both jobs.
// @end

fn ctr(data: &[u8], nonce: &[u8; 12]) -> Vec<u8> {
    let mut iv = [0u8; 16];
    iv[..12].copy_from_slice(nonce);
    iv[15] = 1; // @note CTR starts from the 12-byte nonce followed by a 4-byte counter that starts at 1.
    let mut out = data.to_vec();
    ctr::Ctr32BE::<aes::Aes128>::new(&ENC_KEY.into(), &iv.into()).apply_keystream(&mut out); // @note XOR with the keystream. Encrypting and decrypting are the same call.
    out
}

// @step cover
fn mac(header: &[u8], nonce: &[u8; 12], ct: &[u8]) -> Hmac<Sha256> {
    let mut m = Hmac::<Sha256>::new_from_slice(MAC_KEY).unwrap();
    m.update(header);
    m.update(nonce);
    m.update(ct); // @note Everything the receiver will act on: the header, the nonce, the ciphertext and both lengths.
    m.update(&(header.len() as u64).to_be_bytes());
    m.update(&(ct.len() as u64).to_be_bytes());
    m
}
// @end

// @step seal
fn seal(header: &[u8], nonce: &[u8; 12], plaintext: &[u8]) -> (Vec<u8>, Vec<u8>) {
    let ct = ctr(plaintext, nonce); // @note Encrypt first.
    let tag = mac(header, nonce, &ct).finalize().into_bytes().to_vec(); // @note Then seal what was sent, not what was meant. The tag is over the ciphertext.
    (ct, tag)
}
// @end

// @step open
fn open(header: &[u8], nonce: &[u8; 12], ct: &[u8], tag: &[u8]) -> Option<Vec<u8>> {
    mac(header, nonce, ct).verify_slice(tag).ok()?; // @note Check the seal first, with a comparison that takes the same time wherever the two differ.
    Some(ctr(ct, nonce)) // @note Only now is it safe to decrypt. A forged message never reaches the cipher.
}
// @end

fn hex(b: &[u8]) -> String {
    b.iter().map(|x| format!("{:02x}", x)).collect()
}

fn main() {
    let header = b"v1|row=17";
    let nonce: [u8; 12] = [0x20, 0x21, 0x22, 0x23, 0x24, 0x25, 0x26, 0x27, 0x28, 0x29, 0x2a, 0x2b]; // @note Fixed here so the output can be checked. In real code it is fresh for every message.
    let (ct, tag) = seal(header, &nonce, b"PAY 100 TO ALICE");
    println!("header     : {}", String::from_utf8_lossy(header));
    println!("nonce      : {}", hex(&nonce));
    println!("ciphertext : {}", hex(&ct));
    println!("tag        : {}", hex(&tag));
    println!("opened     : {}", String::from_utf8(open(header, &nonce, &ct, &tag).unwrap()).unwrap());

    // @step tamper
    let mut edited = ct.clone();
    edited[0] ^= 1; // @note Flip one bit of the ciphertext.
    if open(header, &nonce, &edited, &tag).is_none() { // @note A flipped bit, and a different header over the same ciphertext. Both are covered by the tag.
        println!("edited ciphertext : rejected");
    }
    if open(b"v1|row=42", &nonce, &ct, &tag).is_none() {
        println!("edited header     : rejected");
    }
    // @end
}
