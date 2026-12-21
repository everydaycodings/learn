// The pairs-of-values test (Westfeld and Pfitzmann) on the lesson's picture. Standard library only.
const W: i32 = 48;
const H: i32 = 32;
const MESSAGE: &str = "MEET AT 6";

fn lcg(s: u32) -> u32 {
    s.wrapping_mul(1664525).wrapping_add(1013904223) // @note The same small generator as the picture lesson, 32 bits wide.
}

// @step picture
fn make_picture(noise: u32) -> Vec<i32> {
    let mut px = Vec::new();
    let mut s: u32 = 12345;
    for y in 0..H {
        for x in 0..W {
            s = lcg(s);
            let n = ((s >> 24) & noise) as i32; // @note Camera noise. 3 is the lesson's picture; 1 is a quieter sensor.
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
            ((s >> 20) & 1) as i32 // @note Coin flips, as an encrypted message looks.
        })
        .collect()
}

fn message_bits() -> Vec<i32> {
    let mut data = vec![0u8, MESSAGE.len() as u8]; // @note Two length bytes, then the letters: 88 bits, as in the picture lesson.
    data.extend(MESSAGE.bytes());
    data.iter().flat_map(|b| (0..8).map(move |i| ((b >> (7 - i)) & 1) as i32)).collect()
}

fn replace_bits(px: &[i32], bits: &[i32]) -> Vec<i32> {
    let mut out = px.to_vec();
    for (i, bit) in bits.iter().enumerate() {
        out[i] = (out[i] & 254) | bit; // @note Hiding by replacement: the last bit becomes the message bit.
    }
    out
}
// @end

// @step histogram
fn histogram(px: &[i32], start: usize, end: usize) -> [i32; 256] {
    let mut h = [0i32; 256];
    for &v in &px[start..end] {
        h[v as usize] += 1; // @note How many times each value from 0 to 255 occurs in the part we look at.
    }
    h
}
// @end

// @step tail
fn ln_gamma(z: f64) -> f64 {
    let c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313,
        -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
    let mut a = c[0];
    let t = z - 1.0 + 7.5;
    for i in 1..9 {
        a += c[i] / (z - 1.0 + i as f64);
    }
    0.5 * (2.0 * std::f64::consts::PI).ln() + (z - 0.5) * t.ln() - t + a.ln() // @note A standard approximation of the logarithm of the gamma function.
}

fn chi_square_tail(x0: f64, df: i32) -> f64 {
    let (a, x) = (df as f64 / 2.0, x0 / 2.0); // @note The chance that a chi-square number with df degrees of freedom is at least x: an incomplete gamma function.
    if x <= 0.0 {
        return 1.0;
    }
    if x < a + 1.0 {
        let (mut ap, mut sum) = (a, 1.0 / a);
        let mut delta = sum;
        let mut n = 0;
        while n < 1000 && delta.abs() > sum.abs() * 1e-15 {
            ap += 1.0;
            delta *= x / ap;
            sum += delta;
            n += 1;
        }
        return 1.0 - sum * (-x + a * x.ln() - ln_gamma(a)).exp();
    }
    let (mut b, mut c) = (x + 1.0 - a, 1e300);
    let mut d = 1.0 / b;
    let mut h = d;
    for i in 1..1000 {
        let an = -(i as f64) * (i as f64 - a);
        b += 2.0;
        d = an * d + b;
        if d.abs() < 1e-300 {
            d = 1e-300;
        }
        c = b + an / c;
        if c.abs() < 1e-300 {
            c = 1e-300;
        }
        d = 1.0 / d;
        let delta = d * c;
        h *= delta;
        if (delta - 1.0).abs() < 1e-15 {
            break;
        }
    }
    (-x + a * x.ln() - ln_gamma(a)).exp() * h
}
// @end

// @step test
fn pairs_test(px: &[i32], start: usize, end: usize) -> (f64, i32, Option<f64>) {
    let h = histogram(px, start, end);
    let (mut chi2, mut bins) = (0.0, 0);
    for k in 0..128 {
        let e = (h[2 * k] + h[2 * k + 1]) as f64 / 2.0; // @note Values 2k and 2k+1 are a pair. If hiding rewrote the last bits, both counts sit near their mean e.
        if e < 4.0 {
            continue; // @note A pair that hardly occurs says nothing, so it is left out.
        }
        let d = h[2 * k] as f64 - e;
        chi2 += d * d / e; // @note How far the first count of the pair is from the mean, squared, divided by the mean.
        bins += 1;
    }
    if bins < 2 {
        return (chi2, bins - 1, None);
    }
    (chi2, bins - 1, Some(chi_square_tail(chi2, bins - 1))) // @note p near 1: the pairs are as equal as hiding leaves them. Near 0: clearly unequal.
}
// @end

fn report(name: &str, what: &str, px: &[i32], start: usize, end: usize) {
    let (chi2, df, p) = pairs_test(px, start, end);
    let ps = p.map_or("-".to_string(), |p| format!("{:.3}", p));
    println!("{:<8}{:<30}chi2 {:9.3}  df {:3}  p {}", name, what, chi2, df, ps);
}

fn main() {
    for (name, noise) in [("lesson", 3), ("quiet", 1)] {
        let cover = make_picture(noise);
        let n = cover.len();
        report(name, "clean", &cover, 0, n);
        report(name, "MEET AT 6 (88 bits)", &replace_bits(&cover, &message_bits()), 0, n);
        let quarter = replace_bits(&cover, &random_bits(1152, 5));
        report(name, "1152 bits, whole picture", &quarter, 0, n);
        report(name, "1152 bits, first 1152 values", &quarter, 0, 1152);
        report(name, "every value hidden", &replace_bits(&cover, &random_bits(n, 5)), 0, n);
    }
}
