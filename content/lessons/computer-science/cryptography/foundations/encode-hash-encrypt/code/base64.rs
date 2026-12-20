// Base64 from scratch (RFC 4648). No crate: only slices of numbers and a 64-character alphabet.
// @step alphabet
const ALPHABET: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"; // @note Number 0 is A, 25 is Z, 26 is a, 51 is z, 52 is 0, 61 is 9, 62 is + and 63 is /. Six bits can hold 0 to 63, so this is one character per six bits.
// @end

fn encode(data: &[u8]) -> String {
    let mut out = String::new();
    for group in data.chunks(3) { // @note Three bytes at a time: 24 bits, which is exactly four groups of six.
        // @step join
        let mut padded = [0u8; 3]; // @note The last group may hold fewer than three bytes. Missing bytes count as zero for now.
        padded[..group.len()].copy_from_slice(group);
        let n = (padded[0] as u32) << 16 | (padded[1] as u32) << 8 | padded[2] as u32; // @note Shift each byte to its place and combine: one 24-bit number.
        // @end
        // @step split
        let sextets = [(n >> 18) & 63, (n >> 12) & 63, (n >> 6) & 63, n & 63]; // @note Cut the 24 bits into four numbers from 0 to 63. & 63 keeps the lowest six bits.
        // @end
        // @step lookup
        let chars: Vec<char> = sextets.iter().map(|&s| ALPHABET[s as usize] as char).collect(); // @note Each number picks one character of the alphabet.
        // @end
        // @step pad
        let kept = group.len() + 1; // @note 1 byte holds 8 bits, which fill 2 characters. 2 bytes fill 3 characters. 3 bytes fill 4.
        out.extend(chars.iter().take(kept)); // @note The characters that only held filler zeros are replaced by =, so the length is always a multiple of 4.
        out.push_str(&"=".repeat(4 - kept));
        // @end
    }
    out
}

// @step decode
// The bytes, or None when the text is not exactly what encode() could have written.
fn decode(text: &str) -> Option<Vec<u8>> {
    let t = text.as_bytes();
    if t.len() % 4 != 0 { // @note Encoder output is always a multiple of 4 characters.
        return None;
    }
    let pads = if t.ends_with(b"==") { 2 } else if t.ends_with(b"=") { 1 } else { 0 }; // @note Only the last one or two characters may be =.
    let body = &t[..t.len() - pads];
    let mut out = Vec::new();
    for group in body.chunks(4) {
        let mut n = 0u32;
        for (k, c) in group.iter().enumerate() {
            let v = ALPHABET.iter().position(|a| a == c)? as u32; // @note A character outside the alphabet, or an = in the middle. Refuse, do not guess.
            n |= v << (18 - 6 * k); // @note Put the six-bit numbers side by side again.
        }
        let count = group.len() * 6 / 8; // @note 4 characters give 3 bytes, 3 give 2, 2 give 1.
        if n & ((1u32 << (24 - 8 * count)) - 1) != 0 { // @note The bits beyond the last whole byte must be zero. Otherwise two different texts would decode to the same bytes.
            return None;
        }
        out.extend(&[(n >> 16) as u8, (n >> 8) as u8, n as u8][..count]);
    }
    Some(out)
}
// @end

fn main() {
    // @step check
    for word in ["Hi Bob", "Hi B", "Hi"] {
        println!("{word} -> {}", encode(word.as_bytes()));
    }
    let rfc = [("", ""), ("f", "Zg=="), ("fo", "Zm8="), ("foo", "Zm9v"), ("foob", "Zm9vYg=="), ("fooba", "Zm9vYmE="), ("foobar", "Zm9vYmFy")]; // @note The test vectors from RFC 4648 section 10.
    let ok = rfc.iter().all(|(k, v)| encode(k.as_bytes()) == *v && decode(v).as_deref() == Some(k.as_bytes()));
    println!("rfc 4648 section 10 : {}", if ok { "ok" } else { "FAILED" });
    println!("decode SGkgQm9i : {}", String::from_utf8(decode("SGkgQm9i").unwrap()).unwrap());
    for bad in ["SGk", "SG!g", "SGk=SGk=", "Zh=="] {
        println!("refused {bad} : {}", if decode(bad).is_none() { "yes" } else { "NO" });
    }
    // @end
}
