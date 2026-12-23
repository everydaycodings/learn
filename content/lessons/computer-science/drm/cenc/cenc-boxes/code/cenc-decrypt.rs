// Decrypt one 'cenc' sample: AES-128 counter mode, with the counter running on across the sample's protected ranges.
// Cargo.toml:  openssl = "=0.10.83"
use openssl::symm::{Cipher, Crypter, Mode};

const KEY: [u8; 16] = [0x8a, 0x2f, 0x2a, 0x11, 0x2c, 0x8b, 0x2b, 0xb3, 0x23, 0x50, 0xdf, 0x1d, 0xc6, 0xe9, 0x3a, 0xe1]; // the content key, from the license in a real player
const IV: [u8; 8] = [0x9f, 0x3b, 0x7a, 0x1c, 0x52, 0xd0, 0xe4, 0x68]; // 8 bytes, from this sample's entry in senc
const SUBSAMPLES: [(usize, usize); 2] = [(5, 21), (5, 19)]; // (clear bytes, protected bytes), from the same entry
const SAMPLE_HEX: &str = "0000001665a7c00401097b20ae4a92f8906549b7007e71dab6190000001441ad89eedef6c6e8aea1a2a868b6f7da09fdca50";

// @step counter
fn counter_block(iv: &[u8]) -> Vec<u8> {
    [iv, &[0u8; 8]].concat() // @note The IV fills the first 8 bytes. The last 8 are the block counter, which starts at 0 for every sample.
}
// @end

fn new_stream() -> Crypter {
    Crypter::new(Cipher::aes_128_ctr(), Mode::Encrypt, &KEY, Some(&counter_block(&IV))).unwrap() // @note CTR mode: encrypting and decrypting are the same XOR with the keystream.
}

// @step decrypt
fn decrypt(sample: &[u8], restart: bool) -> Vec<u8> {
    let mut stream = new_stream();
    let mut out = sample.to_vec();
    let mut o = 0;
    for (clear, protected) in SUBSAMPLES {
        o += clear; // @note Clear bytes are skipped: copied as they are, and they use up no keystream.
        if restart {
            stream = new_stream(); // @note The mistake: starting the counter over inside one sample.
        }
        let mut buf = vec![0u8; protected + 16];
        let n = stream.update(&sample[o..o + protected], &mut buf).unwrap();
        out[o..o + n].copy_from_slice(&buf[..n]);
        o += protected;
    }
    out
}
// @end

// @step show
fn main() {
    let sample: Vec<u8> = (0..SAMPLE_HEX.len()).step_by(2).map(|i| u8::from_str_radix(&SAMPLE_HEX[i..i + 2], 16).unwrap()).collect();
    let hex = |b: &[u8]| b.iter().map(|x| format!("{x:02x}")).collect::<String>();
    println!("counter block {}", hex(&counter_block(&IV)));
    let mut before = 0;
    for (k, (_, protected)) in SUBSAMPLES.iter().enumerate() {
        println!("subsample {k}: keystream starts at block {}, byte {}", before / 16, before % 16); // @note Bytes before it count straight through, so it starts mid-block when they are not a multiple of 16.
        before += protected;
    }
    let (good, wrong) = (decrypt(&sample, false), decrypt(&sample, true));
    let mut o = 0;
    for (k, (clear, protected)) in SUBSAMPLES.iter().enumerate() {
        println!("nal {k}: {}", String::from_utf8_lossy(&good[o + clear..o + clear + protected]));
        o += clear + protected;
    }
    println!("restarted counter, nal 1: {}", hex(&wrong[o - SUBSAMPLES[1].1..]));
}
// @end
