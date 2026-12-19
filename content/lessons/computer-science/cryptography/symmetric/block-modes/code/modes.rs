// ECB, CBC and CTR written by hand on top of ONE AES block call.
// Cargo.toml:  aes = "0.8.4"
use aes::cipher::{generic_array::GenericArray, BlockEncrypt, KeyInit};
use aes::Aes128;

const KEY: [u8; 16] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15];
const IV: [u8; 16] = [16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31];
const NONCE: [u8; 12] = [32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43];
const TEXT: &[u8; 48] = b"PAY 100 TO ALICEPAY 100 TO ALICEPAY 900 TO MALLO"; // three blocks

// @step block
fn block(aes: &Aes128, b: [u8; 16]) -> [u8; 16] {
    let mut g = GenericArray::from(b);
    aes.encrypt_block(&mut g); // @note One 16-byte block, in place. The crate does the rounds, we do the mode.
    g.into()
}
// @end

fn xor(a: &[u8], b: &[u8]) -> Vec<u8> {
    a.iter().zip(b).map(|(x, y)| x ^ y).collect() // @note zip stops at the shorter input, which is what the last partial CTR block needs.
}

// @step ecb
fn ecb(aes: &Aes128, data: &[u8]) -> Vec<u8> {
    data.chunks(16).flat_map(|b| block(aes, b.try_into().unwrap())).collect() // @note Every block is encrypted alone, so equal plaintext blocks give equal ciphertext blocks.
}
// @end

// @step cbc
fn cbc(aes: &Aes128, data: &[u8], iv: [u8; 16]) -> Vec<u8> {
    let (mut out, mut prev) = (Vec::new(), iv);
    for b in data.chunks(16) {
        prev = block(aes, xor(b, &prev).try_into().unwrap()); // @note Mix in the previous ciphertext block first. This chaining hides repeats.
        out.extend_from_slice(&prev);
    }
    out // @note Whole blocks only. Real data needs padding (PKCS#7), and CBC alone does not detect tampering.
}
// @end

// @step ctr
fn ctr(aes: &Aes128, data: &[u8], nonce: [u8; 12]) -> Vec<u8> {
    let mut out = Vec::new();
    for (i, b) in data.chunks(16).enumerate() {
        let mut counter = [0u8; 16];
        counter[..12].copy_from_slice(&nonce); // @note 12-byte nonce plus a 32-bit counter. The counter starts at 1.
        counter[12..].copy_from_slice(&(i as u32 + 1).to_be_bytes());
        out.extend(xor(b, &block(aes, counter))); // @note We encrypt the counter, not the data, and XOR the result in. No padding, any length.
    }
    out
}
// @end

fn hex(b: &[u8]) -> String {
    b.iter().map(|x| format!("{x:02x}")).collect()
}

fn main() {
    // @step main
    let aes = Aes128::new(&KEY.into());
    println!("ecb {}", hex(&ecb(&aes, TEXT))); // @note The first two 16-byte groups are identical, because the first two plaintext blocks are.
    println!("cbc {}", hex(&cbc(&aes, TEXT, IV)));
    println!("ctr {}", hex(&ctr(&aes, TEXT, NONCE)));
    // @end
}
