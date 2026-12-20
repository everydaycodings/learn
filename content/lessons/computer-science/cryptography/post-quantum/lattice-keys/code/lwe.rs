// Toy learning with errors (LWE), from scratch. Not secure: it shows the shape of ML-KEM and nothing more.

// @step params
const Q: i32 = 97; // @note The clock has 97 positions.
const N: usize = 4; // @note The secret has 4 numbers.
const M: usize = 8; // @note The public key has 8 equations.
const SECRET: [i32; N] = [3, 1, 4, 2]; // @note The one thing Alice keeps to herself.
const BASE_ERROR: [i32; M] = [1, -1, 0, 1, -1, 1, 0, -1]; // @note A fixed pattern of small errors, so every language prints the same numbers. Real code draws them at random.

fn modq(a: i32) -> i32 { a.rem_euclid(Q) } // @note rem_euclid never returns a negative number, so it lands on the clock.

fn dot(a: &[i32; N]) -> i32 { modq(a.iter().zip(SECRET).map(|(x, s)| x * s).sum()) }

struct Rng(u32);
impl Rng {
    fn next(&mut self) -> i32 { // @note A tiny fixed generator, only to get the same "random" numbers everywhere. Never use one like it for secrets.
        self.0 = (self.0 * 75 + 74) % 65537;
        self.0 as i32
    }
}
// @end

// @step keygen
fn make_b(a: &[[i32; N]; M], noise: i32) -> [i32; M] {
    std::array::from_fn(|i| modq(dot(&a[i]) + BASE_ERROR[i] * noise)) // @note b = A·s + e. One small error per row is what turns easy equations into a hard puzzle.
}
// @end

// @step encrypt
fn encrypt(a: &[[i32; N]; M], b: &[i32; M], bit: i32, mask: i32) -> ([i32; N], i32) {
    let rows: Vec<usize> = (0..M).filter(|i| (mask >> i) & 1 == 1).collect(); // @note Bit i of the mask says whether row i is used.
    let u = std::array::from_fn(|j| modq(rows.iter().map(|&i| a[i][j]).sum())); // @note Add the chosen rows of A: this is the public part of the ciphertext.
    let v = modq(rows.iter().map(|&i| b[i]).sum::<i32>() + bit * (Q / 2)); // @note Add the same rows of b, then turn half a clock (48) for a 1. A 0 adds nothing.
    (u, v)
}
// @end

// @step decrypt
fn decrypt(u: &[i32; N], v: i32) -> (i32, i32, i32) {
    let d = modq(v - dot(u)); // @note Taking away u·s cancels the equations and leaves the bit plus the added-up errors.
    let dist = d.min(Q - d); // @note How far d is from 0, going the short way round the clock.
    (if dist > Q / 4 { 1 } else { 0 }, d, dist) // @note Near 0 is a 0. More than a quarter turn away is a 1.
}
// @end

fn as_byte(bits: &[i32]) -> String { format!("{:02x}", bits.iter().fold(0, |t, x| t * 2 + x)) }
fn join(v: &[i32]) -> String { v.iter().map(|x| x.to_string()).collect::<Vec<_>>().join(" ") }

fn main() {
    let mut rng = Rng(1);
    let a: [[i32; N]; M] = std::array::from_fn(|_| std::array::from_fn(|_| rng.next() % Q)); // @note The public matrix: 8 rows, 4 numbers each, anyone may see it.
    let masks: Vec<i32> = (0..8).map(|_| rng.next() % 256).collect(); // @note Eight "which rows to add" choices, used later to hide eight bits.
    let b = make_b(&a, 1);
    println!("secret   : {}", join(&SECRET));
    println!("public b : {}", join(&b));
    let (u, v) = encrypt(&a, &b, 1, 0b00101101);
    let (bit, d, dist) = decrypt(&u, v);
    println!("bit 1    : u = {}, v = {}", join(&u), v);
    println!("decrypted: {} (v - u.s = {}, distance from 0 is {})", bit, d, dist);

    // @step share
    let key_bits = [1, 0, 1, 1, 0, 0, 1, 0]; // @note Bob picks 8 secret bits. They become a one-byte key.
    let got: Vec<i32> = key_bits.iter().enumerate().map(|(k, &kb)| {
        let (cu, cv) = encrypt(&a, &b, kb, masks[k]); // @note Each bit is hidden with its own subset of rows. These 8 pairs travel to Alice.
        decrypt(&cu, cv).0 // @note Alice reads the bit back with her secret.
    }).collect();
    println!("key sent : {}", as_byte(&key_bits));
    println!("key got  : {}", as_byte(&got));
    // @end

    // @step noise
    for noise in [1, 9] {
        let bn = make_b(&a, noise); // @note Same secret, same matrix, bigger errors.
        let mut wrong = 0;
        for mask in 0..256 {
            for bit in 0..2 {
                let (cu, cv) = encrypt(&a, &bn, bit, mask); // @note Try every subset of rows and both bits, count wrong answers.
                if decrypt(&cu, cv).0 != bit { wrong += 1; }
            }
        }
        println!("noise {}  : {} of 512 read wrong", noise, wrong); // @note Once the added-up error can pass a quarter turn (24), some subsets break.
    }
    // @end
}
