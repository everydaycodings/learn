// A small, complete double ratchet (Signal specification) with X25519, HKDF-SHA256, HMAC-SHA256 and AES-128-GCM, on fixed test keys.
// For learning. Real products use libsignal. The listing ends by attacking its own receiver and printing what was refused.
use aes_gcm::aead::{Aead, Payload};
use aes_gcm::{Aes128Gcm, KeyInit as _, Nonce};
use hkdf::Hkdf;
use hmac::{Hmac, Mac};
use sha2::{Digest, Sha256};
use x25519_dalek::{PublicKey, StaticSecret};

const MAX_SKIP: u32 = 10; // most keys one message may make us skip
const MAX_STORED: usize = 20; // most skipped keys kept in all: the oldest goes first
const AD0: &[u8] = b"alice+bob ratchet v1"; // stands for the identity keys X3DH puts in the associated data

fn mac(key: &[u8], data: &[u8]) -> Vec<u8> {
    let mut m = <Hmac<Sha256> as Mac>::new_from_slice(key).unwrap();
    m.update(data);
    m.finalize().into_bytes().to_vec()
}
fn hex(b: &[u8]) -> String {
    b.iter().map(|x| format!("{x:02x}")).collect()
}

// @step kdf
fn hkdf(secret: &[u8], salt: &[u8], info: &str, n: usize) -> Vec<u8> {
    let mut out = vec![0u8; n];
    Hkdf::<Sha256>::new(Some(salt), secret).expand(info.as_bytes(), &mut out).unwrap();
    out
}

fn kdf_ck(ck: &[u8]) -> (Vec<u8>, Vec<u8>) {
    (mac(ck, &[1]), mac(ck, &[2])) // @note One HMAC with the constant 1 gives the message key, one with 2 gives the next chain key. The chain key then forgets the old one.
}

fn kdf_rk(rk: &[u8], dh_out: &[u8]) -> (Vec<u8>, Vec<u8>) {
    let o = hkdf(dh_out, rk, "ratchet root v1", 64); // @note The root key is the salt and the Diffie-Hellman output is the secret. The first 32 bytes are the new root key, the last 32 the new chain key.
    (o[..32].to_vec(), o[32..].to_vec())
}
// @end

// @step lock
fn lock_keys(mk: &[u8]) -> (Vec<u8>, Vec<u8>) {
    let o = hkdf(mk, &[0u8; 32], "ratchet message v1", 28); // @note A message key is used once, so a key and a nonce made from it are used once too.
    (o[..16].to_vec(), o[16..].to_vec())
}

fn seal(mk: &[u8], pt: &[u8], ad: &[u8]) -> Vec<u8> {
    let (key, nonce) = lock_keys(mk);
    Aes128Gcm::new_from_slice(&key).unwrap().encrypt(Nonce::from_slice(&nonce), Payload { msg: pt, aad: ad }).unwrap()
}

fn open(mk: &[u8], blob: &[u8], ad: &[u8]) -> Option<Vec<u8>> {
    let (key, nonce) = lock_keys(mk);
    Aes128Gcm::new_from_slice(&key).unwrap().decrypt(Nonce::from_slice(&nonce), Payload { msg: blob, aad: ad }).ok()
}
// @end

// @step keys
fn public_of(priv_key: &[u8]) -> Vec<u8> {
    PublicKey::from(&StaticSecret::from(<[u8; 32]>::try_from(priv_key).unwrap())).as_bytes().to_vec()
}

fn dh(priv_key: &[u8], pub_key: &[u8]) -> Option<Vec<u8>> {
    let shared = StaticSecret::from(<[u8; 32]>::try_from(priv_key).unwrap()).diffie_hellman(&PublicKey::from(<[u8; 32]>::try_from(pub_key).unwrap()));
    shared.was_contributory().then(|| shared.as_bytes().to_vec()) // @note A low-order public key gives an all-zero secret that anyone can predict. This library hands the result back and lets you ask, so always ask (RFC 7748 section 6.1).
}

fn sha(s: &str) -> Vec<u8> {
    Sha256::digest(s.as_bytes()).to_vec()
}
fn priv_of(who: &str, i: u32) -> Vec<u8> {
    sha(&format!("ratchet test {who} key {i}")) // @note Fixed test keys, so every run and every language prints the same bytes. Real code draws fresh private keys from the system's random source.
}
// @end

// @step state
#[derive(Clone)]
struct State {
    dhs_priv: Vec<u8>,
    dhs_pub: Vec<u8>,
    dhr: Option<Vec<u8>>,
    rk: Vec<u8>,
    cks: Option<Vec<u8>>,
    ckr: Option<Vec<u8>>,
    ns: u32,
    nr: u32,
    pn: u32,
    skipped: Vec<(String, u32, Vec<u8>)>,
    fresh: Vec<Vec<u8>>,
}

