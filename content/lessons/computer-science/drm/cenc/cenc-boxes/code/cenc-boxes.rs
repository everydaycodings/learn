// Read the protection boxes of a CENC file: pssh, sinf (frma, schm, tenc) and senc, and refuse a senc that does not fit.
fn unhex(s: &str) -> Vec<u8> {
    (0..s.len()).step_by(2).map(|i| u8::from_str_radix(&s[i..i + 2], 16).unwrap()).collect()
}
fn hex(b: &[u8]) -> String {
    b.iter().map(|x| format!("{x:02x}")).collect()
}
fn u16at(d: &[u8], o: usize) -> usize {
    u16::from_be_bytes([d[o], d[o + 1]]) as usize
}
fn u32at(d: &[u8], o: usize) -> usize {
    u32::from_be_bytes([d[o], d[o + 1], d[o + 2], d[o + 3]]) as usize
}

const FILE: &str = concat!(
    "0000003470737368010000001077efecc0b24d02ace33c1e52e2fb4b000000017c745cac571cf7d74128e25c83c9a84e00000000",
    "0000005073696e660000000c66726d6161766331000000147363686d0000000063656e630001000000000028736368690000002074656e",
    "6300000000000001087c745cac571cf7d74128e25c83c9a84e",
    "0000005273656e6300000002000000039f3b7a1c52d0e46800020005000000150005000000139f3b7a1c52d0e46900020005000000160005",
    "000000149f3b7a1c52d0e46a0002000500000015000500000015"
);
const SIZES: [usize; 3] = [50, 52, 52]; // sample sizes, which a real player reads from the trun box
const SIZES_BAD: &str = "0000005273656e6300000002000000039f3b7a1c52d0e46800020005000000150005000000139f3b7a1c52d0e46900020005000000150005000000129f3b7a1c52d0e46a0002000500000015000500000015";
const COUNT_BAD: &str = "0000003c73656e6300000002000000029f3b7a1c52d0e46800020005000000150005000000139f3b7a1c52d0e4690002000500000016000500000014";

// @step boxes
fn boxes(d: &[u8], mut start: usize, end: usize) -> Result<Vec<(String, usize, usize)>, String> {
    let mut out = vec![];
    while start < end {
        let size = u32at(d, start);
        if size < 8 || start + size > end {
            return Err("bad box size".into()); // @note A box that is too small or runs past its parent is damage, not data.
        }
        out.push((String::from_utf8_lossy(&d[start + 4..start + 8]).into_owned(), start + 8, start + size));
        start += size;
    }
    Ok(out)
}
// @end

fn uuid(b: &[u8]) -> String {
    let h = hex(b);
    format!("{}-{}-{}-{}-{}", &h[..8], &h[8..12], &h[12..16], &h[16..20], &h[20..])
}

type Entry = (Vec<u8>, Vec<(usize, usize)>);

// @step senc
fn read_senc(d: &[u8], iv_size: usize, sizes: &[usize]) -> Result<Vec<Entry>, String> {
    // senc is not self-describing: the IV size comes from tenc, the sample sizes from trun.
    let (_, p, end) = boxes(d, 0, d.len())?[0].clone();
    let with_sub = d[p + 3] & 2 != 0; // @note Flag bit 2 says each entry has subsamples. Without it (audio) the whole sample is encrypted.
    let count = u32at(d, p + 4);
    if count != sizes.len() {
        return Err(format!("senc has {count} entries but the track has {} samples", sizes.len()));
    }
    let mut o = p + 8;
    let mut entries = vec![];
    for i in 0..count {
        let need = |o: usize, n: usize| if o + n > end { Err(format!("sample {i}: senc ends {} bytes too early", o + n - end)) } else { Ok(()) };
        need(o, iv_size)?;
        let iv = d[o..o + iv_size].to_vec();
        o += iv_size;
        let mut subs = vec![];
        if with_sub {
            need(o, 2)?;
            let n = u16at(d, o);
            o += 2;
            need(o, 6 * n)?;
            for _ in 0..n {
                subs.push((u16at(d, o), u32at(d, o + 2)));
                o += 6;
            }
            let total: usize = subs.iter().map(|(c, e)| c + e).sum();
            if total != sizes[i] {
                return Err(format!("sample {i}: subsamples cover {total} bytes, sample is {} bytes", sizes[i])); // @note The ranges must tile the sample exactly. Any gap or overlap means the file is wrong, so stop.
            }
        }
        entries.push((iv, subs));
    }
    if o != end {
        return Err(format!("{} bytes left over after {count} samples (is the IV size {iv_size} right?)", end - o));
    }
    Ok(entries)
}
// @end

// @step walk
fn walk(d: &[u8], start: usize, end: usize, iv_size: &mut usize, senc: &mut Vec<u8>) {
    for (kind, p, e) in boxes(d, start, end).unwrap() {
        match kind.as_str() {
            "sinf" | "schi" => walk(d, p, e, iv_size, senc), // @note sinf and schi are containers: look inside. The others are leaves.
            "pssh" => {
                let n = u32at(d, p + 20); // @note Version 1 lists key IDs. Version 0 has no list, and then the data is all there is.
                println!("pssh version {}, system {}, {n} key ID, {} data bytes", d[p], uuid(&d[p + 4..p + 20]), u32at(d, p + 24 + 16 * n));
                for k in 0..n {
                    println!("  key ID {}", hex(&d[p + 24 + 16 * k..p + 40 + 16 * k]));
                }
            }
            "frma" => println!("frma {}", String::from_utf8_lossy(&d[p..e])),
            "schm" => println!("schm {}", String::from_utf8_lossy(&d[p + 4..p + 8])),
            "tenc" => {
                *iv_size = d[p + 7] as usize; // @note One byte: how long each sample's IV is. senc needs it to know where one entry ends.
                println!("tenc protected {}, IV size {}, key ID {}", d[p + 6], d[p + 7], hex(&d[p + 8..p + 24]));
            }
            "senc" => *senc = d[p - 8..e].to_vec(),
            _ => {}
        }
    }
}

fn main() {
    let file = unhex(FILE);
    let (mut iv_size, mut senc) = (0, vec![]);
    walk(&file, 0, file.len(), &mut iv_size, &mut senc);
    let entries = read_senc(&senc, iv_size, &SIZES).unwrap();
    println!("senc {} samples", entries.len());
    for (i, (iv, subs)) in entries.iter().enumerate() {
        let parts: Vec<String> = subs.iter().map(|(c, e)| format!("{c}+{e}")).collect();
        println!("  sample {i}: IV {}, subsamples {}", hex(iv), parts.join(" "));
    }
    for (name, data, ivs) in [("sizes", unhex(SIZES_BAD), 8), ("iv", senc.clone(), 16), ("count", unhex(COUNT_BAD), 8)] {
        if let Err(err) = read_senc(&data, ivs, &SIZES) {
            println!("bad {name}: {err}");
        }
    }
}
// @end
