// The symmetric-key ratchet from scratch: a chain key, and one HMAC-SHA-256 for each thing it makes.
// One HMAC with the constant 1 gives a message key, one with the constant 2 gives the next chain key (Signal Double Ratchet, section 5.2).
use hmac::{Hmac, Mac};
use sha2::{Digest, Sha256};

fn hex(b: &[u8]) -> String {
    b.iter().map(|x| format!("{x:02x}")).collect()
}

// @step hmac
fn mac(key: &[u8], data: &[u8]) -> Vec<u8> {
    let mut m = <Hmac<Sha256> as Mac>::new_from_slice(key).unwrap(); // @note HMAC-SHA-256 from the hmac crate. The check in main runs it on a published test case.
    m.update(data);
    m.finalize().into_bytes().to_vec()
}
// @end

// @step chain
fn step(ck: &[u8]) -> (Vec<u8>, Vec<u8>) {
    (mac(ck, &[1]), mac(ck, &[2])) // @note Two different constants give two unrelated-looking outputs from one chain key. With the same constant for both, the message key would also be the next chain key.
}

fn keys_from(mut ck: Vec<u8>, count: usize) -> Vec<(Vec<u8>, Vec<u8>)> {
    let mut out = vec![];
    for _ in 0..count {
        let (mk, next) = step(&ck);
        out.push((mk, ck));
        ck = next; // @note The old chain key is dropped as soon as the next one exists. That is the whole of forward secrecy for the chain.
    }
    out
}
// @end

// @step thief
fn main() {
    let ok = hex(&mac(b"Jefe", b"what do ya want for nothing?")) == "5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843";
    println!("rfc 4231 case 2 : {}", if ok { "ok" } else { "WRONG" });
    let start = Sha256::digest(b"ratchet test shared secret").to_vec(); // stands for the secret the two phones agreed
    let real = keys_from(start.clone(), 13);
    println!("chain key 0     : {}", hex(&start));
    for n in 0..3 {
        println!("message key {n}   : {}", hex(&real[n].0));
    }
    let stolen = real[3].1.clone(); // @note The thief copies the chain key as it stands after three messages.
    println!("chain key 3     : {}", hex(&stolen));
    let theirs = keys_from(stolen, 10); // @note From the stolen chain key the thief can run the same steps forward.
    let later = theirs.iter().enumerate().all(|(i, k)| k.0 == real[3 + i].0);
    let earlier = theirs.iter().any(|k| real[..3].iter().any(|r| r.0 == k.0));
    println!("thief, keys 3 to 12 equal the real ones : {}", if later { "yes" } else { "no" });
    println!("thief, any of them equals key 0, 1 or 2 : {}", if earlier { "yes" } else { "no" }); // @note Going back would mean running HMAC backwards, which nobody knows how to do.
}
// @end
