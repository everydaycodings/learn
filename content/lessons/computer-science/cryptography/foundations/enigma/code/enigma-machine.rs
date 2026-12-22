// An Enigma I with rotors I, II, III (left to right), reflector B, ring settings AAA and a plugboard. Rust standard library only.
// Wirings and notches: Wikipedia, "Enigma rotor details". Check: thirty A's with start AAA give BDZGOWCXLTKSBTMCDLPBMUQOFXYHCX.
const ALPHA: &[u8; 26] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const ROTORS: [&[u8; 26]; 3] = [b"EKMFLGDQVZNTOWYHXUSPAIBRCJ", b"AJDKSIRUXBLHWTMCQGZNPYFVOE", b"BDFHJLCPRTXVZNYEIWGAKMUSQO"];
const NOTCH: [usize; 3] = [16, 4, 21]; // Q, E, V: the window letter at which each rotor carries the next one along
const REFLECTOR: &[u8; 26] = b"YRUHQSLDPXNGOKMIEBFZCWVJAT";

fn index_of(s: &[u8; 26], ch: u8) -> usize {
    s.iter().position(|&x| x == ch).unwrap()
}

// @step rotor
fn forward(c: usize, wiring: &[u8; 26], offset: usize) -> usize {
    (index_of(ALPHA, wiring[(c + offset) % 26]) + 26 - offset) % 26 // @note Shift the letter by the rotor's turn, read the wire, shift back. A turned rotor is a different substitution.
}

fn backward(c: usize, wiring: &[u8; 26], offset: usize) -> usize {
    (index_of(wiring, ALPHA[(c + offset) % 26]) + 26 - offset) % 26 // @note On the way back the current runs through the same wires the other way: find which wire ends here.
}
// @end

// @step step
fn step(pos: [usize; 3]) -> [usize; 3] {
    let mid_on_notch = pos[1] == NOTCH[1];
    let right_on_notch = pos[2] == NOTCH[2];
    [
        if mid_on_notch { (pos[0] + 1) % 26 } else { pos[0] }, // @note The left rotor moves only when the middle one sits on its notch.
        if mid_on_notch || right_on_notch { (pos[1] + 1) % 26 } else { pos[1] }, // @note The middle rotor moves when the right one is on its notch, and also when it is on its own notch: the double step.
        (pos[2] + 1) % 26, // @note The right rotor moves on every key press, like the last digit of an odometer.
    ]
}
// @end

// @step letter
fn plug_map(plugs: &str) -> [usize; 26] {
    let mut m: [usize; 26] = std::array::from_fn(|i| i);
    for pair in plugs.split_whitespace() {
        let b = pair.as_bytes();
        let (x, y) = (index_of(ALPHA, b[0]), index_of(ALPHA, b[1]));
        m[x] = y;
        m[y] = x; // @note A cable swaps two letters in both directions.
    }
    m
}

fn press(c: usize, pos: [usize; 3], plug: &[usize; 26]) -> usize {
    let mut c = plug[c];
    for i in [2, 1, 0] {
        c = forward(c, ROTORS[i], pos[i]); // @note In through the right rotor first.
    }
    c = index_of(ALPHA, REFLECTOR[c]); // @note The reflector pairs the letters up, so a letter is sent back as its partner and never as itself.
    for i in [0, 1, 2] {
        c = backward(c, ROTORS[i], pos[i]); // @note Back out through the left rotor first.
    }
    plug[c]
}
// @end

// @step message
fn encrypt(text: &str, start: [usize; 3], plugs: &str) -> String {
    let (mut pos, plug) = (start, plug_map(plugs));
    text.bytes()
        .map(|ch| {
            pos = step(pos); // @note The rotors move before the lamp lights, so the first letter is already at AAB, not AAA.
            ALPHA[press(index_of(ALPHA, ch), pos, &plug)] as char
        })
        .collect()
}
// @end

// @step crib
fn crib_offsets(cipher: &str, crib: &str) -> Vec<usize> {
    let (c, g) = (cipher.as_bytes(), crib.as_bytes());
    (0..=c.len() - g.len())
        .filter(|&at| (0..g.len()).all(|i| g[i] != c[at + i])) // @note A letter never becomes itself, so any offset where the guess meets the same letter is impossible.
        .collect()
}
// @end

fn window(s: &str) -> [usize; 3] {
    let b = s.as_bytes();
    [index_of(ALPHA, b[0]), index_of(ALPHA, b[1]), index_of(ALPHA, b[2])]
}

fn main() {
    let aaa = [0, 0, 0];
    let plugs = "AM FI NV PS TU WZ";
    println!("AAAAA -> {}", encrypt("AAAAA", aaa, ""));
    println!("A x 30 -> {}", encrypt(&"A".repeat(30), aaa, ""));
    println!("HELLOWORLD -> {}", encrypt("HELLOWORLD", aaa, ""));
    println!("HELLOWORLD with plugs {} -> {}", plugs, encrypt("HELLOWORLD", aaa, plugs));
    println!("back again -> {}", encrypt(&encrypt("HELLOWORLD", aaa, plugs), aaa, plugs));
    let mut p = window("ADU");
    let mut walk = vec!["ADU".to_string()];
    for _ in 0..4 {
        p = step(p);
        walk.push(p.iter().map(|&n| ALPHA[n] as char).collect());
    }
    println!("double step: {}", walk.join(" "));
    println!("A x 26 contains an A: {}", if encrypt(&"A".repeat(26), aaa, "").contains('A') { "yes" } else { "no" });
    let plain = "NOTHINGTOREPORTWETTERBERICHTFROMTHEFLEETTODAY";
    let cipher = encrypt(plain, window("QEV"), plugs);
    let spots = crib_offsets(&cipher, "WETTERBERICHT");
    let real = plain.find("WETTERBERICHT").unwrap();
    println!("crib WETTERBERICHT in {}: {} of {} offsets possible, true offset {} kept: {}", cipher, spots.len(), cipher.len() - 12, real, if spots.contains(&real) { "yes" } else { "no" });
}
