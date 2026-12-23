// Read a version 1 tenc box and work out which blocks of a protected range the 'cbcs' pattern encrypts.
const TENC_HEX: &str = "0000003174656e6301000000001901007c745cac571cf7d74128e25c83c9a84e106c0e4b9d27a5f1830be2d4c7a951368f";

fn hex(b: &[u8]) -> String {
    b.iter().map(|x| format!("{x:02x}")).collect()
}

// @step parse
struct Tenc { crypt: u8, skip: u8, protected: u8, iv_size: u8, kid: String, constant: String }

fn parse_tenc(b: &[u8]) -> Result<Tenc, String> { // b is the payload, after the 8-byte box header
    if b.len() < 24 {
        return Err(format!("tenc is {} bytes, needs at least 24", b.len()));
    }
    if b[0] > 1 {
        return Err(format!("tenc version {} is not 0 or 1", b[0]));
    }
    let (crypt, skip) = (b[5] >> 4, b[5] & 15); // @note Version 1 keeps the pattern in one byte: crypt_byte_block in the high 4 bits, skip_byte_block in the low 4 bits. 0x19 is 1 and 9.
    let (protected, iv_size, rest) = (b[6], b[7], &b[24..]);
    if ![0, 8, 16].contains(&iv_size) {
        return Err(format!("per-sample IV size {iv_size} is not 0, 8 or 16"));
    }
    let mut constant = String::new();
    if protected == 1 && iv_size == 0 { // @note No IV per sample: one constant IV for the whole track follows the key ID, with its own size byte.
        if rest.is_empty() {
            return Err("per-sample IV size is 0 but there is no constant IV size".into());
        }
        if rest[0] != 8 && rest[0] != 16 {
            return Err(format!("constant IV size {} is not 8 or 16", rest[0]));
        }
        if rest.len() != 1 + rest[0] as usize {
            return Err(format!("constant IV size is {} but {} IV bytes follow", rest[0], rest.len() - 1));
        }
        constant = hex(&rest[1..]);
    }
    Ok(Tenc { crypt, skip, protected, iv_size, kid: hex(&b[8..24]), constant })
}
// @end

// @step runs
fn runs(size: usize, crypt: usize, skip: usize) -> Result<Vec<(usize, usize)>, String> {
    if crypt == 0 && skip > 0 {
        return Err(format!("pattern {crypt}:{skip} would encrypt nothing"));
    }
    let blocks = size / 16; // @note Only whole 16-byte blocks are encrypted. The partial block at the end, size % 16 bytes, stays clear.
    if skip == 0 { // @note A pattern with no skip, such as 0:0 or 10:0, encrypts every whole block.
        return Ok(if blocks > 0 { vec![(0, blocks * 16)] } else { vec![] });
    }
    Ok((0..blocks).step_by(crypt + skip).map(|b| (b * 16, (b + crypt).min(blocks) * 16)).collect())
}
// @end

// @step show
fn describe(size: usize, crypt: usize, skip: usize, note: &str) {
    let spans: Vec<String> = runs(size, crypt, skip).unwrap().iter().map(|(a, b)| format!("{a}-{b}")).collect();
    let spans = if spans.is_empty() { "nothing".to_string() } else { spans.join(" ") };
    println!("{size} bytes at {crypt}:{skip}{note}: encrypt {spans}, partial block at the end: {} bytes", size % 16);
}

fn main() {
    let tenc: Vec<u8> = (0..TENC_HEX.len()).step_by(2).map(|i| u8::from_str_radix(&TENC_HEX[i..i + 2], 16).unwrap()).collect();
    let payload = &tenc[8..];
    let t = parse_tenc(payload).unwrap();
    println!("tenc version 1, pattern {}:{}, protected {}, per-sample IV size {}", t.crypt, t.skip, t.protected, t.iv_size);
    println!("  key ID {}", t.kid);
    println!("  constant IV {}", t.constant);
    describe(407, t.crypt as usize, t.skip as usize, "");
    describe(176, 2, 3, "");
    describe(165, 0, 0, ", no subsamples");
    describe(21, t.crypt as usize, t.skip as usize, "");
    describe(15, t.crypt as usize, t.skip as usize, "");
    if let Err(e) = runs(100, 0, 9) {
        println!("pattern 0:9: refused: {e}");
    }
    let cases: Vec<(&str, Vec<u8>)> = vec![
        ("no constant IV", payload[..24].to_vec()),
        ("constant IV size 12", [&payload[..24], &[12], &payload[25..37]].concat()),
        ("constant IV cut short", payload[..30].to_vec()),
        ("version 2", [&[2], &payload[1..]].concat()),
    ];
    for (name, bad) in cases {
        if let Err(e) = parse_tenc(&bad) {
            println!("{name}: refused: {e}");
        }
    }
}
// @end
