// RS analysis, and how hiding by +1 or -1 slips past it and past the pairs test. Standard library only.
const SIDE: i32 = 64;
const W: i32 = 48;
const H: i32 = 32;
const KEY: u32 = 20261220;

fn lcg(s: u32) -> u32 {
    s.wrapping_mul(1664525).wrapping_add(1013904223) // @note The same small generator as the picture lesson, 32 bits wide.
}

// @step pictures
fn wave(t: i32, period: i32, amp: i32) -> i32 {
    let m = t % period;
    amp * (if m < period / 2 { m } else { period - m }) / (period / 2) // @note A zigzag that rises and falls smoothly: neighbours are close.
}

fn make_smooth() -> Vec<i32> {
    let mut px = Vec::new();
    let mut s: u32 = 1;
    for y in 0..SIDE {
        for x in 0..SIDE {
            s = lcg(s);
            let a = ((s >> 24) & 1) as i32;
            s = lcg(s);
            let b = ((s >> 24) & 1) as i32;
            px.push(60 + wave(x, 40, 50) + wave(y, 28, 40) + a + b); // @note Two gentle waves plus noise of 0, 1 or 2: a stand-in for a grey photograph.
        }
    }
    px
}

fn make_quiet() -> Vec<i32> {
    let mut px = Vec::new();
    let mut s: u32 = 12345;
    for y in 0..H {
        for x in 0..W {
            s = lcg(s);
            let n = ((s >> 24) & 1) as i32; // @note The lesson's scene, seen by a quieter sensor: noise of 0 or 1.
            let (mut r, mut g, mut b) = (70 + 3 * y, 120 + 2 * y, 200 + y);
            if (x - 36) * (x - 36) + (y - 8) * (y - 8) <= 25 {
                (r, g, b) = (240, 200, 70);
            }
            let tri = ((x * 2) % 16 - 8).abs();
            if y >= 20 + (tri >> 1) {
                (r, g, b) = (50 + 2 * y - 40, 120 + (tri << 2), 60);
            }
            px.extend([r + n, g + n, b + n]);
        }
    }
    px
}
// @end

// @step hide
fn random_bits(n: usize, seed: u32) -> Vec<i32> {
    let mut s = seed;
    (0..n)
        .map(|_| {
            s = lcg(s);
            ((s >> 20) & 1) as i32
        })
        .collect()
}

fn keyed_order(n: usize, key: u32) -> Vec<usize> {
    let mut order: Vec<usize> = (0..n).collect();
    let mut s = key;
    for i in (1..n).rev() {
        s = lcg(s);
        let j = ((s >> 8) as usize) % (i + 1);
        order.swap(i, j);
    }
    order // @note The keyed spread of the picture lesson: the message is not in one block.
}

fn replace_bits(px: &[i32], bits: &[i32], order: &[usize]) -> Vec<i32> {
    let mut out = px.to_vec();
    for (i, bit) in bits.iter().enumerate() {
        out[order[i]] = (out[order[i]] & 254) | bit; // @note Replacement: the last bit becomes the message bit.
    }
    out
}

fn match_bits(px: &[i32], bits: &[i32], seed: u32, order: &[usize]) -> Vec<i32> {
    let mut out = px.to_vec();
    let mut s = seed;
    for (i, bit) in bits.iter().enumerate() {
        let at = order[i];
        if out[at] & 1 == *bit {
            continue; // @note Already right: nothing to do.
        }
        s = lcg(s);
        let up = (s >> 24) & 1 == 1; // @note A coin: add 1 or subtract 1. Either way the last bit is right afterwards.
        if out[at] == 0 {
            out[at] = 1;
        } else if out[at] == 255 {
            out[at] = 254;
        } else {
            out[at] += if up { 1 } else { -1 };
        }
    }
    out
}
// @end

// @step rs
fn flip1(v: i32) -> i32 {
    v ^ 1 // @note 2k and 2k+1 swap.
}

fn flip2(v: i32) -> i32 {
    ((v + 1) ^ 1) - 1 // @note 2k-1 and 2k swap: the other way to pair the values.
}