#[derive(Clone)]
struct Msg {
    pubkey: Vec<u8>,
    pn: u32,
    n: u32,
    ct: Vec<u8>,
}

fn header(m: &Msg) -> Vec<u8> {
    [&m.pubkey[..], &m.pn.to_be_bytes(), &m.n.to_be_bytes()].concat() // @note The header is public: the sender's current ratchet key, how long the previous chain was, and this message's number.
}

fn init_alice(sk: &[u8], bob_pub: &[u8], mut fresh: Vec<Vec<u8>>) -> State {
    let priv_key = fresh.remove(0);
    let (rk, cks) = kdf_rk(sk, &dh(&priv_key, bob_pub).unwrap()); // @note Alice already knows Bob's first public key, so she can make a sending chain before he has said anything.
    State { dhs_pub: public_of(&priv_key), dhs_priv: priv_key, dhr: Some(bob_pub.to_vec()), rk, cks: Some(cks), ckr: None, ns: 0, nr: 0, pn: 0, skipped: vec![], fresh }
}

fn init_bob(sk: &[u8], priv_key: Vec<u8>, fresh: Vec<Vec<u8>>) -> State {
    State { dhs_pub: public_of(&priv_key), dhs_priv: priv_key, dhr: None, rk: sk.to_vec(), cks: None, ckr: None, ns: 0, nr: 0, pn: 0, skipped: vec![], fresh }
}

fn fingerprint(s: &State) -> String {
    let mut b = [&s.dhs_priv[..], s.dhr.as_deref().unwrap_or(&[]), &s.rk, s.cks.as_deref().unwrap_or(&[]), s.ckr.as_deref().unwrap_or(&[]), &s.ns.to_be_bytes(), &s.nr.to_be_bytes(), &s.pn.to_be_bytes()].concat();
    for (p, n, mk) in &s.skipped {
        b.extend([p.as_bytes(), &n.to_be_bytes(), mk].concat());
    }
    hex(&Sha256::digest(&b))
}
// @end

// @step send
fn encrypt(s: &State, pt: &[u8]) -> (State, Msg) {
    let mut t = s.clone();
    let (mk, next) = kdf_ck(s.cks.as_ref().expect("no sending chain yet"));
    let mut m = Msg { pubkey: s.dhs_pub.clone(), pn: s.pn, n: s.ns, ct: vec![] };
    t.cks = Some(next); // @note The old chain key is replaced here, and mk is not stored anywhere: after this line the key for this message exists only in this function.
    t.ns += 1;
    m.ct = seal(&mk, pt, &[AD0, &header(&m)].concat()); // @note The header goes in as associated data: it is not hidden, but changing it breaks the check.
    (t, m)
}
// @end

// @step skip
fn skip_to(t: &mut State, until: u32) -> Result<(), &'static str> {
    if t.ckr.is_none() {
        return Ok(());
    }
    if u64::from(t.nr) + u64::from(MAX_SKIP) < u64::from(until) {
        return Err("too many skipped messages"); // @note The header says how far to skip, and anyone can write a header. Without this limit one forged message could make us compute billions of keys.
    }
    while t.nr < until {
        let (mk, next) = kdf_ck(t.ckr.as_ref().unwrap());
        t.skipped.push((hex(t.dhr.as_ref().unwrap()), t.nr, mk)); // @note A skipped key is kept so the late message can still open. Each one is a key that has not been deleted yet, so it weakens forward secrecy until it is used or dropped.
        if t.skipped.len() > MAX_STORED {
            t.skipped.remove(0);
        }
        t.ckr = Some(next);
        t.nr += 1;
    }
    Ok(())
}
// @end

// @step ratchet
fn dh_ratchet(t: &mut State, pubkey: &[u8]) -> Result<(), &'static str> {
    t.pn = t.ns;
    t.ns = 0;
    t.nr = 0;
    t.dhr = Some(pubkey.to_vec());
    let d1 = dh(&t.dhs_priv, pubkey).ok_or("the Diffie-Hellman result is all zeros")?;
    let (rk, ckr) = kdf_rk(&t.rk, &d1); // @note First the receiving chain, from our old private key and their new public key.
    t.rk = rk;
    t.ckr = Some(ckr);
    t.dhs_priv = t.fresh.remove(0); // @note Then a brand new key pair of our own. This is what mixes in a secret the thief of an old state never saw.
    t.dhs_pub = public_of(&t.dhs_priv);
    let d2 = dh(&t.dhs_priv, pubkey).ok_or("the Diffie-Hellman result is all zeros")?;
    let (rk, cks) = kdf_rk(&t.rk, &d2);
    t.rk = rk;
    t.cks = Some(cks);
    Ok(())
}
// @end

