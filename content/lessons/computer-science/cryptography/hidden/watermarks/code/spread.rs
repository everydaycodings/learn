// A spread-spectrum watermark on a grey picture, with Rust's standard library only.
const W: usize = 48;
const H: usize = 32;
const KEY: u32 = 20261221;
const STRENGTH: i32 = 4;
const ALPHA: f64 = 1e-6;

fn clamp(v: i32) -> i32 { v.clamp(0, 255) }

// @step picture
fn make_picture() -> Vec<i32> {
    let mut px = Vec::new();
    let mut s: u32 = 12345;
    for y in 0..H as i32 {
        for x in 0..W as i32 {
            s = s.wrapping_mul(1664525).wrapping_add(1013904223);
            let n = ((s >> 24) & 3) as i32; // @note Camera-like noise, 0 to 3, the same picture as the steganography lessons.
            let (mut r, mut g, mut b) = (70 + 3 * y, 120 + 2 * y, 200 + y); // @note Sky, lighter towards the horizon.
            if (x - 36).pow(2) + (y - 8).pow(2) <= 25 {
                (r, g, b) = (240, 200, 70); // @note The sun.
            }
            let tri = ((x * 2) % 16 - 8).abs();
            if y >= 20 + (tri >> 1) {
                (r, g, b) = (50 + 2 * y - 40, 120 + (tri << 2), 60); // @note Zigzag hills.
            }
            px.push((77 * (r + n) + 150 * (g + n) + 29 * (b + n)) >> 8); // @note Red, green and blue become one grey value. The weights add up to 256, so the shift by 8 divides by 256.
        }
    }
    px
}
// @end

// @step pattern
fn mix32(mut x: u32) -> u32 {
    x = (x ^ (x >> 16)).wrapping_mul(0x85ebca6b); // @note A scrambler for 32-bit numbers: shifts, XORs and multiplies. It is a toy. A real mark takes its pattern from a keyed cryptographic generator.
    x = (x ^ (x >> 13)).wrapping_mul(0xc2b2ae35);
    x ^ (x >> 16)
}

fn sign(key: u32, i: usize) -> i32 {
    if mix32(key.wrapping_add((i as u32).wrapping_mul(0x9e3779b9))) >> 31 == 1 { 1 } else { -1 } // @note Place i of the pattern for this key: +1 or -1. The same key always gives the same pattern, and a different key gives an unrelated one.
}
// @end

// @step embed
fn embed(px: &[i32], key: u32, strength: i32) -> Vec<i32> {
    px.iter().enumerate().map(|(i, &v)| clamp(v + strength * sign(key, i))).collect() // @note Every grey value moves up or down by the strength. Clamping keeps it between 0 and 255.
}
// @end

// @step detect
fn detect(px: &[i32], w: usize, h: usize, key: u32, ox: usize, oy: usize) -> (i64, i64, i64) {
    let (mut s, mut q, mut m) = (0i64, 0i64, 0i64);
    for y in 1..h - 1 {
        for x in 1..w - 1 {
            let i = y * w + x;
            let v = (4 * px[i] - px[i - 1] - px[i + 1] - px[i - w] - px[i + w]) as i64; // @note High-pass: four times the pixel, minus its four neighbours. Smooth areas and brightness give 0, so what is left is fine grain.
            s += v * sign(key, (y + oy) * W + x + ox) as i64; // @note Multiply each value by the pattern's sign and add up. A matching pattern makes every term count the same way.
            q += v * v; // @note The sum of squares measures how big the grain is, which sets how large a chance match can be.
            m += 1;
        }
    }
    (s, q, m)
}

fn z_of(s: i64, q: i64) -> f64 { s as f64 / (q as f64).sqrt() } // @note How many typical chance wobbles the match is above zero.
// @end

// @step threshold
fn tail(z: f64) -> f64 {
    let mut t = z;
    for k in (1..=60).rev() {
        t = z + k as f64 / t; // @note A continued fraction for the area under the normal curve beyond z. It is accurate from z = 3 up.
    }
    (-z * z / 2.0).exp() / (2.0 * std::f64::consts::PI).sqrt() / t
}

fn threshold(alpha: f64) -> f64 {
    let (mut lo, mut hi) = (3.0, 40.0);
    for _ in 0..60 {
        let mid = (lo + hi) / 2.0;
        if tail(mid) > alpha { lo = mid } else { hi = mid } // @note Halve the gap 60 times: lo always has a false alarm rate above alpha and hi never does.
    }
    (lo + hi) / 2.0
}
// @end

