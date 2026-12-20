// Hash a file in chunks with the sha2 crate, then compare the result safely.
// Cargo.toml: sha2 = "=0.10.8", subtle = "=2.6.1"
use sha2::{Digest, Sha256};
use std::io::{Read, Write};
use subtle::ConstantTimeEq;

fn main() {
    // @step write
    let path = std::env::temp_dir().join(format!("download-{}.bin", std::process::id())); // @note A stand-in for a file you downloaded.
    std::fs::File::create(&path).unwrap().write_all(b"abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq").unwrap(); // @note 56 bytes, the NIST two-block example.
    // @end

    // @step stream
    let mut h = Sha256::new(); // @note A hashing object that keeps the running value inside it.
    let mut f = std::fs::File::open(&path).unwrap();
    let mut buf = [0u8; 4]; // @note Four bytes at a time so the loop shows. Real code reads 64 KiB or more.
    let mut chunks = 0;
    loop {
        let n = f.read(&mut buf).unwrap();
        if n == 0 {
            break;
        }
        h.update(&buf[..n]); // @note Feed one piece. The file is never held in memory all at once.
        chunks += 1;
    }
    let digest = format!("{:x}", h.finalize()); // @note The final padding is added here, once, and the 32 bytes come out as 64 hex digits.
    println!("sha256 : {}", digest);
    println!("chunks : {}", chunks);
    // @end

    // @step compare
    let published = "248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1"; // @note What the download page says the hash should be.
    let altered = format!("0{}", &published[1..]); // @note The same text with its first digit changed, as if the file were damaged.
    let same = |a: &str, b: &str| -> bool { a.as_bytes().ct_eq(b.as_bytes()).into() }; // @note ct_eq takes the same time wherever the texts differ.
    println!("match   : {}", same(&digest, published));
    println!("altered : {}", same(&digest, &altered)); // @note A single changed digit is enough to fail.
    // @end
    std::fs::remove_file(path).ok();
}
