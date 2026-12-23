// Build Lighthouse's init data for three DRM systems, then read the PlayReady one back the way a player would.
const KID: &str = "7c745cac571cf7d74128e25c83c9a84e";
const COMMON: &str = "1077efecc0b24d02ace33c1e52e2fb4b";
const WIDEVINE: &str = "edef8ba979d64acea3c827dcd51d21ed";
const PLAYREADY: &str = "9a04f07998404286ab92e65be0885f95";
const NAMESPACE: &str = "http://schemas.microsoft.com/DRM/2007/03/PlayReadyHeader";
const CBCS: u64 = 0x63626373; // the four letters "cbcs" as one number, how Widevine's data writes the scheme
const B64: &[u8] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

fn unhex(s: &str) -> Vec<u8> { (0..s.len() / 2).map(|i| u8::from_str_radix(&s[2 * i..2 * i + 2], 16).unwrap()).collect() }
fn hex(b: &[u8]) -> String { b.iter().map(|x| format!("{:02x}", x)).collect() }
fn be32(n: usize) -> Vec<u8> { (n as u32).to_be_bytes().to_vec() }
fn rd_be(b: &[u8], o: usize) -> usize { u32::from_be_bytes([b[o], b[o + 1], b[o + 2], b[o + 3]]) as usize }
fn rd_le(b: &[u8], o: usize, n: usize) -> usize { (0..n).map(|i| (b[o + i] as usize) << (8 * i)).sum() }

fn b64_encode(b: &[u8]) -> String {
    let mut s = String::new();
    for c in b.chunks(3) {
        let n = (c[0] as u32) << 16 | (*c.get(1).unwrap_or(&0) as u32) << 8 | *c.get(2).unwrap_or(&0) as u32;
        for k in 0..4 { s.push(if k <= c.len() { B64[(n >> (18 - 6 * k)) as usize & 63] as char } else { '=' }); }
    }
    s
}
fn b64_decode(s: &str) -> Vec<u8> {
    let (mut out, mut acc, mut bits) = (vec![], 0u32, 0);
    for ch in s.bytes().filter(|&c| c != b'=') {
        acc = acc << 6 | B64.iter().position(|&x| x == ch).unwrap() as u32;
        bits += 6;
        if bits >= 8 { bits -= 8; out.push((acc >> bits) as u8); acc &= (1 << bits) - 1; }
    }
    out
}

// @step guid-swap
fn guid_swap(kid: &str) -> Result<String, String> {
    if kid.len() != 32 || !kid.bytes().all(|c| c.is_ascii_digit() || (b'a'..=b'f').contains(&c)) {
        return Err("key ID must be 32 lowercase hex digits".into());
    }
    let b = unhex(kid);
    // @note A GUID is written as 4 bytes, 2 bytes, 2 bytes, then 8 bytes. PlayReady writes the first three groups backwards (little-endian) and the last group as it is.
    let mut out = vec![b[3], b[2], b[1], b[0], b[5], b[4], b[7], b[6]];
    out.extend_from_slice(&b[8..]);
    Ok(hex(&out))
}
// @end

// @step common
fn pssh(version: u8, system_id: &str, kids: &[&str], data: &[u8]) -> Vec<u8> {
    let mut body = vec![version, 0, 0, 0];
    body.extend(unhex(system_id));
    if version == 1 { // @note Only version 1 lists key IDs outside the system's own data. Version 0 leaves them inside the data.
        body.extend(be32(kids.len()));
        for k in kids { body.extend(unhex(k)); }
    }
    body.extend(be32(data.len()));
    body.extend_from_slice(data);
    let mut out = be32(8 + body.len());
    out.extend_from_slice(b"pssh");
    out.extend(body);
    out
}

fn common_pssh(kid: &str) -> Vec<u8> { pssh(1, COMMON, &[kid], &[]) } // @note The W3C common system: version 1, the key ID, and no data at all.
// @end

// @step widevine
fn varint(mut n: u64) -> Vec<u8> {
    let mut out = vec![];
    while n > 127 { out.push((n % 128) as u8 | 128); n /= 128; }
    out.push(n as u8);
    out
}

fn widevine_data(kid: &str, content_id: &str, scheme: u64) -> Vec<u8> {
    // @note Protobuf writes each field as a tag, then the value. 0x12 is field 2 (key_id, length-delimited), 0x22 is field 4 (content_id), 0x48 is field 9 (protection_scheme, a number).
    let mut out = vec![0x12, 16];
    out.extend(unhex(kid));
    out.extend([0x22, content_id.len() as u8]);
    out.extend(content_id.bytes());
    out.push(0x48);
    out.extend(varint(scheme));
    out
}

fn widevine_pssh(kid: &str) -> Vec<u8> { pssh(0, WIDEVINE, &[], &widevine_data(kid, "lighthouse", CBCS)) }
// @end

// @step playready-header
fn playready_header(kid: &str) -> String {
    let value = b64_encode(&unhex(&guid_swap(kid).unwrap())); // @note The KID in the header is the swapped GUID, in base64. Writing it unswapped is the classic bug.
    format!(
        "<WRMHEADER xmlns=\"{NAMESPACE}\" version=\"4.3.0.0\"><DATA><PROTECTINFO><KIDS><KID ALGID=\"AESCBC\" VALUE=\"{value}\"></KID></KIDS></PROTECTINFO><LA_URL>https://license.example.com/playready</LA_URL></DATA></WRMHEADER>"
    )
}
// @end

