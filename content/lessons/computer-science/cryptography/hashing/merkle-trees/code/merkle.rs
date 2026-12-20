// A Merkle tree over eight small files: leaf hashes, pair hashes, the root, a proof for one file, and the check.
// Tree shape and tag bytes follow RFC 9162 section 2.1 (the same as RFC 6962). Hashes are written as hex text.
// Cargo.toml: sha2 = "=0.10.8", hex = "=0.4.3"
use sha2::{Digest, Sha256};

const FILES: [(&str, &str); 8] = [("a.txt", "alpha"), ("b.txt", "bravo"), ("c.txt", "charlie"), ("d.txt", "delta"), ("e.txt", "echo"), ("f.txt", "foxtrot"), ("g.txt", "golf"), ("h.txt", "hotel")];

// @step leaf
fn leaf_hash(data: &[u8]) -> String {
    let mut h = Sha256::new();
    h.update([0x00]); // @note The 00 tag goes in front, so a hashed file can never be mistaken for a hashed pair.
    h.update(data);
    hex::encode(h.finalize())
}
// @end

// @step node
fn node_hash(left: &str, right: &str) -> String {
    let mut h = Sha256::new();
    h.update([0x01]); // @note The 01 tag, then the two 32-byte hashes. Order matters: left first.
    h.update(hex::decode(left).unwrap());
    h.update(hex::decode(right).unwrap());
    hex::encode(h.finalize())
}
// @end

// @step root
fn root(hashes: &[String]) -> String {
    if hashes.len() == 1 {
        return hashes[0].clone(); // @note One hash left: that is the root of a tree with one leaf.
    }
    let mut k = 1;
    while k * 2 < hashes.len() {
        k *= 2; // @note k is the largest power of two below the count. 8 leaves split 4 and 4, and 5 leaves split 4 and 1.
    }
    node_hash(&root(&hashes[..k]), &root(&hashes[k..])) // @note Each side becomes one hash, and the two are paired.
}
// @end

// @step proof
fn proof(index: usize, hashes: &[String]) -> Vec<(&'static str, String)> {
    if hashes.len() == 1 {
        return vec![]; // @note A single leaf needs no help: it is the root.
    }
    let mut k = 1;
    while k * 2 < hashes.len() {
        k *= 2;
    }
    let (mut steps, step) = if index < k {
        (proof(index, &hashes[..k]), ("right", root(&hashes[k..]))) // @note The leaf is in the left half, so the whole right half is folded into one hash and handed over.
    } else {
        (proof(index - k, &hashes[k..]), ("left", root(&hashes[..k]))) // @note The leaf is in the right half, so the left half is handed over, and it sits on the left.
    };
    steps.push(step);
    steps
}
// @end

// @step verify
fn verify(data: &[u8], steps: &[(&str, String)], expected: &str) -> bool {
    let mut h = leaf_hash(data); // @note Start from the file itself, never from a hash the sender supplies.
    for (side, sibling) in steps {
        h = if *side == "left" { node_hash(sibling, &h) } else { node_hash(&h, sibling) }; // @note Climb one level per step. The side says whether the sibling goes on the left or the right.
    }
    h == expected // @note The root must come from a place you trust, not from the sender of the proof.
}
// @end

fn accepted(b: bool) -> &'static str {
    if b { "accepted" } else { "rejected" }
}

fn main() {
    let hashes: Vec<String> = FILES.iter().map(|(_, text)| leaf_hash(text.as_bytes())).collect();
    let top = root(&hashes);
    println!("leaf c.txt       : {}", hashes[2]);
    println!("pair a.txt+b.txt : {}", node_hash(&hashes[0], &hashes[1]));
    println!("root of 8 files  : {top}");
    let steps = proof(2, &hashes);
    println!("proof for c.txt, index 2: {} hashes, {} bytes", steps.len(), steps.len() * 32);
    for (side, sibling) in &steps {
        println!("  {side:<5} {sibling}");
    }
    println!("verify charlie   : {}", accepted(verify(b"charlie", &steps, &top)));
    println!("verify charlie!  : {}", accepted(verify(b"charlie!", &steps, &top)));
    let swapped: Vec<(&str, String)> = steps.iter().map(|(s, h)| (if *s == "left" { "right" } else { "left" }, h.clone())).collect();
    println!("verify, sides swapped : {}", accepted(verify(b"charlie", &swapped, &top)));
    println!("root of 5 files  : {}", root(&hashes[..5]));
}
