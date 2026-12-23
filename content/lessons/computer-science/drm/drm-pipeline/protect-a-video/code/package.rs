// Package and lock three tiny samples: the boxes a packager writes (tenc, pssh) and one media segment (moof with senc, saiz, saio, then mdat).
// Cargo.toml:  openssl = "=0.10.83"
use openssl::symm::{encrypt, Cipher};

const KID: [u8; 16] = [0x7c, 0x74, 0x5c, 0xac, 0x57, 0x1c, 0xf7, 0xd7, 0x41, 0x28, 0xe2, 0x5c, 0x83, 0xc9, 0xa8, 0x4e]; // made up for this course
const KEY: [u8; 16] = [0x8a, 0x2f, 0x2a, 0x11, 0x2c, 0x8b, 0x2b, 0xb3, 0x23, 0x50, 0xdf, 0x1d, 0xc6, 0xe9, 0x3a, 0xe1];
const COMMON_SYSTEM_ID: [u8; 16] = [0x10, 0x77, 0xef, 0xec, 0xc0, 0xb2, 0x4d, 0x02, 0xac, 0xe3, 0x3c, 0x1e, 0x52, 0xe2, 0xfb, 0x4b]; // the system ID for "any player"
const IV0: u64 = 0x9F3B7A1C52D0E468; // the first sample's IV; every sample after it gets one more
const SAMPLES: [&str; 3] = ["the lamp turns slowly", "one flash every 10s", "keeper climbs 92 steps"];

fn hex(b: &[u8]) -> String { b.iter().map(|x| format!("{x:02x}")).collect() }

// @step boxes
fn u32b(n: usize) -> Vec<u8> { (n as u32).to_be_bytes().to_vec() }

fn boxed(kind: &str, parts: &[&[u8]]) -> Vec<u8> {
    let body: Vec<u8> = parts.concat();
    [u32b(8 + body.len()), kind.as_bytes().to_vec(), body].concat() // @note A box is a 32-bit size (header included), a 4-letter type, then the body.
}

fn full_box(kind: &str, version: u8, flags: u32, parts: &[&[u8]]) -> Vec<u8> {
    let vf = [version, (flags >> 16) as u8, (flags >> 8) as u8, flags as u8]; // @note Most boxes begin with one byte of version and three bytes of flags.
    boxed(kind, &[&[&vf[..]], parts].concat())
}
// @end

// @step iv
fn iv_for(i: u64) -> [u8; 8] {
    IV0.wrapping_add(i).to_be_bytes() // @note One more for each sample. The rule is only that no IV repeats under one key.
}
// @end

// @step encrypt
fn lock(sample: &[u8], iv: &[u8; 8]) -> Vec<u8> {
    let counter = [&iv[..], &[0u8; 8]].concat(); // @note The 16-byte counter block: the 8-byte IV, then an 8-byte block counter that starts at 0 for every sample.
    encrypt(Cipher::aes_128_ctr(), &KEY, Some(&counter), sample).unwrap() // @note Counter mode makes a keystream and XORs it in: same length out as in, and the same call unlocks it.
}
// @end

// @step protection
fn protection() -> (Vec<u8>, Vec<u8>) {
    let tenc = full_box("tenc", 0, 0, &[&[0, 0, 1, 8], &KID]); // @note is_protected 1, per-sample IV size 8, then the key ID. A player reads the key ID from here.
    let pssh = full_box("pssh", 1, 0, &[&COMMON_SYSTEM_ID, &u32b(1), &KID, &u32b(0)]); // @note Version 1 lists key IDs itself. System ID, one key ID, no system data: enough for Clear Key.
    (tenc, pssh)
}
// @end

// @step segment
struct Segment { moof: Vec<u8>, trun: Vec<u8>, saiz: Vec<u8>, saio: Vec<u8>, senc: Vec<u8>, mdat: Vec<u8>, data_offset: usize, iv_offset: usize }