// @step playready-object
fn playready_object(xml: &str) -> Vec<u8> {
    let text: Vec<u8> = xml.encode_utf16().flat_map(|u| u.to_le_bytes()).collect(); // @note The header is UTF-16, two bytes per letter.
    let mut record = vec![1, 0]; // @note One record: type 1 (a PlayReady Header), its length, its text. All little-endian, unlike the pssh box around it.
    record.extend((text.len() as u16).to_le_bytes());
    record.extend(text);
    let mut out = ((6 + record.len()) as u32).to_le_bytes().to_vec();
    out.extend([1, 0]);
    out.extend(record);
    out
}
// @end

// @step read-back
fn read_object(b: &[u8]) -> Result<String, String> {
    if b.len() < 10 { return Err("PlayReady Object is shorter than 10 bytes".into()); }
    let total = rd_le(b, 0, 4);
    if total != b.len() { return Err(format!("length field says {} but there are {} bytes", total, b.len())); }
    if rd_le(b, 4, 2) == 0 { return Err("record count is 0".into()); }
    let (kind, n) = (rd_le(b, 6, 2), rd_le(b, 8, 2)); // @note This toy reads the first record only.
    if 10 + n > b.len() { return Err(format!("record says {} bytes but {} are left", n, b.len() - 10)); }
    if kind != 1 { return Err("first record is not a PlayReady Header".into()); }
    if n % 2 == 1 { return Err("header text has an odd number of bytes".into()); }
    let units: Vec<u16> = (0..n / 2).map(|i| rd_le(b, 10 + 2 * i, 2) as u16).collect();
    Ok(String::from_utf16_lossy(&units))
}

fn header_kid(xml: &str) -> Result<String, String> {
    let i = xml.find("VALUE=\"");
    let j = i.and_then(|i| xml[i + 7..].find('"').map(|k| i + 7 + k));
    let (Some(i), Some(j)) = (i, j) else { return Err("no KID in the header".into()) };
    let raw = b64_decode(&xml[i + 7..j]);
    if raw.len() != 16 { return Err(format!("KID is {} bytes, not 16", raw.len())); }
    guid_swap(&hex(&raw)) // @note Swapping again undoes the swap: this is the key ID the license server looks up.
}

fn pssh_payload(box_: &[u8]) -> Result<(String, Vec<u8>), String> {
    if box_.len() < 32 || &box_[4..8] != b"pssh" || rd_be(box_, 0) != box_.len() { return Err("not exactly one pssh box".into()); }
    if box_[8] > 1 { return Err(format!("pssh version {} is not 0 or 1", box_[8])); }
    let o = 28 + if box_[8] == 1 { 4 + 16 * rd_be(box_, 28) } else { 0 };
    if o + 4 > box_.len() { return Err("pssh is cut short".into()); }
    let size = rd_be(box_, o);
    if o + 4 + size != box_.len() { return Err(format!("pssh data size is {} but {} bytes are left", size, box_.len() - o - 4)); }
    Ok((hex(&box_[12..28]), box_[o + 4..].to_vec()))
}
// @end

// @step show
fn edit(b: &[u8], at: usize, v: &[u8]) -> Vec<u8> { let mut c = b.to_vec(); c[at..at + v.len()].copy_from_slice(v); c }

fn main() {
    let swapped = guid_swap(KID).unwrap();
    println!("key ID {}", KID);
    println!("PlayReady order {}", swapped);
    println!("PlayReady base64 {}", b64_encode(&unhex(&swapped)));
    let (common, wv_data, wv) = (common_pssh(KID), widevine_data(KID, "lighthouse", CBCS), widevine_pssh(KID));
    println!("common pssh {} bytes {}", common.len(), hex(&common));
    println!("widevine data {} bytes {}", wv_data.len(), hex(&wv_data));
    println!("widevine pssh {} bytes {}...", wv.len(), hex(&wv[..28]));
    let xml = playready_header(KID);
    println!("playready header {} characters\n{}", xml.len(), xml);
    let obj = playready_object(&xml);
    let pr = pssh(0, PLAYREADY, &[], &obj);
    println!("playready object {} bytes, begins {}", obj.len(), hex(&obj[..10]));
    println!("playready pssh {} bytes", pr.len());
    let (system, payload) = pssh_payload(&pr).unwrap();
    println!("read back: {} {}", system, header_kid(&read_object(&payload).unwrap()).unwrap());
    let odd = ((obj.len() - 11) as u16).to_le_bytes();
    let tries: Vec<(&str, Result<(), String>)> = vec![
        ("short key ID", guid_swap("7c745cac").map(|_| ())),
        ("object one byte short", read_object(&obj[..obj.len() - 1]).map(|_| ())),
        ("record count 0", read_object(&edit(&obj, 4, &[0, 0])).map(|_| ())),
        ("record longer than the object", read_object(&edit(&obj, 8, &[255, 255])).map(|_| ())),
        ("odd record length", read_object(&edit(&obj, 8, &odd)).map(|_| ())),
        ("record of type 2", read_object(&edit(&obj, 6, &[2, 0])).map(|_| ())),
        ("header without a KID", header_kid("<WRMHEADER></WRMHEADER>").map(|_| ())),
        ("KID of 3 bytes", header_kid("<KID VALUE=\"AAAA\"></KID>").map(|_| ())),
        ("pssh version 2", pssh_payload(&edit(&wv, 8, &[2])).map(|_| ())),
        ("pssh cut short", pssh_payload(&pr[..pr.len() - 1]).map(|_| ())),
    ];
    for (name, r) in tries {
        if let Err(e) = r { println!("{}: refused: {}", name, e); }
    }
}
// @end
