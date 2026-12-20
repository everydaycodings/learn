// Diffie–Hellman on a tiny clock. For learning only: a prime this small is cracked in an instant.

// @step power
fn mod_pow(mut base: u64, mut exp: u64, p: u64) -> u64 {
    let mut result = 1;
    base %= p; // @note Work with the remainder from the start so numbers stay small.
    while exp > 0 {
        if exp & 1 == 1 { // @note If this binary digit of the exponent is 1, multiply the answer by the current square.
            result = result * base % p;
        }
        base = base * base % p; // @note Square the base: base, base², base⁴, base⁸ and so on, each time on the clock.
        exp >>= 1; // @note Move to the next binary digit of the exponent.
    }
    result
}
// @end

// @step eve
fn discrete_log(g: u64, target: u64, p: u64) -> Option<u64> {
    let mut x = 1;
    for tries in 1..p { // @note Eve knows only p, g and A. She tries every power of g in turn.
        x = x * g % p;
        if x == target { // @note The first power that lands on A reveals the secret.
            return Some(tries);
        }
    }
    None
}
// @end

fn main() {
    // @step publics
    let (p, g) = (23, 5); // @note Public and agreed in advance: the size of the clock and the base. Anyone may know them.
    let a = 6; // @note Alice's secret number. It never leaves her machine.
    let b = 15; // @note Bob's secret number. It never leaves his.
    let big_a = mod_pow(g, a, p); // @note Alice sends 5⁶ on the clock of 23, which is 8.
    let big_b = mod_pow(g, b, p); // @note Bob sends 5¹⁵ on the clock of 23, which is 19.
    println!("A={} B={}", big_a, big_b);
    // @end

    // @step shared
    let alice = mod_pow(big_b, a, p); // @note Alice raises Bob's public value to her own secret.
    let bob = mod_pow(big_a, b, p); // @note Bob raises Alice's public value to his own secret. (g^b)^a and (g^a)^b are both g^(a·b).
    println!("alice={} bob={}", alice, bob);
    // @end

    println!("eve found a = {}", discrete_log(g, big_a, p).unwrap());
}
