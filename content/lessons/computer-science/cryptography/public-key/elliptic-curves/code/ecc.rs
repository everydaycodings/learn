// Elliptic-curve points from scratch on the tiny curve y^2 = x^3 + 2x + 2 (mod 17).
type Point = Option<(i32, i32)>; // @note A point is Some((x, y)). None stands for the point at infinity.

const P: i32 = 17; // @note The clock has 17 hours (the prime p).
const A: i32 = 2; // @note The "2x" in the curve's equation. The curve's constant b = 2 is never needed to add points.
const G: Point = Some((5, 1)); // @note The starting point. Everyone knows it.

fn md(a: i32) -> i32 { a.rem_euclid(P) } // @note rem_euclid never returns a negative number, so the answer always lands on the clock.

// @step inverse
fn inverse(a: i32) -> i32 {
    (1..P).find(|x| md(a * x) == 1).unwrap() // @note Try every number on the clock until one multiplies with a to give 1. Fine for 17, hopeless for a 256-bit prime.
}
// @end

// @step add
fn add(p: Point, q: Point) -> Point {
    let (Some((x1, y1)), Some((x2, y2))) = (p, q) else { // @note Infinity is the zero of this arithmetic: adding it changes nothing.
        return p.or(q);
    };
    if x1 == x2 && md(y1 + y2) == 0 { return None; } // @note A vertical line meets the curve nowhere else, so P + (-P) is the point at infinity.
    let slope = if (x1, y1) == (x2, y2) {
        md((3 * x1 * x1 + A) * inverse(md(2 * y1))) // @note Adding a point to itself uses the tangent line. Its slope comes from the curve's equation.
    } else {
        md((y2 - y1) * inverse(md(x2 - x1))) // @note The slope of the line through two points: rise over run, with the division done as a modular inverse.
    };
    let x3 = md(slope * slope - x1 - x2); // @note The line crosses the curve a third time at this x.
    let y3 = md(slope * (x1 - x3) - y1); // @note This is the reflection of the third crossing in the x-axis, folded into one formula.
    Some((x3, y3))
}
// @end

// @step multiply
fn multiply(k: u32, p: Point) -> Point {
    let mut result = None; // @note Start at the zero of the group.
    for bit in format!("{:b}", k).chars() { // @note Walk the bits of k from the top. Each step doubles what we have, which is shifting the number left.
        result = add(result, result);
        if bit == '1' {
            result = add(result, p); // @note A 1 bit also adds the point once. About 2 additions per bit, so a 256-bit k needs under 512 of them, not 2^256.
        }
    }
    result
}
// @end

fn show(p: Point) -> String {
    match p {
        None => "infinity".to_string(),
        Some((x, y)) => format!("({}, {})", x, y),
    }
}

fn main() {
    // @step demo
    println!("2G = {}", show(multiply(2, G)));
    println!("13G = {}", show(multiply(13, G)));
    println!("19G = {}", show(multiply(19, G))); // @note 19 hops bring us back to infinity: the group has 19 points.
    let (alice, bob) = (5, 3); // @note The private keys. Tiny on purpose, so a computer can find them from the public points.
    let (alice_pub, bob_pub) = (multiply(alice, G), multiply(bob, G)); // @note A public key is the generator hopped private-key times.
    println!("Alice 5G = {}", show(alice_pub));
    println!("Bob 3G = {}", show(bob_pub));
    println!("shared = {}", show(multiply(alice, bob_pub))); // @note Alice hops Bob's public point 5 times. Bob would hop Alice's 3 times and land on the same point, 15G.
    println!("same   = {}", if multiply(alice, bob_pub) == multiply(bob, alice_pub) { "True" } else { "False" });
    // @end
}
