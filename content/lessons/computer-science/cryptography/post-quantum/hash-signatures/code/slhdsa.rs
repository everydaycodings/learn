// A Merkle tree of Lamport keys: one public key, four signatures. The shape of XMSS and LMS, at lesson size.
// Real systems use a vetted SLH-DSA (FIPS 205) or LMS/XMSS (RFC 8554, RFC 8391, SP 800-208) library, never this.
use sha2::{Digest, Sha256};
use std::collections::HashMap;

fn sha(b: &[u8]) -> Vec<u8> { Sha256::digest(b).to_vec() }
fn hx(b: &[u8]) -> String { b.iter().map(|x| format!("{:02x}", x)).collect() }
fn word(ok: bool) -> &'static str { if ok { "accepted" } else { "rejected" } }
const SEED: &[u8] = b"learn-hash-signatures";
const N: usize = 8; // @note Digest bits per one-time key, as in the Lamport listing.
const HEIGHT: usize = 2; // @note The tree has 2 levels above the leaves, so 2 x 2 = 4 one-time keys.

type OneTime = Vec<[Vec<u8>; 2]>;

// @step keygen
fn secret(leaf: usize, i: usize, b: usize) -> Vec<u8> {
    sha(&[SEED, &[leaf as u8, i as u8, b as u8]].concat()) // @note The same derivation as before, with the leaf number added so every leaf has its own secrets.
}
fn leaf_of(p: &OneTime) -> Vec<u8> { // @note A leaf is the hash of a whole one-time public key, with a 0 in front.
    let mut buf = vec![0u8];
    for pair in p { buf.extend(&pair[0]); buf.extend(&pair[1]); }
    sha(&buf)
}
fn pair_of(l: &[u8], r: &[u8]) -> Vec<u8> { sha(&[&[1u8], l, r].concat()) } // @note A parent is the hash of its two children, with a 1 in front, as in the Merkle tree lesson.

struct Tree { sk: Vec<OneTime>, pk: Vec<OneTime>, levels: Vec<Vec<Vec<u8>>>, root: Vec<u8> } // @note One Lamport key pair per leaf, and every level of hashes above them.

fn keygen() -> Tree {
    let sk: Vec<OneTime> = (0..1 << HEIGHT).map(|leaf| (0..N).map(|i| [secret(leaf, i, 0), secret(leaf, i, 1)]).collect()).collect();
    let pk: Vec<OneTime> = sk.iter().map(|k| k.iter().map(|p| [sha(&p[0]), sha(&p[1])]).collect()).collect();
    let mut levels = vec![pk.iter().map(leaf_of).collect::<Vec<_>>()];
    while levels.last().unwrap().len() > 1 {
        let cur = levels.last().unwrap();
        let next = cur.chunks(2).map(|c| pair_of(&c[0], &c[1])).collect(); // @note Hash neighbours in pairs until one hash is left.
        levels.push(next);
    }
    let root = levels.last().unwrap()[0].clone(); // @note The root is the whole public key: 32 bytes, however many one-time keys sit under it.
    Tree { sk, pk, levels, root }
}
// @end

fn digest_bits(message: &str) -> Vec<usize> {
    let d = sha(message.as_bytes());
    (0..N).map(|i| ((d[i >> 3] >> (7 - (i & 7))) & 1) as usize).collect()
}

#[derive(Clone)]
struct Sig { index: i64, sig: Vec<Vec<u8>>, pk: OneTime, path: Vec<Vec<u8>> }

// @step sign
struct Signer { tree: Tree, counter: usize } // @note The signer's state: the next unused leaf. It must never go backwards.

impl Signer {
    fn sign(&mut self, message: &str) -> Option<Sig> {
        if self.counter >= 1 << HEIGHT { return None; } // @note Every one-time key is used. A stateful scheme stops here.
        let index = self.counter;
        self.counter += 1; // @note Move the counter before the signature leaves the signer.
        Some(self.sign_at(index, message))
    }
    fn sign_at(&self, index: usize, message: &str) -> Sig {
        let sig = digest_bits(message).iter().enumerate().map(|(i, &b)| self.tree.sk[index][i][b].clone()).collect(); // @note The one-time signature, as in the Lamport listing.
        let path = (0..HEIGHT).map(|h| self.tree.levels[h][(index >> h) ^ 1].clone()).collect(); // @note The sibling hash at each level: what the verifier needs to climb to the root.
        Sig { index: index as i64, sig, pk: self.tree.pk[index].clone(), path }
    }
}
// @end

