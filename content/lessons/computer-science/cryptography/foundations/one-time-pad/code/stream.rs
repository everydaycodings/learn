// A short key stretched into a long keystream, with a tag that catches changes: AES-256-GCM from the aes-gcm crate.
// Cargo.toml:  aes-gcm = "=0.10.3"
use aes_gcm::aead::{Aead, KeyInit};
use aes_gcm::{Aes256Gcm, Nonce};

// @step setup
struct Sender {
    gcm: Aes256Gcm,
    prefix: u32, // @note Four bytes that name this sender, so two senders sharing a key never build the same nonce.
    counter: u64,
}

impl Sender {
    fn nonce(&mut self) -> [u8; 12] {
        let mut n = [0u8; 12];
        n[..4].copy_from_slice(&self.prefix.to_be_bytes()); // @note 12 bytes: sender, then a counter that only goes up.
        n[4..].copy_from_slice(&self.counter.to_be_bytes());
        self.counter += 1; // @note Moves on before anything is sent. This counter lives in memory, so a restart would begin again at 0: real code saves the new value to disk before using the nonce.
        n
    }

    fn seal(&mut self, message: &[u8]) -> ([u8; 12], Vec<u8>) {
        let n = self.nonce();
        let sealed = self.gcm.encrypt(Nonce::from_slice(&n), message).unwrap();
        (n, sealed)
    }
}
// @end

fn xor_n(a: &[u8], b: &[u8]) -> Vec<u8> {
    a.iter().zip(b).map(|(x, y)| x ^ y).collect()
}

fn hex(b: &[u8]) -> String {
    b.iter().map(|x| format!("{x:02x}")).collect()
}

fn main() {
    // The example key: 32 fixed bytes so every run prints the same numbers. A real key comes from the operating system's random source.
    let key: Vec<u8> = (0..32).collect(); // @note 32 bytes. This one short key covers a message of any length. A one-time pad would need a key as long as the message.
    let gcm = Aes256Gcm::new_from_slice(&key).unwrap();
    let mut sender = Sender { gcm: gcm.clone(), prefix: 1, counter: 0 };

    // @step long
    let long_message: Vec<u8> = "ATTACK AT DAWN. ".repeat(63).bytes().take(1000).collect();
    let (nonce1, sealed) = sender.seal(&long_message);
    println!("key bytes      : {}", key.len());
    println!("message bytes  : {}", long_message.len());
    println!("ciphertext+tag : {}", sealed.len()); // @note The ciphertext is as long as the message, plus a 16-byte tag.
    println!("opened intact  : {}", gcm.decrypt(Nonce::from_slice(&nonce1), sealed.as_slice()).unwrap() == long_message);
    // @end

    // @step tamper
    let mut forged = sealed.clone();
    forged[0] ^= 1; // @note Flip one bit. With a bare one-time pad this would quietly change the message.
    if gcm.decrypt(Nonce::from_slice(&nonce1), forged.as_slice()).is_err() { // @note The tag no longer matches, so nothing is returned.
        println!("tampered       : rejected");
    }
    // @end

    // @step nonce
    let nonce2 = sender.nonce();
    println!("nonce 1        : {}", hex(&nonce1));
    println!("nonce 2        : {}", hex(&nonce2)); // @note Never twice under one key: the counter moves on every message.
    // @end

    // @step reuse
    // The mistake. Two messages sealed under the same key and the same nonce, like a pad used twice.
    let (m1, m2) = (b"ATTACK THE NORTH BRIDGE AT DAWN".to_vec(), b"HOLD THE RIVER ROAD UNTIL NOON!".to_vec());
    let (bad, fresh) = (sender.nonce(), sender.nonce());
    let c1 = gcm.encrypt(Nonce::from_slice(&bad), m1.as_slice()).unwrap();
    let c2 = gcm.encrypt(Nonce::from_slice(&bad), m2.as_slice()).unwrap();
    let x = xor_n(&c1, &c2)[..m1.len()].to_vec(); // @note Same key and nonce, same keystream: it cancels, as the pad did.
    println!("same nonce, c1 xor c2 = m1 xor m2 : {}", x == xor_n(&m1, &m2));
    println!("attacker knows m1, reads m2       : {}", String::from_utf8_lossy(&xor_n(&x, &m1)));
    let c3 = gcm.encrypt(Nonce::from_slice(&fresh), m2.as_slice()).unwrap(); // @note A fresh nonce gives a fresh keystream.
    let y = xor_n(&c1, &c3)[..m1.len()].to_vec();
    println!("fresh nonce, attacker reads m2    : {}", xor_n(&y, &m1) == m2);
    // @end
}