// @step attacks
fn brighten(px: &[i32], d: i32) -> Vec<i32> { px.iter().map(|&v| clamp(v + d)).collect() }

fn noise(px: &[i32], amp: u32) -> Vec<i32> {
    px.iter().enumerate().map(|(i, &v)| clamp(v + (mix32(99u32.wrapping_add((i as u32).wrapping_mul(0x9e3779b9))) % (2 * amp + 1)) as i32 - amp as i32)).collect()
}

fn round_to(px: &[i32], q: i32) -> Vec<i32> {
    px.iter().map(|&v| ((v + q / 2) / q * q).min(255)).collect() // @note The lossy heart of compression: snap every value to the nearest multiple of q.
}

fn blank_right_half(px: &[i32]) -> Vec<i32> {
    px.iter().enumerate().map(|(i, &v)| if i % W >= W / 2 { 128 } else { v }).collect()
}

fn cut(px: &[i32], x0: usize, y0: usize, cw: usize, ch: usize) -> Vec<i32> {
    let mut out = Vec::new();
    for y in y0..y0 + ch {
        for x in x0..x0 + cw {
            out.push(px[y * W + x]);
        }
    }
    out
}

fn blur(px: &[i32]) -> Vec<i32> {
    let mut out = px.to_vec();
    for y in 1..H - 1 {
        for x in 1..W - 1 {
            let mut s = 0;
            for dy in 0..3 {
                for dx in 0..3 {
                    s += px[(y + dy - 1) * W + x + dx - 1];
                }
            }
            out[y * W + x] = (s + 4) / 9; // @note Each pixel becomes the mean of itself and its eight neighbours.
        }
    }
    out
}
// @end

fn show(label: &str, px: &[i32], w: usize, h: usize, key: u32, ox: usize, oy: usize) {
    let (s, q, m) = detect(px, w, h, key, ox, oy);
    println!("{:<31}: z = {:6.2}   score = {:5.2}", label, z_of(s, q), s as f64 / (4 * m) as f64);
}

fn main() {
    let picture = make_picture();
    let marked = embed(&picture, KEY, STRENGTH);
    let changed = picture.iter().zip(&marked).filter(|(a, b)| a != b).count();
    let biggest = picture.iter().zip(&marked).map(|(a, b)| (a - b).abs()).max().unwrap();
    println!("picture                        : {} x {}, grey values {} to {}", W, H, picture.iter().min().unwrap(), picture.iter().max().unwrap());
    println!("mark                           : strength {}, {} of {} values changed, by {}", STRENGTH, changed, picture.len(), biggest);
    show("unmarked picture, right key", &picture, W, H, KEY, 0, 0);
    show("marked picture, right key", &marked, W, H, KEY, 0, 0);
    show("marked picture, wrong key", &marked, W, H, KEY + 1, 0, 0);
    let limit = threshold(ALPHA);
    println!("limit, false alarm 1 in {} : z = {:.2}", (1.0 / ALPHA).round() as u64, limit);
    let (mut worst, mut above) = (-99.0f64, 0);
    for k in 0..1000u32 {
        let (s, q, _) = detect(&marked, W, H, 1000 + k * 7919, 0, 0);
        let z = z_of(s, q);
        worst = worst.max(z);
        if z > limit { above += 1 }
    }
    println!("1000 wrong keys                : highest z = {:.2}, above the limit: {}", worst, above);
    show("brightened by 20", &brighten(&marked, 20), W, H, KEY, 0, 0);
    show("noise of up to 16 added", &noise(&marked, 16), W, H, KEY, 0, 0);
    show("rounded to multiples of 16", &round_to(&marked, 16), W, H, KEY, 0, 0);
    show("right half painted grey", &blank_right_half(&marked), W, H, KEY, 0, 0);
    show("blurred", &blur(&marked), W, H, KEY, 0, 0);
    let cropped = cut(&marked, 3, 2, 40, 24);
    show("cut, offset unknown", &cropped, 40, 24, KEY, 0, 0);
    show("cut, offset known (3, 2)", &cropped, 40, 24, KEY, 3, 2);
    let (mut best, mut bx, mut by) = (-99.0f64, 0, 0);
    for oy in 0..5 {
        for ox in 0..5 {
            let (s, q, _) = detect(&cropped, 40, 24, KEY, ox, oy);
            if z_of(s, q) > best { (best, bx, by) = (z_of(s, q), ox, oy) }
        }
    }
    println!("cut, 25 offsets searched       : best z = {:.2} at ({}, {}), limit for 25 tries = {:.2}", best, bx, by, threshold(ALPHA / 25.0));
}
