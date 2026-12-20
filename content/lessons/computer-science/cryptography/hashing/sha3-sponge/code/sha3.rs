// SHA3-256 from scratch, following FIPS 202. Build: rustc sha3.rs
// @step constants
const RHO: [u32; 25] = [ // @note How far rho turns each lane, in bits. Lane (x, y) is at index x + 5y.
     0,  1, 62, 28, 27,
    36, 44,  6, 55, 20,
     3, 10, 43, 25, 39,
    41, 45, 15, 21,  8,
    18,  2, 61, 56, 14,
];
const RC: [u64; 24] = [ // @note One round constant per round. Iota XORs it into lane 0, so no two rounds are the same.
    0x0000000000000001, 0x0000000000008082, 0x800000000000808A, 0x8000000080008000,
    0x000000000000808B, 0x0000000080000001, 0x8000000080008081, 0x8000000000008009,
    0x000000000000008A, 0x0000000000000088, 0x0000000080008009, 0x000000008000000A,
    0x000000008000808B, 0x800000000000008B, 0x8000000000008089, 0x8000000000008003,
    0x8000000000008002, 0x8000000000000080, 0x000000000000800A, 0x800000008000000A,
    0x8000000080008081, 0x8000000000008080, 0x0000000080000001, 0x8000000080008008,
];
// @end

// @step rotl
fn rotl(x: u64, n: u32) -> u64 {
    x.rotate_left(n) // @note Turn a 64-bit lane left by n places. Bits that fall off the left come back on the right.
}
// @end

// @step theta
fn theta(a: &mut [u64; 25]) {
    let mut c = [0u64; 5];
    for x in 0..5 {
        c[x] = a[x] ^ a[x + 5] ^ a[x + 10] ^ a[x + 15] ^ a[x + 20]; // @note The parity of each column: five lanes XORed together.
    }
    for i in 0..25 {
        let x = i % 5;
        a[i] ^= c[(x + 4) % 5] ^ rotl(c[(x + 1) % 5], 1); // @note Each column gets the parity of its left neighbour and its right neighbour turned by one bit, XORed into every lane. This is the main spreading step.
    }
}
// @end

// @step rho_pi
fn rho_pi(a: &mut [u64; 25]) {
    let mut b = [0u64; 25];
    for x in 0..5 {
        for y in 0..5 {
            b[y + 5 * ((2 * x + 3 * y) % 5)] = rotl(a[x + 5 * y], RHO[x + 5 * y]); // @note Rho turns the lane, pi moves it to a new place: (x, y) goes to (y, 2x + 3y).
        }
    }
    *a = b;
}
// @end

// @step chi
fn chi(a: &mut [u64; 25]) {
    let b = *a;
    for y in 0..5 {
        for x in 0..5 {
            a[x + 5 * y] = b[x + 5 * y] ^ (!b[(x + 1) % 5 + 5 * y] & b[(x + 2) % 5 + 5 * y]); // @note The only step that is not a plain XOR: a lane is changed by an AND of its two right neighbours in the row.
        }
    }
}
// @end

// @step iota
fn iota(a: &mut [u64; 25], rnd: usize) {
    a[0] ^= RC[rnd]; // @note A fixed constant into one lane, different every round.
}
// @end

// @step permute
fn keccak_f(a: &mut [u64; 25]) {
    for rnd in 0..24 { // @note Twenty-four rounds of the same five steps.
        theta(a);
        rho_pi(a);
        chi(a);
        iota(a, rnd);
    }
}
// @end

// @step sponge
fn pad(msg: &[u8], rate: usize, suffix: u8) -> Vec<u8> {
    let q = rate - msg.len() % rate; // @note Bytes left in the last block, at least 1.
    let mut p = msg.to_vec();
    if q == 1 {
        p.push(suffix | 0x80); // @note One byte left: the domain bits and the final 1 bit share it (0x86 for SHA3-256).
    } else {
        p.push(suffix); // @note The domain bits, zeros, then a last 1 bit.
        p.extend(std::iter::repeat(0).take(q - 2));
        p.push(0x80);
    }
    p
}

fn sponge(msg: &[u8], rate: usize, suffix: u8, out_len: usize) -> String {
    let mut a = [0u64; 25]; // @note 1600 bits, all zero. Only the first `rate` bytes ever meet the message.
    for block in pad(msg, rate, suffix).chunks(rate) {
        for (i, byte) in block.iter().enumerate() {
            a[i / 8] ^= (*byte as u64) << (8 * (i % 8)); // @note Soak: XOR the block into the first `rate` bytes of the state, lane by lane, least significant byte first.
        }
        keccak_f(&mut a); // @note Stir the whole state, including the part the message never touched.
    }
    (0..out_len).map(|i| format!("{:02x}", (a[i / 8] >> (8 * (i % 8))) as u8)).collect() // @note Squeeze: read bytes from the same first `rate` bytes. The rest stays hidden. 32 bytes is less than one block, so one squeeze is enough.
}
// @end

fn sha3_256(msg: &[u8]) -> String {
    sponge(msg, 136, 0x06, 32) // @note Rate 136 bytes = 1088 bits, so the capacity is 512 bits. The domain byte 0x06 marks SHA-3.
}

fn main() {
    println!("abc         : {}", sha3_256(b"abc"));
    println!("empty       : {}", sha3_256(b""));
    println!("200 letters : {}", sha3_256(&[b'a'; 200]));
    println!("keccak-256  : {}", sponge(b"abc", 136, 0x01, 32));
}
