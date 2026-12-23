// Decrypt one 'cbcs' sample: AES-128-CBC on a pattern of blocks, the chain restarting at the constant IV in every subsample.
// Cargo.toml:  openssl = "=0.10.83"
use openssl::symm::{Cipher, Crypter, Mode};

const KEY: [u8; 16] = [0x8a, 0x2f, 0x2a, 0x11, 0x2c, 0x8b, 0x2b, 0xb3, 0x23, 0x50, 0xdf, 0x1d, 0xc6, 0xe9, 0x3a, 0xe1]; // the content key, from the license in a real player
const IV: [u8; 16] = [0x6c, 0x0e, 0x4b, 0x9d, 0x27, 0xa5, 0xf1, 0x83, 0x0b, 0xe2, 0xd4, 0xc7, 0xa9, 0x51, 0x36, 0x8f]; // the constant IV, 16 bytes, from the tenc box
const SUBSAMPLES: [(usize, usize); 2] = [(5, 21), (5, 19)]; // (clear bytes, protected bytes), from senc
const PATTERN: (usize, usize) = (1, 9); // (crypt_byte_block, skip_byte_block), from tenc
const SAMPLE_HEX: &str = "00000016656c3738cd7dce2cbef657d4bcfbf0051b6c6f776c7900000014416bf64328192a760e60925cde3061a71d313073";

// @step runs
fn runs(size: usize, crypt: usize, skip: usize) -> Vec<(usize, usize)> {
    let blocks = size / 16; // @note Only whole 16-byte blocks count. A partial block at the end is never encrypted.
    if skip == 0 {
        return if blocks > 0 { vec![(0, blocks * 16)] } else { vec![] };
    }
    (0..blocks).step_by(crypt + skip).map(|b| (b * 16, (b + crypt).min(blocks) * 16)).collect() // @note Encrypt crypt blocks, step over skip blocks, and repeat. 1 and 9 means block 0, block 10, block 20 and so on.
}
// @end

// @step check
fn check(size: usize, subsamples: &[(usize, usize)], pattern: (usize, usize), iv: &[u8]) -> Result<(), String> {
    if iv.len() != 16 {
        return Err(format!("IV is {} bytes, CBC needs 16", iv.len()));
    }
    if pattern == (0, 0) && !subsamples.is_empty() {
        return Err("pattern 0:0 with subsamples is ambiguous: ffmpeg refuses it and Chromium encrypts every block".into()); // @note Implementations disagree about 0:0 for video, so a reader that refuses it never guesses wrong.
    }
    let total: usize = subsamples.iter().map(|(c, p)| c + p).sum();
    if total != size {
        return Err(format!("subsamples cover {total} bytes, sample is {size} bytes"));
    }
    Ok(())
}
// @end

// @step decrypt
fn decrypt(sample: &[u8], subsamples: &[(usize, usize)], pattern: (usize, usize), iv: &[u8], never_restart: bool) -> Result<Vec<u8>, String> {
    check(sample.len(), subsamples, pattern, iv)?;
    let mut out = sample.to_vec();
    let (mut o, mut prev) = (0, iv.to_vec());
    for &(clear, protected) in subsamples {
        o += clear; // @note The clear bytes are skipped: copied as they are.
        let spans: Vec<(usize, usize)> = runs(protected, pattern.0, pattern.1).iter().map(|&(a, b)| (o + a, o + b)).collect();
        let data: Vec<u8> = spans.iter().flat_map(|&(a, b)| sample[a..b].to_vec()).collect(); // @note The encrypted blocks of this subsample, side by side. The clear blocks between them are left out of the chain.
        if !never_restart {
            prev = iv.to_vec(); // @note The chain starts again at the IV for every subsample. This is the line the mistake leaves out.
        }
        let mut plain = vec![0u8; data.len() + 16];
        let mut c = Crypter::new(Cipher::aes_128_cbc(), Mode::Decrypt, &KEY, Some(&prev)).unwrap();
        c.pad(false);
        let n = c.update(&data, &mut plain).unwrap(); // @note One CBC decryption over all the encrypted blocks of the subsample: each block is chained to the one before it.
        let mut u = 0;
        for &(a, b) in &spans {
            out[a..b].copy_from_slice(&plain[u..u + b - a]);
            u += b - a;
        }
        debug_assert_eq!(n, data.len());
        if !data.is_empty() {
            prev = data[data.len() - 16..].to_vec(); // @note The last ciphertext block is what the next link would be chained to, if the chain went on.
        }
        o += protected;
    }
    Ok(out)
}
// @end

// @step show
fn refused(sample: &[u8], subsamples: &[(usize, usize)], pattern: (usize, usize), iv: &[u8]) -> String {
    match decrypt(sample, subsamples, pattern, iv, false) {
        Ok(_) => "accepted".into(),
        Err(e) => format!("refused: {e}"),
    }
}

fn main() {
    let sample: Vec<u8> = (0..SAMPLE_HEX.len()).step_by(2).map(|i| u8::from_str_radix(&SAMPLE_HEX[i..i + 2], 16).unwrap()).collect();
    let hex = |b: &[u8]| b.iter().map(|x| format!("{x:02x}")).collect::<String>();
    let text = |b: &[u8]| String::from_utf8_lossy(b).to_string();
    let clear = decrypt(&sample, &SUBSAMPLES, PATTERN, &IV, false).unwrap();
    println!("constant IV {}", hex(&IV));
    let mut off = 0;
    for (k, &(c, p)) in SUBSAMPLES.iter().enumerate() {
        let (a, b) = runs(p, PATTERN.0, PATTERN.1)[0];
        println!("subsample {k}: encrypted {}-{}, clear after it {}-{}", off + c + a, off + c + b, off + c + b, off + c + p);
        off += c + p;
    }
    println!("nal 0: {}", text(&clear[5..26]));
    println!("nal 1: {}", text(&clear[31..50]));
    println!("readable without the key: \"{}\" and \"{}\"", text(&sample[21..26]), text(&sample[47..50]));
    println!("chain not restarted, nal 1: {}", hex(&decrypt(&sample, &SUBSAMPLES, PATTERN, &IV, true).unwrap()[31..50]));
    println!("8-byte IV: {}", refused(&sample, &SUBSAMPLES, PATTERN, &IV[..8]));
    println!("pattern 0:0 for video: {}", refused(&sample, &SUBSAMPLES, (0, 0), &IV));
    println!("subsamples add up to 49: {}", refused(&sample, &[(5, 21), (5, 18)], PATTERN, &IV));
    for size in [21usize, 15] {
        let done: usize = runs(size, PATTERN.0, PATTERN.1).iter().map(|(a, b)| b - a).sum();
        println!("protected size {size}: {done} bytes decrypted, {} left clear", size - done);
    }
}
// @end
