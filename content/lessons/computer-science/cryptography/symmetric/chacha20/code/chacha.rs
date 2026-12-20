// ChaCha20 written out in full, following RFC 8439. Standard library only.

// @step rotate
fn rotl(x: u32, n: u32) -> u32 {
    (x << n) | (x >> (32 - n)) // @note Shift left n places, then bring the bits that fell off the left end back in on the right. u32::rotate_left does the same.
}
// @end

// @step quarter
fn quarter_round(s: &mut [u32; 16], a: usize, b: usize, c: usize, d: usize) { // @note Mixes four of the sixteen state words, in place. a, b, c and d are positions in the array.
    s[a] = s[a].wrapping_add(s[b]); // @note Add, and wrap at 32 bits. Plain + would stop the program on overflow in a debug build.
    s[d] = rotl(s[d] ^ s[a], 16); // @note XOR the sum into d, then rotate d left by 16.
    s[c] = s[c].wrapping_add(s[d]);
    s[b] = rotl(s[b] ^ s[c], 12);
    s[a] = s[a].wrapping_add(s[b]);
    s[d] = rotl(s[d] ^ s[a], 8);
    s[c] = s[c].wrapping_add(s[d]);
    s[b] = rotl(s[b] ^ s[c], 7); // @note Four lines, three operations each: twelve in all. The rotations are 16, 12, 8 and 7.
}
// @end

// @step state
fn le32(b: &[u8]) -> u32 { // @note Little-endian: the first byte is the lowest part of the word, the fourth is the highest.
    u32::from_le_bytes([b[0], b[1], b[2], b[3]])
}

fn make_state(key: &[u8], counter: u32, nonce: &[u8]) -> [u32; 16] {
    let mut s = [0x61707865, 0x3320646e, 0x79622d32, 0x6b206574, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]; // @note Row 0: four fixed constants. They spell "expand 32-byte k" in ASCII.
    for i in 0..8 {
        s[4 + i] = le32(&key[4 * i..]); // @note Rows 1 and 2: the 32-byte key as eight words.
    }
    s[12] = counter; // @note Word 12: the block counter, which goes up by one for each 64 bytes of message.
    for i in 0..3 {
        s[13 + i] = le32(&nonce[4 * i..]); // @note Words 13 to 15: the 12-byte nonce as three words.
    }
    s
}
// @end

const COLUMNS: [[usize; 4]; 4] = [[0, 4, 8, 12], [1, 5, 9, 13], [2, 6, 10, 14], [3, 7, 11, 15]];
const DIAGONALS: [[usize; 4]; 4] = [[0, 5, 10, 15], [1, 6, 11, 12], [2, 7, 8, 13], [3, 4, 9, 14]];

fn block(key: &[u8], counter: u32, nonce: &[u8]) -> Vec<u8> {
    let start = make_state(key, counter, nonce);
    let mut x = start;
    // @step rounds
    for _ in 0..10 { // @note Ten double rounds are twenty rounds.
        for q in COLUMNS.iter() { // @note A column round: one quarter-round down each of the four columns.
            quarter_round(&mut x, q[0], q[1], q[2], q[3]);
        }
        for q in DIAGONALS.iter() { // @note A diagonal round: the same quarter-round along four diagonals, so columns get mixed with each other.
            quarter_round(&mut x, q[0], q[1], q[2], q[3]);
        }
    }
    // @end
    // @step add
    for i in 0..16 {
        x[i] = x[i].wrapping_add(start[i]); // @note Add the starting state back in, word by word. Without this the rounds could be run backwards from the output.
    }
    // @end
    // @step serialize
    let mut out = Vec::new();
    for w in x.iter() {
        out.extend_from_slice(&w.to_le_bytes()); // @note Each word becomes four bytes, lowest byte first.
    }
    out // @note 64 bytes of keystream.
    // @end
}

// @step encrypt
fn chacha20(key: &[u8], counter: u32, nonce: &[u8], data: &[u8]) -> Vec<u8> {
    let mut out = Vec::new();
    for (n, piece) in data.chunks(64).enumerate() { // @note The message is cut into pieces of 64 bytes.
        let stream = block(key, counter + n as u32, nonce); // @note A new counter value for each piece gives a new block of keystream.
        for (d, k) in piece.iter().zip(stream.iter()) {
            out.push(d ^ k); // @note XOR hides the message. XOR with the same keystream again gives it back.
        }
    }
    out
}
// @end

fn hex(b: &[u8]) -> String {
    b.iter().map(|x| format!("{:02x}", x)).collect()
}
fn unhex(s: &str) -> Vec<u8> {
    (0..s.len() / 2).map(|i| u8::from_str_radix(&s[2 * i..2 * i + 2], 16).unwrap()).collect()
}

fn main() {
    // @step run
    let key: Vec<u8> = (0..32).collect();
    let mut q = [0u32; 16];
    q[..4].copy_from_slice(&[0x11111111, 0x01020304, 0x9b8d6f43, 0x01234567]);
    quarter_round(&mut q, 0, 1, 2, 3);
    println!("quarter-round: {:08x} {:08x} {:08x} {:08x}", q[0], q[1], q[2], q[3]);
    let nonce = unhex("000000000000004a00000000");
    println!("block 1: {}", hex(&block(&key, 1, &nonce)));
    let message = b"Ladies and Gentlemen of the class of '99: If I could offer you only one tip for the future, sunscreen would be it.";
    let sealed = chacha20(&key, 1, &nonce, message);
    println!("ciphertext: {}", hex(&sealed));
    println!("decrypted: {}", String::from_utf8(chacha20(&key, 1, &nonce, &sealed)).unwrap());
    // @end
}
