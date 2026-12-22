// A classical simulation of BB84 on an ordinary computer. There is no quantum hardware here: a "photon" is two numbers (bit, basis)
// and the quantum rule is a coin. Same seed, same output. Standard library only.
const SEED: u32 = 20261240;
const PHOTONS: usize = 2000;
const SAMPLE: usize = 200; // kept bits Alice and Bob read out loud to each other, and then throw away
const LIMIT: usize = 110; // abort above 110 per thousand (11%)

// @step rng
struct Rng(u32);
impl Rng {
    fn coin(&mut self) -> u8 {
        self.0 ^= self.0 << 13; // @note Marsaglia's xorshift32: three shift-and-XOR moves on a 32-bit number. Fine for a simulation, never for keys.
        self.0 ^= self.0 >> 17;
        self.0 ^= self.0 << 5;
        (self.0 >> 31) as u8 // @note Keep the top bit: one fair coin per call.
    }
}
// @end

// @step measure
fn measure(bit: u8, prep_basis: u8, meas_basis: u8, flip: u8) -> u8 {
    if prep_basis == meas_basis { bit } else { flip } // @note Right basis: the bit comes out. Wrong basis: the photon gives a coin flip and the old bit is gone.
}
// @end

// @step run
fn run(eve: bool) -> (Vec<u8>, Vec<u8>) {
    let mut rng = Rng(SEED);
    let (mut alice, mut bob) = (Vec::new(), Vec::new());
    for _ in 0..PHOTONS {
        let (a_bit, a_basis, e_basis, b_basis, e_flip, b_flip) = (rng.coin(), rng.coin(), rng.coin(), rng.coin(), rng.coin(), rng.coin()); // @note Six draws every time, so Eve on or off sees the very same photons.
        let (mut bit, mut basis) = (a_bit, a_basis);
        if eve {
            bit = measure(bit, basis, e_basis, e_flip); // @note Eve measures, in a basis she guesses.
            basis = e_basis; // @note She resends a new photon in the basis she used.
        }
        let got = measure(bit, basis, b_basis, b_flip);
        if a_basis == b_basis { alice.push(a_bit); bob.push(got); } // @note Sifting: Alice and Bob announce bases (never bits) and keep the positions where they match.
    }
    (alice, bob)
}
// @end

// @step check
fn decide(alice: &[u8], bob: &[u8]) -> String {
    let errors = (0..SAMPLE).filter(|&i| alice[i] != bob[i]).count(); // @note Compare the first SAMPLE kept bits out loud. These bits are now public and are dropped.
    let pm = errors * 1000 / SAMPLE;
    let verdict = if pm <= LIMIT { "keep" } else { "abort" }; // @note Above the limit, assume someone listened and throw everything away.
    format!("sample errors {} of {} ({}.{}%): {}", errors, SAMPLE, pm / 10, pm % 10, verdict)
}
// @end

fn main() {
    for eve in [false, true] {
        let (alice, bob) = run(eve);
        let errors = alice.iter().zip(&bob).filter(|(a, b)| a != b).count();
        let pm = errors * 1000 / alice.len();
        println!("{}: kept {} of {}, wrong {} ({}.{}%)", if eve { "with Eve   " } else { "without Eve" }, alice.len(), PHOTONS, errors, pm / 10, pm % 10);
        println!("              {}", decide(&alice, &bob));
    }
}
