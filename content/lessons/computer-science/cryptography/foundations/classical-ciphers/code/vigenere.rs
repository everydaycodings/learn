// Caesar and Vigenere on capital letters. For learning only: both are easy to break.

// @step shift
fn shift_letter(ch: char, k: i32) -> char {
    let n = ch as i32 - 'A' as i32; // @note A is 0, B is 1, and Z is 25.
    (b'A' + (n + k).rem_euclid(26) as u8) as char // @note Add the shift, wrap round after Z, and turn the number back into a letter. rem_euclid stays positive for a negative shift.
}
// @end

// @step cipher
fn vigenere(text: &str, key: &str, decrypt: bool) -> String {
    let key = key.as_bytes();
    let mut used = 0;
    let mut out = String::new();
    for ch in text.chars() {
        if ch.is_ascii_uppercase() {
            let mut k = (key[used % key.len()] - b'A') as i32; // @note The key letter for this message letter. A means 0, so key A changes nothing.
            if decrypt {
                k = -k; // @note Unlocking is locking with the opposite shift.
            }
            out.push(shift_letter(ch, k));
            used += 1; // @note The key moves on only when a letter was locked, so spaces do not use up key letters.
        } else {
            out.push(ch);
        }
    }
    out
}
// @end

fn main() {
    // @step demo
    let (message, key) = ("MEET ME AT NOON", "RIVER");
    let locked = vigenere(message, key, false);
    println!("message   : {}", message);
    println!("key       : {}", key);
    println!("locked    : {}", locked);
    println!("unlocked  : {}", vigenere(&locked, key, true));
    println!("caesar 3  : {}", vigenere(message, "D", false)); // @note A key of one letter is a Caesar cipher. D is 3.
    let shifted: String = message.chars().map(|c| if c == ' ' { c } else { shift_letter(c, 3) }).collect();
    println!("shift 3   : {}", shifted);
    // @end
}
