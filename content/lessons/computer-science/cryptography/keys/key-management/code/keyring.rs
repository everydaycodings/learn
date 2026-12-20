// A small key ring for envelope encryption, with real random keys: encrypt, open, rotate, rewrap, retire.
// AES-GCM and the random bytes come from the aes-gcm crate (RustCrypto). Run it: every attack at the end must print "rejected".
// Cargo.toml:  aes-gcm = "0.10.3"
use aes_gcm::aead::rand_core::RngCore;
use aes_gcm::aead::{Aead, KeyInit, OsRng, Payload};
use aes_gcm::Aes128Gcm;
use std::collections::BTreeMap;

const NONCE: usize = 12;
const KEY: usize = 16;
const TAG: usize = 16;
const WRAPPED: usize = NONCE + KEY + TAG;
const HEADER: usize = 1 + WRAPPED + NONCE;

fn random(n: usize) -> Vec<u8> {
    let mut b = vec![0u8; n];
    OsRng.fill_bytes(&mut b); // @note The operating system's generator.
    b
}

fn locked(key: &[u8], aad: &[u8], data: &[u8]) -> Vec<u8> {
    let nonce = random(NONCE); // @note A fresh random nonce for every call. Safe up to 2^32 calls under one key (NIST SP 800-38D).
    let sealed = Aes128Gcm::new(key.into()).encrypt(nonce.as_slice().into(), Payload { msg: data, aad }).expect("seal");
    [nonce, sealed].concat()
}

fn unlocked(key: &[u8], aad: &[u8], blob: &[u8]) -> Option<Vec<u8>> {
    Aes128Gcm::new(key.into()).decrypt(blob[..NONCE].into(), Payload { msg: &blob[NONCE..], aad }).ok() // @note The tag is checked first. Nothing comes back if it fails.
}

fn aad_of(id: u8, context: &str) -> Vec<u8> {
    [&[id][..], context.as_bytes()].concat()
}

// @step ring
struct KeyRing {
    keys: BTreeMap<u8, Vec<u8>>,
    primary: u8,
}

impl KeyRing {
    fn new() -> Self {
        KeyRing { keys: BTreeMap::from([(1, random(KEY))]), primary: 1 } // @note In production the main keys live in a KMS or HSM and never reach this process. Here they are random bytes in memory.
    }

    fn ids(&self) -> String {
        format!("{:?}", self.keys.keys().collect::<Vec<_>>())
    }
    // @end

    // @step encrypt
    fn encrypt(&self, context: &str, plaintext: &[u8]) -> Vec<u8> {
        let dek = random(KEY); // @note A new data key for every file, from the operating system's generator.
        let wrapped = locked(&self.keys[&self.primary], &aad_of(self.primary, context), &dek); // @note The key id and the context are bound to the wrapped key.
        [&[self.primary][..], &wrapped, &locked(&dek, context.as_bytes(), plaintext)].concat() // @note Key id, wrapped key, then the file with its own nonce and tag.
    }
    // @end

    // @step decrypt
    fn decrypt(&self, context: &str, record: &[u8]) -> Result<Vec<u8>, String> {
        if record.len() < HEADER + TAG {
            return Err("too short to be a record".into());
        }
        let id = record[0];
        let kek = self.keys.get(&id).ok_or(format!("key version {id} is not in the ring"))?; // @note A retired version is gone. The record names it, the ring cannot help.
        let dek = unlocked(kek, &aad_of(id, context), &record[1..1 + WRAPPED]).ok_or("the wrapped key was rejected")?;
        unlocked(&dek, context.as_bytes(), &record[1 + WRAPPED..]).ok_or_else(|| "the file was rejected".to_string())
    }
    // @end

    // @step rotate
    fn add_key(&mut self) -> u8 {
        let version = self.keys.keys().max().unwrap() + 1;
        self.keys.insert(version, random(KEY)); // @note Adding a key changes nothing yet: the primary is still the old one.
        version
    }

    fn make_primary(&mut self, version: u8) {
        assert!(self.keys.contains_key(&version));
        self.primary = version; // @note From now on new files use this version. Old ones still open with the version written in them.
    }

    fn rewrap(&self, context: &str, record: &[u8]) -> Result<Vec<u8>, String> {
        self.decrypt(context, record)?;
        let id = record[0];
        let dek = unlocked(&self.keys[&id], &aad_of(id, context), &record[1..1 + WRAPPED]).unwrap();
        let wrapped = locked(&self.keys[&self.primary], &aad_of(self.primary, context), &dek); // @note Only the small data key is wrapped again. The file bytes are not touched.
        Ok([&[self.primary][..], &wrapped, &record[1 + WRAPPED..]].concat())
    }

