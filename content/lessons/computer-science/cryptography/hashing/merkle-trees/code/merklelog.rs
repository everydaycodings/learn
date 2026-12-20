// An append-only log kept as a Merkle tree: inclusion proofs, consistency proofs, and what the checks refuse.
// The tree and both checks follow RFC 9162 section 2.1 (the same tree as RFC 6962). Hashes are written as hex text.
// Cargo.toml: sha2 = "=0.10.8", hex = "=0.4.3"
use sha2::{Digest, Sha256};

const TEXTS: [&str; 11] = ["alpha", "bravo", "charlie", "delta", "echo", "foxtrot", "golf", "hotel", "india", "juliet", "kilo"]; // a.txt to k.txt

// @step tree
fn sha(prefix: u8, parts: &[&[u8]]) -> String {
    let mut h = Sha256::new();
    h.update([prefix]);
    for p in parts {
        h.update(p);
    }
    hex::encode(h.finalize())
}

fn leaf_hash(data: &[u8]) -> String {
    sha(0x00, &[data]) // @note The 00 tag marks a file.
}

fn node_hash(l: &str, r: &str) -> String {
    sha(0x01, &[&hex::decode(l).unwrap(), &hex::decode(r).unwrap()]) // @note The 01 tag marks a pair.
}

fn split(n: usize) -> usize {
    let mut k = 1;
    while k * 2 < n {
        k *= 2;
    }
    k // @note The largest power of two below n.
}

fn root(hs: &[String]) -> String {
    if hs.len() == 1 {
        return hs[0].clone();
    }
    let k = split(hs.len());
    node_hash(&root(&hs[..k]), &root(&hs[k..]))
}
// @end

// @step inclusion
fn inclusion_path(m: usize, hs: &[String]) -> Vec<String> {
    if hs.len() == 1 {
        return vec![];
    }
    let k = split(hs.len());
    let (mut path, hash) = if m < k { (inclusion_path(m, &hs[..k]), root(&hs[k..])) } else { (inclusion_path(m - k, &hs[k..]), root(&hs[..k])) }; // @note Only hashes travel. Which side each one is on is worked out from the index and the size.
    path.push(hash);
    path
}

fn verify_inclusion(index: usize, size: usize, leaf: &str, path: &[String], trusted: &str) -> bool {
    if index >= size {
        return false; // @note A position past the end is refused before any hashing.
    }
    let (mut fn_, mut sn, mut r) = (index, size - 1, leaf.to_string()); // @note fn follows the leaf's position, sn follows the last leaf's. They show the side at each level.
    for p in path {
        if sn == 0 {
            return false; // @note The proof has more hashes than the tree is tall.
        }
        if fn_ & 1 == 1 || fn_ == sn {
            r = node_hash(p, &r); // @note The sibling is on the left. (When fn equals sn, the sibling is a hash of a smaller left part.)
            while fn_ & 1 == 0 && fn_ != 0 {
                fn_ >>= 1; // @note Skip the levels where this branch had no sibling at all.
                sn >>= 1;
            }
        } else {
            r = node_hash(&r, p);
        }
        fn_ >>= 1;
        sn >>= 1;
    }
    sn == 0 && r == trusted // @note The proof must use up exactly the right number of hashes, and reach the trusted root.
}
// @end

// @step consistency
fn consistency_proof(m: usize, hs: &[String], known: bool) -> Vec<String> {
    if m == hs.len() {
        return if known { vec![] } else { vec![root(hs)] };
    }
    let k = split(hs.len());
    let (mut proof, hash) = if m <= k { (consistency_proof(m, &hs[..k], known), root(&hs[k..])) } else { (consistency_proof(m - k, &hs[k..], false), root(&hs[..k])) }; // @note The old tree is either the left part of the new one, or its left part plus something inside the right part.
    proof.push(hash);
    proof
}

