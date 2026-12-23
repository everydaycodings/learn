// A toy A/B forensic watermark: a 24-bit session ID plus a CRC-8 check, spelled out one bit per segment as variant A (0) or B (1),
// read back from a damaged leak by majority vote, and compared with every known session. A toy of our own, not a real system.
const SEGMENTS: usize = 160; // a made-up live event: 160 segments of 6 seconds
const ALICE: u64 = 7381920;
const BOB: u64 = 12906054;
const CAROL: u64 = 2218377;

// @step crc
fn crc8(data: &[u64]) -> u64 {
    let mut c = 0u64;
    for b in data {
        c ^= b; // @note Bring the next byte into the running value.
        for _ in 0..8 {
            c = if c & 0x80 != 0 { ((c << 1) ^ 0x07) & 0xff } else { (c << 1) & 0xff }; // @note Eight times: shift left, and when a 1 falls off the top, XOR in the polynomial 0x07 (7 in hex).
        }
    }
    c
}
// @end

// @step frame
fn bits_of(v: u64, n: u32) -> Vec<u64> {
    (0..n).map(|i| (v >> (n - 1 - i)) & 1).collect()
}
fn id_bytes(id: u64) -> Vec<u64> {
    vec![(id >> 16) & 255, (id >> 8) & 255, id & 255]
}
fn frame(id: u64) -> Vec<u64> {
    let mut f = bits_of(id, 24);
    f.extend(bits_of(crc8(&id_bytes(id)), 8)); // @note 24 bits of ID, then 8 bits of check: 32 bits, most significant first.
    f
}
// @end

// @step schedule
fn schedule(id: u64) -> String {
    let f = frame(id);
    (0..SEGMENTS).map(|s| if f[s % 32] == 1 { 'B' } else { 'A' }).collect() // @note Segment s carries frame bit s mod 32, so the 32 bits repeat five times along 160 segments.
}
// @end

// @step damage
fn damage(copy: &str, cut: usize) -> String {
    copy.chars()
        .enumerate()
        .map(|(s, c)| {
            if s < cut || s % 11 == 5 {
                '?' // @note "?" is a segment that is missing or cannot be read: the first ones were cut off, and every 11th is unreadable.
            } else if s % 29 == 3 {
                if c == 'A' { 'B' } else { 'A' } // @note Every 29th is read the wrong way round.
            } else {
                c
            }
        })
        .collect()
}
// @end

// @step read
fn vote(readings: &[char]) -> i64 {
    let a = readings.iter().filter(|&&r| r == 'A').count();
    let b = readings.iter().filter(|&&r| r == 'B').count();
    if a == b { -1 } else if b > a { 1 } else { 0 } // @note Majority of the readable repeats. No readings, or a tie, gives -1: unknown.
}

fn extract(leak: &str) -> (usize, Option<u64>, usize) {
    let l: Vec<char> = leak.chars().collect();
    let bits: Vec<i64> = (0..32).map(|p| vote(&l.iter().skip(p).step_by(32).cloned().collect::<Vec<_>>())).collect(); // @note The readings of frame bit p are the segments p, p + 32, p + 64 and so on.
    let readable = l.iter().filter(|&&c| c != '?').count();
    let unknown = bits.iter().filter(|&&b| b < 0).count();
    if unknown > 0 {
        return (unknown, None, readable); // @note One unknown bit and there is no ID. The code does not guess.
    }
    let num = |a: &[i64]| a.iter().fold(0u64, |x, &y| x * 2 + y as u64);
    let id = num(&bits[..24]);
    (unknown, if num(&bits[24..]) == crc8(&id_bytes(id)) { Some(id) } else { None }, readable) // @note The check must match the ID. If not, some bits are wrong and nothing is accused.
}
// @end

// @step compare
fn matches(leak: &str, mine: &str) -> usize {
    leak.bytes().zip(mine.bytes()).filter(|&(l, m)| l != b'?' && l == m).count() // @note Count the readable segments where the leak and this session's schedule agree.
}

fn nearest(leak: &str) -> String {
    let mut ids = vec![ALICE, BOB, CAROL];
    let mut i = 1u64;
    while ids.len() < 2000 { // @note 2000 made-up sessions, alice, bob and carol among them.
        ids.push((i * 2654435761 + 40503) % 16777216);
        i += 1;
    }
    let mut ranked: Vec<(usize, u64)> = ids.iter().map(|&id| (matches(leak, &schedule(id)), id)).collect();
    ranked.sort_by(|x, y| y.0.cmp(&x.0).then(x.1.cmp(&y.1)));
    ranked[..3].iter().map(|(a, id)| format!("{id}:{a}")).collect::<Vec<_>>().join(" ") // @note The three sessions that agree with the leak most.
}
// @end

fn mix(a: &str, b: &str, alternate: bool) -> String {
    let (a, b): (Vec<char>, Vec<char>) = (a.chars().collect(), b.chars().collect());
    (0..a.len())
        .map(|s| {
            let first = if alternate { s % 2 == 0 } else { s < a.len() / 2 };
            if first { a[s] } else { b[s] }
        })
        .collect()
}

fn report(label: &str, leak: &str) {
    let (unknown, id, readable) = extract(leak);
    let res = id.map_or("none".to_string(), |i| i.to_string());
    println!("{label}: readable {readable} unknown {unknown} id {res}");
}

fn main() {
    let (a, b) = (schedule(ALICE), schedule(BOB));
    let fb: String = frame(ALICE).iter().map(|x| x.to_string()).collect();
    println!("alice frame {fb} crc {}", crc8(&id_bytes(ALICE)));
    println!("alice copy {}", &a[..40]);
    report("damaged (cut 30)", &damage(&a, 30));
    report("heavy (cut 100)", &damage(&a, 100));
    for (name, alt) in [("alternate", true), ("halves", false)] {
        let m = mix(&a, &b, alt);
        report(&format!("{name} mix"), &m);
        println!("  nearest {}", nearest(&m));
        println!("  alice {} bob {}", matches(&m, &a), matches(&m, &b));
    }
}
