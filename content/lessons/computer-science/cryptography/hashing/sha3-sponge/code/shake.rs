// SHA-3 and SHAKE with the RustCrypto `sha3` crate (pin it: sha3 = "=0.10.8"). Run with cargo.
use sha3::digest::{ExtendableOutput, Update, XofReader};
use sha3::{Digest, Shake128, Sha3_256};

fn hex(b: &[u8]) -> String {
    b.iter().map(|x| format!("{:02x}", x)).collect()
}

fn shake128(data: &[u8], len: usize) -> Vec<u8> {
    let mut h = Shake128::default();
    h.update(data);
    let mut out = vec![0u8; len]; // @note SHAKE128 lets you ask for any length: you choose the size of this buffer.
    h.finalize_xof().read(&mut out);
    out
}

// @step join
fn tag(parts: &[&[u8]], prefix: bool) -> Vec<u8> {
    let mut data = Vec::new();
    for p in parts {
        if prefix {
            data.push(p.len() as u8); // @note With prefix: each part is stored with its length first, so the boundaries count.
        }
        data.extend_from_slice(p);
    }
    shake128(&data, 16)
}
// @end

fn main() {
    // @step fixed
    println!("sha3-256 abc : {}", hex(&Sha3_256::digest(b"abc"))); // @note A fixed-size hash: always 32 bytes.
    // @end

    // @step xof
    let long = shake128(b"abc", 32);
    let short = shake128(b"abc", 16); // @note The same input, 16 bytes.
    println!("shake128 32  : {}", hex(&long));
    println!("shake128 16  : {}", hex(&short));
    println!("prefix       : {}", if long.starts_with(&short) { "yes" } else { "no" }); // @note The short output is the start of the long one. Ask for 16 and 32 bytes and the first 16 are identical, so never treat them as two separate keys.
    // @end

    let same = |s: bool| if s { "same" } else { "different" };
    println!("ab|c, a|bc joined  : {}", same(tag(&[b"ab", b"c"], false) == tag(&[b"a", b"bc"], false))); // @note Plain joining: ab+c and a+bc are the same bytes, so the same tag. An attacker can move the boundary.
    println!("with lengths       : {}", same(tag(&[b"ab", b"c"], true) == tag(&[b"a", b"bc"], true))); // @note With lengths the two inputs differ. SP 800-185 standardises this idea as TupleHash.
}
