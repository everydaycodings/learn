// SHA-256 from scratch, following FIPS 180-4. Only the standard library: rustc sha256.rs && ./sha256

// @step constants
const H0: [u32; 8] = [ // @note The eight start values: the first 32 bits of the square roots of the first 8 primes.
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
];
const K: [u32; 64] = [ // @note The 64 round constants: the first 32 bits of the cube roots of the first 64 primes. Nothing hidden up the sleeve.
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];
// @end

fn rotr(x: u32, n: u32) -> u32 {
    (x >> n) | (x << (32 - n)) // @note Rotate right inside 32 bits: the bits that fall off the right come back on the left.
}

// @step pad
fn pad(msg: &[u8]) -> Vec<u8> {
    let zeros = (55usize.wrapping_sub(msg.len())) % 64; // @note Zero bytes so that message + 0x80 + zeros + 8 length bytes is a multiple of 64. wrapping_sub copes with a negative count.
    let mut out = msg.to_vec();
    out.push(0x80); // @note A single 1 bit (0x80), then zeros, then the length.
    out.extend(std::iter::repeat(0u8).take(zeros));
    out.extend_from_slice(&((msg.len() as u64) * 8).to_be_bytes()); // @note The length in BITS, as 8 bytes, biggest first.
    out
}
// @end

// @step schedule
fn schedule(block: &[u8]) -> [u32; 64] {
    let mut w = [0u32; 64];
    for i in 0..16 {
        w[i] = u32::from_be_bytes([block[4 * i], block[4 * i + 1], block[4 * i + 2], block[4 * i + 3]]); // @note The 64 bytes become 16 words of 32 bits, biggest byte first.
    }
    for t in 16..64 {
        let s0 = rotr(w[t - 15], 7) ^ rotr(w[t - 15], 18) ^ (w[t - 15] >> 3); // @note Small sigma 0: two rotations and one shift, XORed.
        let s1 = rotr(w[t - 2], 17) ^ rotr(w[t - 2], 19) ^ (w[t - 2] >> 10); // @note Small sigma 1, on the word two places back.
        w[t] = w[t - 16].wrapping_add(s0).wrapping_add(w[t - 7]).wrapping_add(s1); // @note Each new word mixes four earlier ones. wrapping_add keeps 32 bits.
    }
    w
}
// @end

// @step rounds
fn compress(h: [u32; 8], block: &[u8]) -> [u32; 8] {
    let w = schedule(block);
    let [mut a, mut b, mut c, mut d, mut e, mut f, mut g, mut hh] = h; // @note The eight working variables start as the running value.
    for t in 0..64 {
        let s1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25); // @note Big sigma 1: three rotations of e, XORed.
        let ch = (e & f) ^ (!e & g); // @note Choose: wherever a bit of e is 1 take f, wherever it is 0 take g.
        let t1 = hh.wrapping_add(s1).wrapping_add(ch).wrapping_add(K[t]).wrapping_add(w[t]); // @note T1 adds h, the sigma, the choice, the round constant and the schedule word.
        let s0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22); // @note Big sigma 0: three rotations of a.
        let maj = (a & b) ^ (a & c) ^ (b & c); // @note Majority: each bit is whatever at least two of a, b, c agree on.
        let t2 = s0.wrapping_add(maj);
        hh = g; g = f; f = e; e = d.wrapping_add(t1); d = c; c = b; b = a; a = t1.wrapping_add(t2); // @note Everything slides one place right. Only a and e get new values.
    }
    let v = [a, b, c, d, e, f, g, hh];
    let mut out = h;
    for i in 0..8 {
        out[i] = out[i].wrapping_add(v[i]); // @note Add the result back onto the running value. This is what makes it one-way.
    }
    out
}
// @end

// @step digest
fn sha256(msg: &[u8]) -> String {
    let mut h = H0; // @note The running value starts at the fixed start values.
    for block in pad(msg).chunks(64) {
        h = compress(h, block); // @note One block at a time. The result of one block is the start of the next.
    }
    h.iter().map(|x| format!("{:08x}", x)).collect() // @note Eight words become 32 bytes, shown as 64 hex digits.
}
// @end

fn main() {
    println!("abc : {}", sha256(b"abc"));
    println!("448 : {}", sha256(b"abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq"));
}
