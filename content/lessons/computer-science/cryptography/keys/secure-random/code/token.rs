// A key, a reset token and a fair die from the getrandom crate, which asks the operating system's secure generator.
fn fill(buf: &mut [u8]) {
    getrandom::fill(buf).expect("the operating system could not give random bytes"); // @note It can fail. Stop instead of carrying on with an empty buffer.
}

fn token_text() -> String {
    let mut t = [0u8; 16]; // @note 16 random bytes are 128 bits.
    fill(&mut t);
    let hex: String = t.iter().map(|b| format!("{:02x}", b)).collect(); // @note Hex writes each byte as two characters.
    format!("rst_{}", hex) // @note The rst_ prefix is only a label.
}

// @step die
fn roll() -> u8 {
    loop {
        let mut b = [0u8; 1];
        fill(&mut b);
        if b[0] < 252 { // @note 252 is 6 times 42. Bytes 252 to 255 would favour low faces, so throw them away and draw again.
            return b[0] % 6 + 1;
        }
    }
}
// @end

fn main() {
    // @step key
    let mut key = [0u8; 32]; // @note 32 bytes, filled by the operating system.
    fill(&mut key);
    // @end
    // @step reset
    let (token, other) = (token_text(), token_text());
    // @end
    let rolls: Vec<u8> = (0..600).map(|_| roll()).collect();
    // @step demo
    println!("key          : {} bytes", key.len());
    println!("reset token  : {} characters, prefix {}", token.len(), &token[..4]);
    println!("two tokens   : {}", if token != other { "differ" } else { "SAME" }); // @note Two equal tokens would mean the generator is broken, so we print the fact.
    println!("die rolls    : {} rolls, lowest {} highest {}", rolls.len(), rolls.iter().min().unwrap(), rolls.iter().max().unwrap());
    // @end
}