fn make(locked: &[Vec<u8>], ivs: &[[u8; 8]], data_offset: usize, iv_offset: usize) -> Segment {
    let per_sample: Vec<Vec<u8>> = locked.iter().enumerate().flat_map(|(i, s)| [u32b(1000), u32b(s.len()), u32b(if i == 0 { 0x02000000 } else { 0x01010000 })]).collect(); // @note Per sample: duration, size, flags (the first is a keyframe).
    let mut owned = vec![u32b(locked.len()), u32b(data_offset)];
    owned.extend(per_sample);
    let trun_parts: Vec<&[u8]> = owned.iter().map(|v| v.as_slice()).collect();
    let trun = full_box("trun", 0, 0x701, &trun_parts);
    let sizes: Vec<u8> = ivs.iter().map(|iv| iv.len() as u8).collect();
    let saiz = full_box("saiz", 0, 0, &[&[0], &u32b(ivs.len()), &sizes]);
    let saio = full_box("saio", 0, 0, &[&u32b(1), &u32b(iv_offset)]);
    let flat_ivs: Vec<u8> = ivs.concat();
    let senc = full_box("senc", 0, 0, &[&u32b(ivs.len()), &flat_ivs]); // @note Sample auxiliary info: here only the 8-byte IV of each sample.
    let traf = boxed("traf", &[&full_box("tfhd", 0, 0x020000, &[&u32b(1)]), &full_box("tfdt", 0, 0, &[&u32b(0)]), &trun, &saiz, &saio, &senc]);
    let moof = boxed("moof", &[&full_box("mfhd", 0, 0, &[&u32b(1)]), &traf]);
    let data: Vec<u8> = locked.concat();
    Segment { moof, trun, saiz, saio, senc, mdat: boxed("mdat", &[&data]), data_offset, iv_offset }
}

fn segment(locked: &[Vec<u8>], ivs: &[[u8; 8]]) -> Segment {
    let size = make(locked, ivs, 0, 0).moof.len(); // @note The moof's size does not depend on the offsets, so measure it first, then fill them in.
    let senc_len = make(locked, ivs, size + 8, 0).senc.len();
    let iv_start = size - senc_len + 16; // the first IV sits after senc's header, version and count: 8 + 4 + 4 bytes
    make(locked, ivs, size + 8, iv_start) // @note trun's data offset counts from the start of the moof to the first byte after the mdat header. saio counts from the start of the moof to the first IV.
}
// @end

// @step show
fn main() {
    let ivs: Vec<[u8; 8]> = (0..3).map(iv_for).collect();
    let locked: Vec<Vec<u8>> = SAMPLES.iter().enumerate().map(|(i, s)| lock(s.as_bytes(), &ivs[i])).collect();
    let (tenc, pssh) = protection();
    let s = segment(&locked, &ivs);
    println!("tenc {}: {}", tenc.len(), hex(&tenc));
    println!("pssh {}: {}", pssh.len(), hex(&pssh));
    for (i, text) in SAMPLES.iter().enumerate() {
        println!("sample {i}: iv {} clear \"{text}\" locked {}", hex(&ivs[i]), hex(&locked[i]));
    }
    for (name, b) in [("trun", &s.trun), ("saiz", &s.saiz), ("saio", &s.saio), ("senc", &s.senc), ("mdat", &s.mdat)] {
        println!("{name} {}: {}", b.len(), hex(b));
    }
    println!("segment {} bytes: moof {}, mdat {}", s.moof.len() + s.mdat.len(), s.moof.len(), s.mdat.len());
    println!("trun data offset {} = moof {} + 8; saio offset {} points at {}", s.data_offset, s.moof.len(), s.iv_offset, hex(&s.moof[s.iv_offset..s.iv_offset + 8]));
    let back: Vec<String> = locked.iter().enumerate().map(|(i, l)| String::from_utf8(lock(l, &ivs[i])).unwrap()).collect(); // @note The same function with the same IV gives the clear text back.
    println!("unlocked: {}", back.join(" | "));
}
// @end