// @step receive
fn decrypt(s: &State, m: &Msg) -> (State, Result<Vec<u8>, &'static str>) {
    let mut t = s.clone(); // @note Work on a copy. The real state is replaced only at the very end, and only if the message authenticates.
    let refuse = |e| (s.clone(), Err(e));
    let ad = [AD0, &header(m)].concat();
    if let Some(i) = t.skipped.iter().position(|k| k.0 == hex(&m.pubkey) && k.1 == m.n) {
        let Some(plain) = open(&t.skipped[i].2, &m.ct, &ad) else { return refuse("the check failed") };
        t.skipped.remove(i); // @note A stored key is used once and then deleted.
        return (t, Ok(plain));
    }
    if t.dhr.as_deref() != Some(&m.pubkey[..]) {
        if let Err(e) = skip_to(&mut t, m.pn).and_then(|_| dh_ratchet(&mut t, &m.pubkey)) {
            return refuse(e);
        }
    }
    if m.n < t.nr {
        return refuse("this message number was already used"); // @note A replay lands here: its key was used and deleted.
    }
    if let Err(e) = skip_to(&mut t, m.n) {
        return refuse(e);
    }
    let (mk, next) = kdf_ck(t.ckr.as_ref().unwrap());
    t.ckr = Some(next);
    t.nr += 1;
    let Some(plain) = open(&mk, &m.ct, &ad) else { return refuse("the check failed") }; // @note A forged message ends here and the caller still holds the old state, untouched.
    (t, Ok(plain))
}
// @end

// @step demo
fn line(name: &str, r: &Result<Vec<u8>, &str>, s: &State) {
    let got = match r {
        Ok(p) => format!("opened {}", String::from_utf8_lossy(p)),
        Err(e) => format!("refused ({e})"),
    };
    println!("{name:<26}: {got}, stored keys {}", s.skipped.len());
}

fn main() {
    let sk = sha("ratchet test shared secret"); // stands for the secret X3DH or PQXDH agreed
    let keys = |who| (1..=4).map(|i| priv_of(who, i)).collect::<Vec<_>>();
    let mut alice = init_alice(&sk, &public_of(&priv_of("bob", 0)), keys("alice"));
    let mut bob = init_bob(&sk, priv_of("bob", 0), keys("bob"));
    let chat = [("A", "hi bob"), ("A", "lunch at noon?"), ("B", "yes, noon works"), ("B", "see you at the cafe"), ("A", "on my way"), ("A", "running 5 minutes late"), ("B", "no problem"), ("A", "arrived")];
    let mut first = vec![];
    for (i, (from, text)) in chat.iter().enumerate() {
        let (m, plain);
        if *from == "A" {
            (alice, m) = encrypt(&alice, text.as_bytes());
            (bob, plain) = decrypt(&bob, &m);
        } else {
            (bob, m) = encrypt(&bob, text.as_bytes());
            (alice, plain) = decrypt(&alice, &m);
        }
        println!("{} {}  pub {} pn {} n {}  ct {}  opened: {}", i + 1, if *from == "A" { "alice -> bob" } else { "bob -> alice" }, hex(&m.pubkey[..4]), m.pn, m.n, hex(&m.ct[..4]), String::from_utf8_lossy(&plain.unwrap()));
        first.push(m);
    }

    // Alice sends four more. Number 4 arrives first, number 2 never arrives.
    let names = ["one", "two", "three", "four"];
    let mut later = vec![];
    for w in names {
        let (a, m) = encrypt(&alice, w.as_bytes());
        alice = a;
        later.push(m);
    }
    for i in [3, 0, 2] {
        let (s, r) = decrypt(&bob, &later[i]);
        bob = s;
        line(&format!("delivered {}", names[i]), &r, &bob);
    }

    let kept = fingerprint(&bob);
    let (_, fifth) = encrypt(&alice, b"five");
    let mut forged = fifth.clone();
    forged.ct[0] ^= 1;
    let attacks = [
        ("replay of three", later[2].clone()),
        ("replay of message 1", first[0].clone()),
        ("forged message", forged),
        ("changed number in header", Msg { n: fifth.n + 1, ..fifth.clone() }),
        ("n = 1000000", Msg { n: 1000000, ..fifth.clone() }),
        ("all-zero public key", Msg { pubkey: vec![0; 32], pn: 0, ..fifth.clone() }),
    ];
    for (name, m) in &attacks {
        let (s, r) = decrypt(&bob, m);
        let result = match &r {
            Ok(_) => "ACCEPTED".to_string(),
            Err(e) => format!("refused ({e})"),
        };
        println!("{name:<26}: {result}, state unchanged: {}", if fingerprint(&s) == kept { "yes" } else { "NO" });
    }
    let (s, r) = decrypt(&bob, &fifth);
    bob = s;
    line("genuine five", &r, &bob);
}
// @end