fn roughness(g: &[i32]) -> i32 {
    (1..g.len()).map(|i| (g[i] - g[i - 1]).abs()).sum() // @note How much a group of neighbours jumps up and down.
}

fn rs_counts(px: &[i32], flip: fn(i32) -> i32) -> i32 {
    let (mut rougher, mut smoother) = (0, 0);
    for g in px.chunks_exact(4) {
        let h = [g[0], flip(g[1]), flip(g[2]), g[3]]; // @note Flip the middle two values of a group of four and see whether the group gets rougher or smoother.
        if roughness(&h) > roughness(g) {
            rougher += 1;
        } else if roughness(&h) < roughness(g) {
            smoother += 1;
        }
    }
    rougher - smoother
}

fn rs_estimate(px: &[i32]) -> Option<f64> {
    let groups = (px.len() / 4) as f64;
    if groups == 0.0 {
        return None;
    }
    let every: Vec<i32> = px.iter().map(|v| v ^ 1).collect(); // @note The same picture with every last bit flipped: the second half of the evidence.
    let (d0, e0) = (rs_counts(px, flip1) as f64 / groups, rs_counts(px, flip2) as f64 / groups);
    let (d1, e1) = (rs_counts(&every, flip1) as f64 / groups, rs_counts(&every, flip2) as f64 / groups);
    let (qa, qb, qc) = (2.0 * (d1 + d0), e0 - e1 - d1 - 3.0 * d0, d0 - e0); // @note Hiding a share p of the values bends these four numbers along known curves. Solving gives p.
    let disc = qb * qb - 4.0 * qa * qc;
    if qa.abs() < 1e-12 || disc < 0.0 {
        return None;
    }
    let (r1, r2) = ((-qb + disc.sqrt()) / (2.0 * qa), (-qb - disc.sqrt()) / (2.0 * qa));
    let x = if r1.abs() < r2.abs() { r1 } else { r2 };
    Some(x / (x - 0.5))
}
// @end

// @step pairs
fn pairs_ratio(px: &[i32]) -> f64 {
    let mut h = [0i32; 256];
    for &v in px {
        h[v as usize] += 1;
    }
    let (mut chi2, mut bins) = (0.0, 0);
    for k in 0..128 {
        let e = (h[2 * k] + h[2 * k + 1]) as f64 / 2.0;
        if e < 4.0 {
            continue;
        }
        let d = h[2 * k] as f64 - e;
        chi2 += d * d / e;
        bins += 1;
    }
    chi2 / (bins - 1) as f64 // @note The pairs statistic divided by its degrees of freedom. Far above 1: pairs unequal. Near 1/2: pairs as equal as full hiding leaves them.
}
// @end

fn show(p: Option<f64>) -> String {
    p.map_or("    -".to_string(), |p| format!("{:6.3}", p))
}

fn main() {
    let grey = make_smooth();
    let order = keyed_order(grey.len(), KEY);
    println!("smooth grey picture, {} x {}. RS estimate of the share of values that carry a hidden bit:", SIDE, SIDE);
    println!("share hidden   replace   matching");
    for pct in [0, 10, 25, 50] {
        let bits = random_bits(grey.len() * pct / 100, 5);
        println!("{:9}%   {}   {}", pct, show(rs_estimate(&replace_bits(&grey, &bits, &order))), show(rs_estimate(&match_bits(&grey, &bits, 7, &order))));
    }

    let quiet = make_quiet();
    let bits = random_bits(quiet.len(), 5);
    let in_order: Vec<usize> = (0..quiet.len()).collect();
    println!("pairs test, quiet colour picture, every value hidden (chi2 / df):");
    println!("clean      {:8.3}", pairs_ratio(&quiet));
    println!("replace    {:8.3}", pairs_ratio(&replace_bits(&quiet, &bits, &in_order)));
    println!("matching   {:8.3}", pairs_ratio(&match_bits(&quiet, &bits, 7, &in_order)));
}
