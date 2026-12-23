// Walk the boxes of a tiny fragmented MP4, read one fragment, and find where each sample lies. Standard library only.
// The file is a toy: the boxes a player reads for three frames of "Lighthouse", written as hex (257 bytes).
const HEX: &str = "000000146674797069736f350000000069736f35000000506d6f6f76000000487472616b00000018746b686400000003000000000000000000000001000000286d646961000000206d64686400000000000000000000000000015f900000000055c400000000000c6672656570616421000000686d6f6f66000000106d666864000000000000000400000050747261660000001474666864000200080000000100000bb80000001474666474010000000000000000083d60000000207472756e0000020100000003000000700000000a0000000b0000000c000000296d646174493a6c616d702d6f6666503a6265616d2d6c656674503a6265616d2d7269676874";
const CONTAINERS: [&str; 5] = ["moov", "trak", "mdia", "moof", "traf"];

fn u32(d: &[u8], o: usize) -> u64 {
    match d.get(o..o + 4) {
        Some(b) => u32::from_be_bytes([b[0], b[1], b[2], b[3]]) as u64,
        None => 0,
    }
}

#[derive(Clone, Copy)]
struct Boxed {
    start: usize,
    size: usize,
    header: usize,
}

// @step header
// Read one box header at pos, inside a parent that ends at end. Returns the box and its type, or the reason it cannot be right.
fn read_box(d: &[u8], pos: usize, end: usize) -> Result<(String, Boxed), &'static str> {
    if end - pos < 8 {
        return Err("header cut short"); // @note A header is 8 bytes, so fewer left than that cannot hold one.
    }
    let mut size = u32(d, pos);
    let mut header = 8;
    if size == 1 {
        // @note A size of 1 is a flag: the real size is a 64-bit number in the 8 bytes after the type.
        if end - pos < 16 {
            return Err("header cut short");
        }
        size = u32(d, pos + 8) << 32 | u32(d, pos + 12);
        header = 16;
    } else if size == 0 {
        size = (end - pos) as u64; // @note A size of 0 means the box runs to the end of its parent.
    }
    if size < header as u64 {
        return Err("size below the header"); // @note A box is at least as big as its own header. Without this check a size of 0 or 4 would make the walk stand still.
    }
    if size > (end - pos) as u64 {
        return Err("size past the end"); // @note The size comes from the file, so it can lie. Never read past the parent.
    }
    let kind = String::from_utf8_lossy(&d[pos + 4..pos + 8]).to_string();
    Ok((kind, Boxed { start: pos, size: size as usize, header }))
}
// @end

// @step walk
// Print every box under start..end, indented by depth. Returns (boxes seen, reason it stopped or "").
fn walk(d: &[u8], start: usize, end: usize, depth: usize, show: bool) -> (usize, &'static str) {
    if depth > 8 {
        return (0, "nested too deep"); // @note Real files nest about 6 deep. A cap keeps a hostile file from recursing forever.
    }
    let (mut pos, mut seen) = (start, 0);
    while pos < end {
        let (kind, b) = match read_box(d, pos, end) {
            Ok(x) => x,
            Err(why) => return (seen, why),
        };
        seen += 1;
        if show {
            println!("{}{} {} at {}", "  ".repeat(depth), kind, b.size, pos);
        }
        if CONTAINERS.contains(&kind.as_str()) {
            // @note A container holds only other boxes, so look inside. Any other type, known or not, is skipped by its size.
            let (n, err) = walk(d, pos + b.header, pos + b.size, depth + 1, show);
            seen += n;
            if !err.is_empty() {
                return (seen, err);
            }
        }
        pos += b.size; // @note Every box is at least 8 bytes, so pos always moves forward and the loop must end.
    }
    (seen, "")
}
// @end

// @step timescale
// Find the first box of this type, looking inside containers.
fn find(d: &[u8], kind: &str, start: usize, end: usize) -> Option<Boxed> {
    let mut pos = start;
    while pos < end {
        let (k, b) = read_box(d, pos, end).ok()?;
        if k == kind {
            return Some(b);
        }
        if CONTAINERS.contains(&k.as_str()) {
            if let Some(hit) = find(d, kind, pos + b.header, pos + b.size) {
                return Some(hit);
            }
        }
        pos += b.size;
    }
    None
}

// The media header says how many ticks make one second.
fn timescale(d: &[u8]) -> u64 {
    match find(d, "mdhd", 0, d.len()) {
        Some(b) if b.size >= 32 && d[b.start + 8] == 0 => u32(d, b.start + 8 + 4 + 8), // @note After the header: version and flags (4), created (4), modified (4), then the timescale. Version 1 has a different layout, so this reader takes only version 0 and 32 bytes.
        _ => 0,
    }
}
// @end

fn inside(d: &[u8], kind: &str, parent: Option<Boxed>) -> Option<Boxed> {
    let p = parent?;
    find(d, kind, p.start + 8, p.start + p.size)
}

