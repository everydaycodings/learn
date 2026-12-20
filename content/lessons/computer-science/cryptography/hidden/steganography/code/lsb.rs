// Hide a message in the lowest bit of a picture's colour values. Standard library only.
const W: i32 = 48;
const H: i32 = 32;
const KEY: u32 = 20261220;
const MESSAGE: &str = "MEET AT 6";

fn lcg(s: u32) -> u32 {
    s.wrapping_mul(1664525).wrapping_add(1013904223) // @note A tiny number generator, 32 bits wide. It makes the same noise and the same order everywhere.
}

// @step picture
fn make_picture() -> Vec<i32> {
    let mut px = Vec::new();
    let mut s: u32 = 12345;
    for y in 0..H {
        for x in 0..W {
            s = lcg(s);
            let n = ((s >> 24) & 3) as i32; // @note Camera-like noise, 0 to 3, added to red, green and blue alike.
            let (mut r, mut g, mut b) = (70 + 3 * y, 120 + 2 * y, 200 + y); // @note Sky, lighter towards the horizon.
            if (x - 36) * (x - 36) + (y - 8) * (y - 8) <= 25 {
                (r, g, b) = (240, 200, 70); // @note The sun: every pixel within 5 steps of (36, 8).
            }
            let tri = ((x * 2) % 16 - 8).abs();
            if y >= 20 + (tri >> 1) {
                (r, g, b) = (50 + 2 * y - 40, 120 + (tri << 2), 60); // @note Zigzag hills along the bottom.
            }
            px.extend([r + n, g + n, b + n]); // @note Three numbers per pixel, each 0 to 255, row by row.
        }
    }
    px
}
// @end

// @step bits
fn to_bits(data: &[u8]) -> Vec<i32> {
    data.iter().flat_map(|b| (0..8).map(move |i| ((b >> (7 - i)) & 1) as i32)).collect() // @note Each byte becomes eight bits, the top bit first.
}

fn from_bits(bits: &[i32]) -> Vec<u8> {
    bits.chunks_exact(8).map(|c| c.iter().fold(0, |a, bit| a * 2 + bit) as u8).collect() // @note Eight bits back into one byte.
}

fn stream(data: &[u8]) -> Vec<i32> {
    let mut bits = to_bits(&[(data.len() >> 8) as u8, (data.len() & 255) as u8]); // @note Two length bytes first, so the reader knows where to stop.
    bits.extend(to_bits(data));
    bits
}
// @end

// @step hide
fn hide(px: &[i32], data: &[u8], order: Option<&[usize]>) -> Vec<i32> {
    let bits = stream(data);
    assert!(bits.len() <= px.len(), "message too long for this picture"); // @note One bit per value is all the room there is.
    let mut out = px.to_vec(); // @note Work on a copy, so the cover stays as it was.
    for (i, bit) in bits.iter().enumerate() {
        let at = order.map_or(i, |o| o[i]); // @note Without a key the bits go in from the top. With one, to the places the key picks.
        out[at] = (out[at] & !1) | bit; // @note Clear the lowest bit, then put the message bit there.
    }
    out
}
// @end

// @step reveal
fn reveal(px: &[i32], order: Option<&[usize]>) -> Vec<u8> {
    let low = |i: usize| px[order.map_or(i, |o| o[i])] & 1; // @note Read only the lowest bit of the i-th place.
    let n = (0..16).fold(0usize, |a, i| a * 2 + low(i) as usize); // @note The first 16 bits are the length in bytes.
    if 16 + n * 8 > px.len() {
        return Vec::new(); // @note A length that cannot fit means this is not our message (wrong key, or a damaged picture).
    }
    from_bits(&(0..n * 8).map(|i| low(16 + i)).collect::<Vec<_>>())
}
// @end

// @step spread
fn keyed_order(n: usize, key: u32) -> Vec<usize> {
    let mut order: Vec<usize> = (0..n).collect();
    let mut s = key;
    for i in (1..n).rev() { // @note A shuffle of all the places 0 to n-1, steered by the key.
        s = lcg(s);
        let j = ((s >> 8) as usize) % (i + 1);
        order.swap(i, j);
    }
    order
}
// @end

fn main() {
    let msg = MESSAGE.as_bytes();
    let cover = make_picture();
    println!("picture  : {} x {}, {} values, room for {} bytes", W, H, cover.len(), (cover.len() - 16) / 8);
    println!("first six: {} {} {} {} {} {}", cover[0], cover[1], cover[2], cover[3], cover[4], cover[5]);

    let stego = hide(&cover, msg, None);
    let changed = cover.iter().zip(&stego).filter(|(a, b)| a != b).count();
    let biggest = cover.iter().zip(&stego).map(|(a, b)| (a - b).abs()).max().unwrap();
    println!("hidden   : {} bits, {} values changed, biggest change {}", stream(msg).len(), changed, biggest);
    println!("revealed : {}", String::from_utf8_lossy(&reveal(&stego, None)));

    let order = keyed_order(cover.len(), KEY);
    let spread = hide(&cover, msg, Some(&order));
    println!("spread   : first places {} {} {} {} {}", order[0], order[1], order[2], order[3], order[4]);
    println!("spread revealed : {}", String::from_utf8_lossy(&reveal(&spread, Some(&order))));
    let wrong = keyed_order(cover.len(), KEY + 1);
    println!("wrong key reads it : {}", reveal(&spread, Some(&wrong)) == msg);
}
