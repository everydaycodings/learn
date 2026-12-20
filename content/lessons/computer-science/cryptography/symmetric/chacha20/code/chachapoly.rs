// ChaCha20-Poly1305 with the `chacha20poly1305` crate (RustCrypto), pinned to =0.10.1 in Cargo.toml.
use chacha20poly1305::aead::{Aead, KeyInit, Payload};
use chacha20poly1305::{ChaCha20Poly1305, Key, Nonce};

fn hex(b: &[u8]) -> String {
    b.iter().map(|x| format!("{:02x}", x)).collect()
}
fn unhex(s: &str) -> Vec<u8> {
    (0..s.len() / 2).map(|i| u8::from_str_radix(&s[2 * i..2 * i + 2], 16).unwrap()).collect()
}

fn main() {
    // @step setup
    // The test values from RFC 8439 section 2.8.2, so the output can be compared with the standard.
    // In a real program the key comes from ChaCha20Poly1305::generate_key(&mut OsRng) and every message gets 12 fresh random bytes.
    let key_bytes: Vec<u8> = (0x80u8..0xa0).collect(); // @note 32 bytes. The only secret in the program.
    let nonce_bytes = unhex("070000004041424344454647"); // @note 12 bytes. Not secret, but it must never repeat under one key.
    let aad = unhex("50515253c0c1c2c3c4c5c6c7"); // @note Associated data: sent in the clear but protected by the tag.
    let message = b"Ladies and Gentlemen of the class of '99: If I could offer you only one tip for the future, sunscreen would be it.";
    let aead = ChaCha20Poly1305::new(Key::from_slice(&key_bytes)); // @note Wraps the key in a ready-to-use object.
    let nonce = Nonce::from_slice(&nonce_bytes);
    // @end

    // @step seal
    let sealed = aead.encrypt(nonce, Payload { msg: message, aad: &aad }).unwrap(); // @note Returns the ciphertext with the 16-byte tag stuck on the end.
    println!("ciphertext: {}", hex(&sealed[..sealed.len() - 16]));
    println!("tag: {}", hex(&sealed[sealed.len() - 16..])); // @note Poly1305 over the associated data and the ciphertext. RFC 8439 gives 1ae10b59...0691 for this input.
    // @end

    // @step open
    let opened = aead.decrypt(nonce, Payload { msg: &sealed, aad: &aad }).unwrap(); // @note Checks the tag first, and only then returns the message.
    println!("opened: {}", String::from_utf8(opened).unwrap());
    // @end

    // @step tamper
    let mut forged = sealed.clone();
    forged[0] ^= 1; // @note Flip one bit of the ciphertext.
    if aead.decrypt(nonce, Payload { msg: &forged, aad: &aad }).is_err() { // @note Any change to ciphertext, tag, nonce or associated data ends up here.
        println!("tampered: rejected");
    }
    if aead.decrypt(nonce, Payload { msg: &sealed, aad: b"other" }).is_err() {
        println!("wrong associated data: rejected");
    }
    // @end

    // @step reuse
    // The mistake. Two different messages sealed under the same key and the same nonce.
    let (p1, p2) = (b"meet me at the bridge at nine", b"the vault opens at midnight!!");
    let c1 = aead.encrypt(nonce, &p1[..]).unwrap(); // @note Same key, same nonce: the same keystream is XORed into both messages.
    let c2 = aead.encrypt(nonce, &p2[..]).unwrap();
    let x: Vec<u8> = c1.iter().zip(c2.iter()).take(29).map(|(a, b)| a ^ b).collect(); // @note The keystream cancels. What is left is the first message XOR the second.
    let same = x.iter().enumerate().all(|(i, v)| *v == p1[i] ^ p2[i]);
    println!("xor of ciphertexts equals xor of messages: {}", same);
    let second: Vec<u8> = x.iter().zip(p1.iter()).map(|(a, b)| a ^ b).collect(); // @note Anyone who guesses or knows one message reads the other.
    println!("second message from the first: {}", String::from_utf8(second).unwrap());
    // @end
}
