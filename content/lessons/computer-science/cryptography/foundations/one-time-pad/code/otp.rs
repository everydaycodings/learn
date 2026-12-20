// The one-time pad: XOR with a key as long as the message, and a pad book that never gives out a byte twice.

// @step xor
fn xor(a: &[u8], b: &[u8]) -> Vec<u8> {
    assert_eq!(a.len(), b.len(), "lengths differ");
    a.iter().zip(b).map(|(x, y)| x ^ y).collect() // @note Each result byte is one message byte XOR one key byte.
}

fn encrypt(message: &[u8], pad: &[u8]) -> Result<Vec<u8>, &'static str> {
    if pad.len() < message.len() {
        return Err("pad is shorter than the message"); // @note A short key would have to repeat. That breaks the guarantee, so refuse.
    }
    Ok(xor(message, &pad[..message.len()]))
}
// @end

// @step book
struct PadBook {
    pad: Vec<u8>,
    used: Vec<bool>, // @note One flag per pad byte. A byte is used at most once.
}

impl PadBook {
    fn new(pad: &[u8]) -> Self {
        PadBook { pad: pad.to_vec(), used: vec![false; pad.len()] }
    }

    fn left(&self) -> usize {
        self.used.iter().filter(|u| !**u).count()
    }

    fn take(&mut self, offset: usize, n: usize) -> Result<Vec<u8>, &'static str> {
        if offset + n > self.pad.len() || self.used[offset..offset + n].iter().any(|u| *u) {
            return Err("those pad bytes are used or missing"); // @note Checked before anything changes, so a refusal burns nothing.
        }
        let key = self.pad[offset..offset + n].to_vec();
        self.used[offset..offset + n].fill(true);
        self.pad[offset..offset + n].fill(0); // @note Wipe the byte. A copy that stays around is a copy someone can steal.
        Ok(key)
    }

    fn seal(&mut self, message: &[u8]) -> Result<(usize, Vec<u8>), &'static str> {
        let offset = self.used.iter().position(|u| !*u).ok_or("pad book is empty")?; // @note The first unused byte. The offset travels with the message, in the clear.
        let key = self.take(offset, message.len())?;
        Ok((offset, xor(message, &key)))
    }

    fn open(&mut self, offset: usize, cipher: &[u8]) -> Result<Vec<u8>, &'static str> {
        let key = self.take(offset, cipher.len())?; // @note The receiver burns the same bytes on its own copy.
        Ok(xor(cipher, &key))
    }
}
// @end

fn hex(b: &[u8]) -> String {
    b.iter().map(|x| format!("{x:02x}")).collect()
}

fn text(b: &[u8]) -> String {
    String::from_utf8_lossy(b).into_owned()
}

fn main() {
    // The example pad: 24 fixed bytes so every run prints the same numbers. A real pad comes from a physical random source.
    let pad: Vec<u8> = (0..24)
        .map(|i| u8::from_str_radix(&"9c2ed157b3680866e33c5f695d9309b341f3f43c657ce59c"[2 * i..2 * i + 2], 16).unwrap())
        .collect();
    let (message, other) = (b"ATTACK".to_vec(), b"DEFEND".to_vec());

    // @step lock
    let c = encrypt(&message, &pad).unwrap();
    println!("ciphertext     : {}", hex(&c));
    println!("decrypted      : {}", text(&encrypt(&c, &pad[..c.len()]).unwrap())); // @note XOR with the same bytes undoes itself, so locking and unlocking are one function.
    // @end

    // @step fake
    let fake = xor(&c, &other); // @note The key that "proves" the ciphertext says DEFEND. Any message of the same length has one.
    println!("key for DEFEND : {}", hex(&fake));
    println!("opens as       : {}", text(&encrypt(&c, &fake).unwrap()));
    // @end

    // @step short
    if encrypt(&message, &pad[..3]).is_err() {
        println!("short pad      : refused");
    }
    // @end

    // @step send
    let (mut alice, mut bob) = (PadBook::new(&pad), PadBook::new(&pad)); // @note Each side holds a copy of the same pad.
    for msg in [&message, &other] {
        let (offset, sealed) = alice.seal(msg).unwrap();
        println!("sent at offset : {offset} bob read {}", text(&bob.open(offset, &sealed).unwrap()));
    }
    println!("bytes left     : {}", alice.left());
    if bob.open(0, &c).is_err() {
        println!("used pad again : refused"); // @note Replaying the first message, or reusing its bytes, is refused by the receiver too.
    }
    // @end

    // @step reuse
    // The mistake the book prevents: two messages locked with the same pad bytes.
    let (c1, c2) = (encrypt(&message, &pad).unwrap(), encrypt(&other, &pad).unwrap());
    let x = xor(&c1, &c2); // @note The pad cancels. What is left is the first message XOR the second.
    println!("c1 xor c2 = m1 xor m2 : {}", x == xor(&message, &other));
    println!("read m2 from m1: {}", text(&xor(&x, &message))); // @note Anyone who knows or guesses one message reads the other, with no key.
    // @end
}