// @step verify
fn verify(root: &[u8], message: &str, s: &Sig) -> bool {
    if s.index < 0 || s.index >= 1 << HEIGHT { return false; } // @note The index must be one of the real leaves. -1 and 4 are refused.
    if s.path.len() != HEIGHT || s.sig.len() != N || s.pk.len() != N { return false; } // @note A path or signature of the wrong length is refused.
    let ok = digest_bits(message).iter().enumerate().all(|(i, &b)| s.sig[i].len() == 32 && sha(&s.sig[i]) == s.pk[i][b]); // @note First the Lamport check against the public key that came with the signature.
    if !ok { return false; }
    let mut cur = leaf_of(&s.pk); // @note Then climb: is that public key one of the leaves under the root?
    for (h, sib) in s.path.iter().enumerate() {
        cur = if (s.index >> h) & 1 == 0 { pair_of(&cur, sib) } else { pair_of(sib, &cur) }; // @note The index, not the sender, says whether the sibling is on the left or the right.
    }
    cur == root
}
// @end

fn main() {
    let mut signer = Signer { tree: keygen(), counter: 0 };
    let root = signer.tree.root.clone();
    println!("root       : {}", hx(&root));
    println!("signature  : {} bytes = 8 secrets + 16 hashes + 2 path hashes, 32 bytes each", N * 32 + 2 * N * 32 + HEIGHT * 32);
    let messages = ["PAY BOB 5", "PAY BOB 6", "PAY BOB 7", "PAY BOB 8"];
    let signed: Vec<Sig> = messages.iter().map(|m| signer.sign(m).unwrap()).collect();
    for (i, s) in signed.iter().enumerate() {
        println!("sign {}     : index {} {} {}", i, s.index, messages[i], word(verify(&root, messages[i], s)));
    }
    println!("fifth      : {}", if signer.sign("PAY BOB 9").is_none() { "refused, all 4 keys used" } else { "signed" });
    let s1 = signed[1].clone();
    let with = |f: &dyn Fn(&mut Sig)| { let mut c = s1.clone(); f(&mut c); word(verify(&root, messages[1], &c)) };
    println!("wrong text : {}", word(verify(&root, "PAY BOB 5", &s1)));
    println!("index -1   : {}", with(&|s| s.index = -1));
    println!("index 4    : {}", with(&|s| s.index = 4));
    println!("index moved: {}", with(&|s| s.index = 0));
    println!("empty path : {}", with(&|s| s.path = vec![]));
    println!("short path : {}", with(&|s| { s.path.remove(0); }));
    println!("bad path   : {}", with(&|s| s.path[0][0] ^= 1));

    // @step reuse
    signer.counter = 0; // @note A backup of the counter is restored. The signer forgets that leaf 0 was used.
    let again = signer.sign("PAY EVE 500").unwrap(); // @note Leaf 0 signs a second, different message.
    println!("restored   : index {} signs a second message, {}", again.index, word(verify(&root, "PAY EVE 500", &again)));
    let mut has = [[false; 2]; N];
    let mut secrets: HashMap<(usize, usize), Vec<u8>> = HashMap::new();
    for (m, s) in [("PAY BOB 5", &signed[0]), ("PAY EVE 500", &again)] {
        for (i, &v) in digest_bits(m).iter().enumerate() {
            has[i][v] = true; // @note Anyone who saw both signatures holds these secrets.
            secrets.insert((i, v), s.sig[i].clone());
        }
    }
    for c in 1.. {
        let m = format!("PAY MALLORY 500 #{}", c); // @note The attacker looks for a message whose digest needs only secrets they hold.
        let bits = digest_bits(&m);
        if !bits.iter().enumerate().all(|(i, &v)| has[i][v]) { continue; }
        let mut forged = again.clone();
        forged.sig = bits.iter().enumerate().map(|(i, &v)| secrets[&(i, v)].clone()).collect(); // @note Same leaf, same path, same public key. Only the revealed secrets change.
        println!("forged     : {} {} (never signed by the owner)", m, word(verify(&root, &m, &forged)));
        break;
    }
    // @end
}
