// Encrypt with AES-256-GCM first, then hide the sealed bytes in a picture. Crate: aes-gcm
use aes_gcm::aead::{Aead, KeyInit, Payload};
use aes_gcm::{Aes256Gcm, Key, Nonce};

const W: i32 = 48;
const H: i32 = 32;

fn demo_key() -> [u8; 32] { std::array::from_fn(|i| i as u8) } // @note A fixed demo key, so the output is the same every run. A real key is random, secret and never in source code.
fn demo_nonce() -> [u8; 12] { std::array::from_fn(|i| 0xa0 + i as u8) } // @note A fixed demo nonce for the same reason. A real one is fresh for every message.

fn lcg(s: u32) -> u32 { s.wrapping_mul(1664525).wrapping_add(1013904223) }

fn make_picture() -> Vec<i32> { // the same picture as the previous listing
    let mut px = Vec::new();
    let mut s: u32 = 12345;
    for y in 0..H {
        for x in 0..W {
            s = lcg(s);
            let n = ((s >> 24) & 3) as i32;
            let (mut r, mut g, mut b) = (70 + 3 * y, 120 + 2 * y, 200 + y);
            if (x - 36) * (x - 36) + (y - 8) * (y - 8) <= 25 { (r, g, b) = (240, 200, 70); }
            let tri = ((x * 2) % 16 - 8).abs();
            if y >= 20 + (tri >> 1) { (r, g, b) = (50 + 2 * y - 40, 120 + (tri << 2), 60); }
            px.extend([r + n, g + n, b + n]);
        }
    }
    px
}

fn stream(data: &[u8]) -> Vec<i32> {
    let head = [(data.len() >> 8) as u8, (data.len() & 255) as u8];
    head.iter().chain(data).flat_map(|b| (0..8).map(move |i| ((b >> (7 - i)) & 1) as i32)).collect()
}

fn hide(px: &[i32], data: &[u8]) -> Vec<i32> {
    let mut out = px.to_vec();
    for (i, bit) in stream(data).iter().enumerate() { out[i] = (out[i] & !1) | bit; }
    out
}

fn reveal(px: &[i32]) -> Vec<u8> {
    let n = px[..16].iter().fold(0usize, |a, v| a * 2 + (v & 1) as usize);
    if 16 + n * 8 > px.len() { return Vec::new(); }
    px[16..16 + n * 8].chunks(8).map(|c| c.iter().fold(0u8, |a, v| a * 2 + (v & 1) as u8)).collect()
}

// @step seal
fn aad_of(px: &[i32]) -> Vec<u8> {
    let mut aad = vec![W as u8, H as u8];
    aad.extend(px.iter().map(|v| (v & 254) as u8)); // @note Everything about the picture except its lowest bits. Hiding never changes these, so sender and reader get the same bytes.
    aad
}

fn seal(px: &[i32], message: &str) -> Vec<u8> {
    let cipher = Aes256Gcm::new(Key::<Aes256Gcm>::from_slice(&demo_key())); // @note AES-256-GCM from the aes-gcm crate.
    let aad = aad_of(px); // @note The picture's upper bits are authenticated: the tag fails if they change.
    let ct = cipher.encrypt(Nonce::from_slice(&demo_nonce()), Payload { msg: message.as_bytes(), aad: &aad }).unwrap(); // @note Encrypt first. The crate returns ciphertext with the 16-byte tag attached.
    [demo_nonce().to_vec(), ct].concat() // @note The result is nonce, then ciphertext, then tag.
}
// @end

// @step open
fn open_sealed(px: &[i32]) -> Option<String> {
    let blob = reveal(px); // @note Find the bytes in the lowest bits, exactly as before.
    if blob.len() < 28 { return None; } // @note Too short to hold a nonce and a tag.
    let cipher = Aes256Gcm::new(Key::<Aes256Gcm>::from_slice(&demo_key()));
    let aad = aad_of(px);
    let plain = cipher.decrypt(Nonce::from_slice(&blob[..12]), Payload { msg: &blob[12..], aad: &aad }).ok()?; // @note The tag is checked before any plaintext comes out. A failure is None: nothing at all is handed back.
    String::from_utf8(plain).ok()
}
// @end

fn verdict(px: &[i32]) -> String {
    match open_sealed(px) { Some(m) => format!("accepted: {m}"), None => "rejected".to_string() }
}

fn with_change(px: &[i32], i: usize, delta: i32) -> Vec<i32> {
    let mut out = px.to_vec();
    out[i] ^= delta;
    out
}

fn main() {
    let cover = make_picture();
    let blob = seal(&cover, "MEET AT 6");

    // @step hide
    let stego = hide(&cover, &blob); // @note The hidden bytes now look like random noise, because that is what ciphertext is.
    // @end
    let used = stream(&blob).len();
    let changed = cover.iter().zip(&stego).filter(|(a, b)| a != b).count();
    let hex: String = blob.iter().map(|b| format!("{b:02x}")).collect();
    println!("sealed   : {} bytes, {}", blob.len(), hex);
    println!("hidden   : {used} bits, {changed} values changed");
    println!("opened   : {}", open_sealed(&stego).unwrap());

    // @step attack
    println!("one hidden bit flipped         : {}", verdict(&with_change(&stego, 40, 1))); // @note Changes the ciphertext, so the tag fails.
    println!("one upper bit changed elsewhere: {}", verdict(&with_change(&stego, used + 100, 2))); // @note Not a hidden bit at all, but the tag covers the picture, so it fails too.
    println!("whole picture brightened by 1  : {}", verdict(&stego.iter().map(|v| v + 1).collect::<Vec<_>>())); // @note Every lowest bit flips, so the message is damaged.
    println!("unused lowest bit flipped      : {}", verdict(&with_change(&stego, used + 100, 1))); // @note Past the end of the message there is nothing to protect, so this is not noticed.
    // @end
}