fn verify_consistency(first: usize, second: usize, first_root: &str, second_root: &str, proof: &[String]) -> bool {
    if !(first > 0 && first < second) || proof.is_empty() {
        return false;
    }
    let mut path = proof.to_vec();
    if first & (first - 1) == 0 {
        path.insert(0, first_root.to_string()); // @note When the old size is a power of two, the old root is itself one of the nodes.
    }
    let (mut fn_, mut sn) = (first - 1, second - 1);
    while fn_ & 1 == 1 {
        fn_ >>= 1;
        sn >>= 1;
    }
    let (mut fr, mut sr) = (path[0].clone(), path[0].clone()); // @note Rebuild BOTH roots from the same hashes: the old one and the new one.
    for c in &path[1..] {
        if sn == 0 {
            return false;
        }
        if fn_ & 1 == 1 || fn_ == sn {
            fr = node_hash(c, &fr);
            sr = node_hash(c, &sr);
            while fn_ & 1 == 0 && fn_ != 0 {
                fn_ >>= 1;
                sn >>= 1;
            }
        } else {
            sr = node_hash(&sr, c);
        }
        fn_ >>= 1;
        sn >>= 1;
    }
    fr == first_root && sr == second_root && sn == 0 // @note Both rebuilt roots must match the heads we hold, and the proof must be used up.
}
// @end

fn word(ok: bool) -> &'static str {
    if ok { "accepted" } else { "refused" }
}

fn main() {
    let leaves: Vec<String> = TEXTS.iter().map(|t| leaf_hash(t.as_bytes())).collect();
    let head5 = root(&leaves[..5]); // @note A head is what we saved when the log had that many entries.
    let head8 = root(&leaves[..8]);
    let head11 = root(&leaves);
    println!("head at 5 entries  : {head5}");
    println!("head at 8 entries  : {head8}");
    println!("head at 11 entries : {head11}");
    let p2 = inclusion_path(2, &leaves);
    let p10 = inclusion_path(10, &leaves);
    println!("c.txt in 11 : proof length {}, {}", p2.len(), word(verify_inclusion(2, 11, &leaves[2], &p2, &head11)));
    println!("k.txt in 11 : proof length {}, {}", p10.len(), word(verify_inclusion(10, 11, &leaves[10], &p10, &head11)));
    let c58 = consistency_proof(5, &leaves[..8], true);
    let c811 = consistency_proof(8, &leaves, true);
    println!("5 -> 8      : proof length {}, {}", c58.len(), word(verify_consistency(5, 8, &head5, &head8, &c58)));
    println!("8 -> 11     : proof length {}, {}", c811.len(), word(verify_consistency(8, 11, &head8, &head11, &c811)));

    // @step attacks
    println!("attacks");
    let forged = leaf_hash(b"charlie!");
    println!("  edited file charlie!         : {}", word(verify_inclusion(2, 11, &forged, &p2, &head11)));
    println!("  real file at index 3         : {}", word(verify_inclusion(3, 11, &leaves[2], &p2, &head11)));
    println!("  index 11 in a log of 11      : {}", word(verify_inclusion(11, 11, &leaves[10], &p10, &head11)));
    println!("  one hash cut from the proof  : {}", word(verify_inclusion(2, 11, &leaves[2], &p2[1..], &head11)));
    let longer = [p2.clone(), vec![leaves[0].clone()]].concat();
    println!("  one hash added to the proof  : {}", word(verify_inclusion(2, 11, &leaves[2], &longer, &head11)));
    let inner = [hex::decode(root(&leaves[0..2])).unwrap(), hex::decode(root(&leaves[2..4])).unwrap()].concat(); // @note 64 bytes: the two children of the node above leaves 0 to 3.
    println!("  two child hashes as a file   : {}", word(verify_inclusion(0, 11, &leaf_hash(&inner), &[root(&leaves[4..8]), root(&leaves[8..])], &head11)));
    let mut evil = leaves.clone();
    evil[2] = leaf_hash(b"evil");
    println!("  evil.txt with its own root   : {}", word(verify_inclusion(2, 11, &evil[2], &inclusion_path(2, &evil), &head11))); // @note We check against OUR saved head. The root that arrives with the proof is never used.
    let mut rewritten = leaves.clone();
    rewritten[0] = leaf_hash(b"alpha!");
    println!("  history rewritten (a.txt)    : {}", word(verify_consistency(8, 11, &head8, &root(&rewritten), &consistency_proof(8, &rewritten, true))));
    let doubled = [leaves[..3].to_vec(), vec![leaves[2].clone()]].concat();
    println!("  [a,b,c] and [a,b,c,c]        : {}", if root(&leaves[..3]) == root(&doubled) { "same root" } else { "different roots" });
    // @end
}