// Read the fragment and print where each sample lies. Returns the reason it gave up, or "".
fn samples(d: &[u8], show: bool) -> &'static str {
    let rate = timescale(d);
    let moof = find(d, "moof", 0, d.len());
    let traf = inside(d, "traf", moof);
    let (mfhd, tfhd, tfdt, trun) = (inside(d, "mfhd", moof), inside(d, "tfhd", traf), inside(d, "tfdt", traf), inside(d, "trun", traf));
    let (moof, mfhd, tfhd, tfdt, trun) = match (moof, mfhd, tfhd, tfdt, trun) {
        (Some(a), Some(b), Some(c), Some(e), Some(f)) if rate != 0 => (a, b, c, e, f),
        _ => return "a box is missing",
    };
    if mfhd.size < 16 || tfhd.size < 16 || tfdt.size < 20 || trun.size < 16 || d[tfdt.start + 8] != 1 {
        return "a box is too short";
    }
    let (tfhd_end, trun_end) = (tfhd.start + tfhd.size, trun.start + trun.size);
    // @step fragment
    let sequence = u32(d, mfhd.start + 12); // @note mfhd: version and flags, then the fragment's sequence number.
    let h_flags = u32(d, tfhd.start + 8) & 0xffffff;
    let track = u32(d, tfhd.start + 12);
    let mut p = tfhd.start + 16;
    if h_flags & 0x1 != 0 {
        p += 8; // @note The tfhd flags say which optional fields are present. Each one that is switched on takes its bytes, in this order.
    }
    if h_flags & 0x2 != 0 {
        p += 4;
    }
    if h_flags & 0x8 != 0 && p + 4 > tfhd_end {
        return "a box is too short";
    }
    let default_duration = if h_flags & 0x8 != 0 { u32(d, p) } else { 0 };
    let start = u32(d, tfdt.start + 12) << 32 | u32(d, tfdt.start + 16); // @note tfdt version 1: the decode time of the first sample, as a 64-bit number of ticks.
    if show {
        println!("fragment {}, track {}, first sample at {} ticks", sequence, track, start);
    }
    // @end
    // @step trun
    let t_flags = u32(d, trun.start + 8) & 0xffffff;
    let count = u32(d, trun.start + 12);
    let mut q = trun.start + 16;
    if q + 4 * (t_flags & 1) as usize + 4 * ((t_flags >> 2) & 1) as usize > trun_end {
        return "a box is too short";
    }
    let mut data_offset: i64 = 0;
    if t_flags & 0x1 != 0 {
        data_offset = u32(d, q) as u32 as i32 as i64; // @note A signed number of bytes, counted from the start of the moof (when the tfhd says default-base-is-moof).
        q += 4;
    }
    if t_flags & 0x4 != 0 {
        q += 4;
    }
    let entry = [0x100, 0x200, 0x400, 0x800].iter().filter(|m| t_flags & **m != 0).count() as u64 * 4;
    if count * entry > (trun_end - q) as u64 {
        return "sample count too large"; // @note Check the count against the bytes that exist before looping on it.
    }
    // @end
    // @step locate
    let (mut sizes, mut durations) = (Vec::new(), Vec::new());
    for _ in 0..count {
        let (mut duration, mut size) = (default_duration, 0);
        if t_flags & 0x100 != 0 {
            duration = u32(d, q);
            q += 4;
        }
        if t_flags & 0x200 != 0 {
            size = u32(d, q);
            q += 4;
        }
        if t_flags & 0x400 != 0 {
            q += 4;
        }
        if t_flags & 0x800 != 0 {
            q += 4;
        }
        sizes.push(size);
        durations.push(duration);
    }
    let mut offset = moof.start as i64 + data_offset; // @note The first sample starts data_offset bytes after the start of the moof, and each next one follows the one before.
    if offset < 0 || offset + sizes.iter().sum::<u64>() as i64 > d.len() as i64 {
        return "data offset outside the file";
    }
    let mut ticks = start;
    for (i, size) in sizes.iter().enumerate() {
        let at = offset as usize;
        if show {
            let text = String::from_utf8_lossy(&d[at..at + *size as usize]);
            println!("sample {}: {} bytes at {}, starts {:.1} ms: {}", i, size, at, ticks as f64 * 1000.0 / rate as f64, text);
        }
        offset += *size as i64;
        ticks += durations[i];
    }
    if show {
        println!("fragment length: {:.1} ms", (ticks - start) as f64 * 1000.0 / rate as f64);
    }
    ""
    // @end
}

// @step refuse
fn set32(mut d: Vec<u8>, at: usize, v: u32) -> Vec<u8> {
    d[at..at + 4].copy_from_slice(&v.to_be_bytes());
    d
}

// The same readers on damaged copies. Each says why it stopped, and how many boxes it had read by then.
fn refuse(file: &[u8]) {
    let damaged: Vec<(&str, Box<dyn Fn(Vec<u8>) -> Vec<u8>>)> = vec![
        ("unchanged", Box::new(|d| d)),
        ("ftyp size set to 4", Box::new(|d| set32(d, 0, 4))),
        ("ftyp size set to 0", Box::new(|d| set32(d, 0, 0))),
        ("moov size set to 16 million", Box::new(|d| set32(d, 20, 16_000_000))),
        ("file cut after 21 bytes", Box::new(|d| d[..21].to_vec())),
        ("sample count set to 4 billion", Box::new(|d| set32(d, 196, 0xffff_ffff))),
        ("data offset set to 5000", Box::new(|d| set32(d, 200, 5000))),
    ];
    println!("damaged copies");
    for (name, change) in damaged {
        let d = change(file.to_vec());
        let (seen, mut why) = walk(&d, 0, d.len(), 0, false);
        if why.is_empty() {
            why = samples(&d, false);
        }
        println!("  {:<30}: {} (boxes seen: {})", name, if why.is_empty() { "ok" } else { why }, seen);
    }
}
// @end

fn main() {
    let file: Vec<u8> = (0..HEX.len()).step_by(2).map(|i| u8::from_str_radix(&HEX[i..i + 2], 16).unwrap()).collect();
    let (kind, first) = read_box(&file, 0, file.len()).unwrap();
    println!("first header: {}, size {}, header {} bytes", kind, first.size, first.header);
    println!("boxes");
    walk(&file, 0, file.len(), 0, true);
    println!("timescale: {} ticks per second", timescale(&file));
    samples(&file, true);
    refuse(&file);
}
