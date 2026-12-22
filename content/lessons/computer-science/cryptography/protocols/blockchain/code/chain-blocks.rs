// A tiny blockchain: blocks linked by hashes, a Merkle root of transactions, proof of work, and a checker.
// Each block's hash is SHA-256 of "previous hash | Merkle root | nonce". A block counts only if its hash starts with K zero bits.
// Cargo.toml: sha2 = "=0.10.8", hex = "=0.4.3"
use sha2::{Digest, Sha256};

const K: u32 = 8; // difficulty: the hash must start with 8 zero bits, two hex zeros

type Block = (String, Vec<String>, u64); // previous hash, transactions, nonce

// @step hash
fn sha(text: &str) -> String {
    hex::encode(Sha256::digest(text.as_bytes()))
}

fn zero_bits(h: &str) -> u32 {
    let mut n = 0;
    for c in h.chars() {
        let v = c.to_digit(16).unwrap();
        if v == 0 {
            n += 4; // @note A hex zero is four zero bits.
        } else {
            return n + 4 - (32 - v.leading_zeros()); // @note Inside the first other digit, count the zeros in front of its first 1.
        }
    }
    n
}

fn merkle_root(txs: &[String]) -> String {
    if txs.is_empty() {
        return sha(""); // @note An empty block still has a root, so the checker never crashes on it.
    }
    let mut level: Vec<String> = txs.iter().map(|t| sha(t)).collect();
    while level.len() > 1 {
        if level.len() % 2 == 1 {
            level.push(level[level.len() - 1].clone()); // @note A lone last hash is paired with itself.
        }
        level = level.chunks(2).map(|p| sha(&format!("{}{}", p[0], p[1]))).collect();
    }
    level[0].clone()
}

fn block_hash(prev: &str, txs: &[String], nonce: u64) -> String {
    sha(&format!("{}|{}|{}", prev, merkle_root(txs), nonce)) // @note Three things go in: the link, the transactions (as one root) and the nonce.
}
// @end

// @step mine
fn mine(prev: &str, txs: &[String], k: u32) -> u64 {
    let mut nonce = 0;
    while zero_bits(&block_hash(prev, txs, nonce)) < k {
        nonce += 1; // @note No shortcut exists: try the next number. On average 2 to the power k tries.
    }
    nonce
}
// @end

// @step verify
fn first_bad(blocks: &[Block], k: u32) -> String {
    for (i, (prev, txs, nonce)) in blocks.iter().enumerate() {
        let before = if i == 0 { "0".repeat(64) } else { block_hash(&blocks[i - 1].0, &blocks[i - 1].1, blocks[i - 1].2) };
        if *prev != before {
            return format!("block {} (link)", i + 1); // @note This block points at a hash that is not the block before it.
        }
        if zero_bits(&block_hash(prev, txs, *nonce)) < k {
            return format!("block {} (work)", i + 1); // @note The block's own hash does not start with k zero bits. k comes from the checker, never from the block.
        }
    }
    "none".to_string()
}
// @end

// @step run
fn main() {
    let txs_all: Vec<Vec<String>> = [
        vec!["alice pays bob 5", "bob pays carol 2"],
        vec!["carol pays dave 1"],
        vec!["dave pays alice 1", "alice pays erin 3"],
        vec!["erin pays bob 2"],
    ]
    .iter()
    .map(|b| b.iter().map(|t| t.to_string()).collect())
    .collect();
    let zero = "0".repeat(64);

    let mut blocks: Vec<Block> = vec![];
    let mut tries: Vec<u64> = vec![];
    let mut prev = zero.clone();
    for (i, txs) in txs_all.iter().enumerate() {
        let nonce = mine(&prev, txs, K);
        blocks.push((prev.clone(), txs.clone(), nonce));
        prev = block_hash(&prev, txs, nonce);
        tries.push(nonce + 1);
        println!("block {}: nonce {}, hash {}, tries {}", i + 1, nonce, &prev[..12], nonce + 1);
    }
    println!("first bad block, as mined          : {}", first_bad(&blocks, K));

    let edited = vec!["carol pays dave 100".to_string()];
    let mut forged = blocks.clone();
    forged[1].1 = edited.clone();
    println!("block 2 edited, nonce kept         : {}", first_bad(&forged, K));

    let first = block_hash(&blocks[0].0, &blocks[0].1, blocks[0].2);
    let mut alone = blocks.clone();
    alone[1] = (first.clone(), edited.clone(), mine(&first, &edited, K));
    println!("block 2 mined again, rest kept     : {}", first_bad(&alone, K));

    let mut relinked = vec![blocks[0].clone()]; // fix every link but do no work
    prev = first.clone();
    for (j, b) in blocks.iter().enumerate().skip(1) {
        let txs = if j == 1 { edited.clone() } else { b.1.clone() };
        relinked.push((prev.clone(), txs.clone(), b.2));
        prev = block_hash(&prev, &txs, b.2);
    }
    println!("links fixed, no work done          : {}", first_bad(&relinked, K));
    println!("same chain, checker told K = 0     : {} (so never read K from the block)", first_bad(&relinked, 0));

    let mut redo = vec![blocks[0].clone()];
    let mut spent = 0;
    prev = first;
    for (j, txs) in txs_all.iter().enumerate().skip(1) {
        let txs = if j == 1 { &edited } else { txs };
        let nonce = mine(&prev, txs, K);
        redo.push((prev.clone(), txs.clone(), nonce));
        prev = block_hash(&prev, txs, nonce);
        spent += nonce + 1;
    }
    println!("blocks 2 to 4 mined again          : {}, {} tries (the honest blocks 2 to 4 took {})", first_bad(&redo, K), spent, tries[1..].iter().sum::<u64>());
    println!("empty list of blocks               : {}", first_bad(&[], K));
}
// @end