    fn retire(&mut self, version: u8, records: &[&Vec<u8>]) -> Result<(), String> {
        let users = records.iter().filter(|r| r[0] == version).count();
        if version == self.primary || !self.keys.contains_key(&version) || users > 0 {
            return Err(if users > 0 { format!("{users} records still use it") } else { "not retirable".into() }); // @note Never remove a version while something is stored under it.
        }
        self.keys.remove(&version);
        Ok(())
    }
}
// @end

// @step demo
fn main() {
    let mut ring = KeyRing::new();
    let files = [
        ("ana", "cust=ana;file=1", "sunrise on the beach"),
        ("ben", "cust=ben;file=2", "birthday cake, candles lit"),
        ("cy", "cust=cy;file=3", "mountain trail in fog"),
        ("ana 2", "cust=ana;file=4", "sunrise again"),
    ];
    let ctx = |i: usize| files[i].1;
    let mut store: Vec<Vec<u8>> = (0..3).map(|i| ring.encrypt(files[i].1, files[i].2.as_bytes())).collect();
    for i in 0..3 {
        println!("{:<19}: {} bytes, key id {}", format!("sealed {}", files[i].0), store[i].len(), store[i][0]);
    }
    let yes = |b: bool| if b { "yes" } else { "no" };
    println!("two seals differ   : {}", yes(ring.encrypt(files[0].1, files[0].2.as_bytes()) != store[0])); // @note Same file, same key, different bytes: the nonces are fresh.
    println!("ana opens          : {}", String::from_utf8(ring.decrypt(ctx(0), &store[0]).unwrap()).unwrap());
    let backup = store[0].clone(); // @note A copy that a backup system took before the rotation.

    let version = ring.add_key();
    ring.make_primary(version);
    println!("{:<19}: ring holds {}, primary {}", format!("rotate to v{version}"), ring.ids(), ring.primary);
    println!("old ana still opens: {}", yes(ring.decrypt(ctx(0), &store[0]).is_ok()));
    store.push(ring.encrypt(files[3].1, files[3].2.as_bytes()));
    println!("new upload key id  : {}", store[3][0]);
    if let Err(e) = ring.retire(1, &store.iter().collect::<Vec<_>>()) {
        println!("retire v1 now      : refused, {e}"); // @note The guard from the exercises. Three files still name version 1.
    }

    let before: Vec<Vec<u8>> = store.iter().map(|r| r[HEADER..].to_vec()).collect();
    let mut moved = 0;
    for i in 0..store.len() {
        if store[i][0] != ring.primary {
            store[i] = ring.rewrap(ctx(i), &store[i]).unwrap();
            moved += 1;
        }
    }
    let same = store.iter().zip(&before).all(|(r, b)| &r[HEADER..] == b.as_slice());
    let mut now: Vec<u8> = store.iter().map(|r| r[0]).collect();
    now.sort();
    now.dedup();
    println!("rewrapped          : {moved} records, key ids now {now:?}, locked files unchanged: {}", yes(same));

    println!("-- attacks that must fail --");
    let (ana, ben) = (store[0].clone(), store[1].clone());
    let verdict = |r: Result<Vec<u8>, String>| format!("rejected ({})", r.unwrap_err());
    println!("moved to ben's slot: {}", verdict(ring.decrypt(ctx(1), &ana))); // @note Ana's whole record read as Ben's file. The context bound to the wrapped key does not match.
    println!("key id edited to 1 : {}", verdict(ring.decrypt(ctx(0), &[&[1u8][..], &ana[1..]].concat()))); // @note A different version is chosen, and the wrong main key cannot unwrap.
    let mut flipped = ana.clone();
    flipped[HEADER] ^= 1;
    println!("one bit flipped    : {}", verdict(ring.decrypt(ctx(0), &flipped)));
    println!("ben's key in ana   : {}", verdict(ring.decrypt(ctx(0), &[&ana[..1], &ben[1..1 + WRAPPED], &ana[1 + WRAPPED..]].concat()))); // @note A wrapped key swapped in from another customer's record.

    ring.retire(1, &store.iter().collect::<Vec<_>>()).unwrap();
    println!("retire v1          : done, ring holds {}", ring.ids());
    println!("old backup of ana  : {}", verdict(ring.decrypt(ctx(0), &backup))); // @note A backup older than the rotation needs the version you just retired. A restore test would have caught this.
}
// @end
