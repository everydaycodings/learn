// Recompute the hash of the first Bitcoin block (block 0, the "genesis block") from its 80-byte header.
// Layout: https://developer.bitcoin.org/reference/block_chain.html#block-headers (hashes in internal byte order, other numbers little-endian).
// Values: https://blockstream.info/api/block/000000000019d6689c085ae165831e934ff763ae46a2a6c172b3f1b60a8ce26f
// Cargo.toml: sha2 = "=0.10.8", hex = "=0.4.3"
use sha2::{Digest, Sha256};

const VERSION: u32 = 1;
const PREV: &str = "0000000000000000000000000000000000000000000000000000000000000000";
const MERKLE_ROOT: &str = "4a5e1e4baab89f3a32518a88c31bc87f618f76673e2cc77ab2127b7afdeda33b";
const TIME: u32 = 1231006505; // seconds since 1 January 1970, UTC
const BITS: u32 = 0x1D00FFFF; // the target, in Bitcoin's short notation
const NONCE: u32 = 2083236893;
const PUBLISHED: &str = "000000000019d6689c085ae165831e934ff763ae46a2a6c172b3f1b60a8ce26f";

// @step header
fn reversed(h: &str) -> Vec<u8> {
    let mut b = hex::decode(h).unwrap();
    b.reverse();
    b // @note The two hashes are stored with their bytes in reverse order compared with how people write them.
}

fn header_bytes(version: u32, prev: &str, root: &str, time: u32, bits: u32, nonce: u32, reverse_root: bool) -> Vec<u8> {
    let mut out = version.to_le_bytes().to_vec(); // @note Four bytes, the least significant first.
    out.extend(reversed(prev));
    out.extend(if reverse_root { reversed(root) } else { hex::decode(root).unwrap() });
    out.extend(time.to_le_bytes());
    out.extend(bits.to_le_bytes());
    out.extend(nonce.to_le_bytes());
    out
}
// @end

// @step hash
fn double_sha(b: &[u8]) -> Vec<u8> {
    Sha256::digest(Sha256::digest(b)).to_vec() // @note SHA-256 applied to the SHA-256 of the header.
}

fn block_id(header: &[u8]) -> String {
    let mut d = double_sha(header);
    d.reverse(); // @note The digest is shown with its bytes reversed. That is why a valid hash starts with zeros when written out.
    hex::encode(d)
}
// @end

// @step target
fn target_hex(bits: u32) -> String {
    let (exponent, mantissa) = (bits >> 24, bits & 0xFFFFFF);
    let s = format!("{:06x}{}", mantissa, "00".repeat(exponent as usize - 3)); // @note The mantissa, then exponent - 3 zero bytes: 0x1d00ffff means ffff followed by 26 zero bytes.
    format!("{}{}", "0".repeat(64 - s.len()), s)
}

fn zero_bits(h: &str) -> u32 {
    let mut n = 0;
    for b in hex::decode(h).unwrap() {
        n += b.leading_zeros();
        if b != 0 {
            break;
        }
    }
    n
}
// @end

// @step run
fn yes(b: bool) -> &'static str {
    if b { "yes" } else { "no" }
}

fn main() {
    let header = header_bytes(VERSION, PREV, MERKLE_ROOT, TIME, BITS, NONCE, true);
    let ours = block_id(&header);
    let target = target_hex(BITS);
    println!("header bytes        : {}", header.len());
    println!("header (hex)        : {}", hex::encode(&header));
    println!("SHA-256 twice, raw  : {}", hex::encode(double_sha(&header)));
    println!("reversed (as shown) : {}", ours);
    println!("published hash      : {}", PUBLISHED);
    println!("matches published   : {}", yes(ours == PUBLISHED));
    println!("target from bits    : {}", target);
    println!("hash at most target : {}", yes(ours <= target));
    println!("leading zero bits   : {}", zero_bits(&ours));
    let other = block_id(&header_bytes(VERSION, PREV, MERKLE_ROOT, TIME, BITS, NONCE + 1, true));
    println!("nonce plus one      : {} matches: {} meets target: {}", &other[..12], yes(other == PUBLISHED), yes(other <= target));
    let wrong = block_id(&header_bytes(VERSION, PREV, MERKLE_ROOT, TIME, BITS, NONCE, false));
    println!("root not reversed   : {} matches: {}", &wrong[..12], yes(wrong == PUBLISHED));
}
// @end
