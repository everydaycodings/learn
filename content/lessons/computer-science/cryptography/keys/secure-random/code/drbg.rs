// HMAC-DRBG with SHA-256, as in NIST SP 800-90A section 10.1.2, using the hmac and sha2 crates. For learning only: never use it as your random source.
use hmac::{Hmac, Mac};
use sha2::Sha256;

fn mac(key: &[u8], parts: &[&[u8]]) -> Vec<u8> {
    let mut m = Hmac::<Sha256>::new_from_slice(key).unwrap();
    for p in parts {
        m.update(p);
    }
    m.finalize().into_bytes().to_vec()
}

fn from_hex(s: &str) -> Vec<u8> {
    (0..s.len()).step_by(2).map(|i| u8::from_str_radix(&s[i..i + 2], 16).unwrap()).collect()
}
fn to_hex(b: &[u8]) -> String {
    b.iter().map(|x| format!("{:02x}", x)).collect()
}

struct HmacDrbg {
    k: Vec<u8>,
    v: Vec<u8>,
}

impl HmacDrbg {
    // @step update
    fn update(&mut self, data: &[u8]) {
        self.k = mac(&self.k, &[&self.v, &[0x00], data]); // @note Mix the data into the key. With no data, this still replaces the key.
        self.v = mac(&self.k, &[&self.v]); // @note The value V is the part that gets turned into output.
        if !data.is_empty() { // @note With data, the standard runs the same two lines again with a 01 byte.
            self.k = mac(&self.k, &[&self.v, &[0x01], data]);
            self.v = mac(&self.k, &[&self.v]);
        }
    }
    // @end

    // @step instantiate
    fn new(entropy: &[u8], nonce: &[u8], personal: &[u8]) -> Self {
        let mut d = HmacDrbg { k: vec![0x00; 32], v: vec![0x01; 32] }; // @note K starts as 32 zero bytes and V as 32 bytes of 01.
        d.update(&[entropy, nonce, personal].concat()); // @note The secret seed is mixed in. From now on, the state depends on it.
        d
    }
    // @end

    // @step generate
    fn generate(&mut self, n: usize) -> Vec<u8> {
        let mut out = Vec::new();
        while out.len() < n { // @note Each block of output is one HMAC of the last block.
            self.v = mac(&self.k, &[&self.v]);
            out.extend_from_slice(&self.v);
        }
        self.update(&[]); // @note Replace K and V before returning, so the state that made this output is gone.
        out.truncate(n);
        out
    }
    // @end

    // @step reseed
    #[allow(dead_code)]
    fn reseed(&mut self, entropy: &[u8]) {
        self.update(entropy); // @note Fresh entropy goes through the same update, so a state that leaked is repaired.
    }
    // @end
}

fn main() {
    // @step demo
    let entropy = from_hex("ca851911349384bffe89de1cbdc46e6831e44d34a4fb935ee285dd14b71a7488"); // @note The first test vector of NIST's HMAC_DRBG file for SHA-256, with no reseed.
    let nonce = from_hex("659ba96c601dc69fc902940805ec0ca8");
    let expected = from_hex("e528e9abf2dece54d47c7e75e5fe302149f817ea9fb4bee6f4199697d04d5b89d54fbb978a15b5c443c9ec21036d2460b6f73ebad0dc2aba6e624abf07745bc107694bb7547bb0995f70de25d6b29e2d3011bb19d27676c07162c8b5ccde0668961df86803482cb37ed6d5c0bb8d50cf1f50d476aa0458bdaba806f48be9dcb8");
    let mut d = HmacDrbg::new(&entropy, &nonce, &[]);
    d.generate(128); // @note The test lists only the output of the second call.
    let key_before = d.k.clone();
    let second = d.generate(128);
    println!("cavp count 0 : {}", if second == expected { "ok" } else { "WRONG" });
    println!("second output: {} ...", to_hex(&second[..8]));
    println!("key replaced : {}", if d.k != key_before { "yes" } else { "no" });
    let a = HmacDrbg::new(&entropy, &nonce, &[]).generate(32);
    let b = HmacDrbg::new(&entropy, &nonce, &[]).generate(32);
    let mut flipped = entropy.clone();
    flipped[0] ^= 1; // @note The same seed with one bit flipped.
    let c = HmacDrbg::new(&flipped, &nonce, &[]).generate(32);
    println!("same seed    : {}", if a == b { "same output" } else { "different output" });
    println!("one bit off  : {}", if a == c { "same output" } else { "different output" });
    // @end
}
