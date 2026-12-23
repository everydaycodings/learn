// Read an HLS playlist: attribute lists with quoted commas, relative links, a master playlist and a media playlist, and bad input.
// No crates. Run with: rustc hls-parse.rs && ./hls-parse
const MASTER: &str = r#"#EXTM3U
#EXT-X-VERSION:7
#EXT-X-INDEPENDENT-SEGMENTS
#EXT-X-SESSION-KEY:METHOD=SAMPLE-AES,URI="skd://7c745cac571cf7d74128e25c83c9a84e",KEYFORMAT="com.apple.streamingkeydelivery",KEYFORMATVERSIONS="1"
#EXT-X-STREAM-INF:BANDWIDTH=400000,AVERAGE-BANDWIDTH=330000,RESOLUTION=426x240,CODECS="avc1.42c01e,mp4a.40.2",FRAME-RATE=24.000
v240/index.m3u8
#EXT-X-STREAM-INF:BANDWIDTH=800000,AVERAGE-BANDWIDTH=700000,RESOLUTION=640x360,CODECS="avc1.4d401e,mp4a.40.2",FRAME-RATE=24.000
v360/index.m3u8
#EXT-X-STREAM-INF:BANDWIDTH=2800000,AVERAGE-BANDWIDTH=2400000,RESOLUTION=1280x720,CODECS="avc1.64001f,mp4a.40.2",FRAME-RATE=24.000
v720/index.m3u8
#EXT-X-STREAM-INF:BANDWIDTH=5000000,AVERAGE-BANDWIDTH=4300000,RESOLUTION=1920x1080,CODECS="avc1.640028,mp4a.40.2",FRAME-RATE=24.000
v1080/index.m3u8
"#;
const MEDIA: &str = r#"#EXTM3U
#EXT-X-VERSION:7
#EXT-X-TARGETDURATION:6
#EXT-X-MEDIA-SEQUENCE:0
#EXT-X-PLAYLIST-TYPE:VOD
#EXT-X-KEY:METHOD=SAMPLE-AES,URI="skd://7c745cac571cf7d74128e25c83c9a84e",KEYFORMAT="com.apple.streamingkeydelivery",KEYFORMATVERSIONS="1"
#EXT-X-MAP:URI="init.mp4"
#EXTINF:6.000,
seg_0.m4s
#EXTINF:6.000,
seg_1.m4s
#EXTINF:6.000,
seg_2.m4s
#EXTINF:6.000,
seg_3.m4s
#EXTINF:6.000,
seg_4.m4s
#EXTINF:6.000,
seg_5.m4s
#EXTINF:6.000,
seg_6.m4s
#EXTINF:6.000,
seg_7.m4s
#EXT-X-ENDLIST
"#;
const LIVE: &str = r#"#EXTM3U
#EXT-X-VERSION:7
#EXT-X-TARGETDURATION:6
#EXT-X-MEDIA-SEQUENCE:1200
#EXT-X-MAP:URI="init.mp4"
#EXTINF:6.000,
seg_1200.m4s
#EXTINF:6.000,
seg_1201.m4s
#EXTINF:6.000,
seg_1202.m4s
"#;

const MASTER_URL: &str = "https://cdn.example.com/lighthouse/hls/master.m3u8";
const MEDIA_URL: &str = "https://cdn.example.com/lighthouse/hls/v720/index.m3u8";

// @step attrs
fn attr(list: &str, name: &str) -> String {
    let mut i = 0;
    while i < list.len() {
        let eq = match list[i..].find('=') {
            Some(p) => i + p,
            None => break,
        };
        let quoted = list[eq + 1..].starts_with('"');
        let skip = if quoted { 2 } else { 1 };
        let start = eq + skip;
        let end = match list[start..].find(if quoted { '"' } else { ',' }) { // @note A quoted value runs to its closing quote, so a comma inside it, as in CODECS="avc1.42c01e,mp4a.40.2", does not end it.
            Some(p) => start + p,
            None => list.len(),
        };
        if &list[i..eq] == name {
            return list[start..end].to_string();
        }
        i = end + skip;
    }
    String::new()
}
// @end

// @step resolve
fn scheme_end(s: &str) -> Option<usize> {
    let b = s.as_bytes();
    if b.is_empty() || !b[0].is_ascii_alphabetic() {
        return None;
    }
    for i in 1..b.len() {
        if b[i] == b':' {
            return Some(i);
        }
        if !(b[i].is_ascii_alphanumeric() || b"+.-".contains(&b[i])) {
            return None;
        }
    }
    None
}

fn resolve(base: &str, reference: &str) -> String {
    if scheme_end(reference).is_some() {
        return reference.to_string(); // @note A link that starts with a scheme such as https: or skd: is already complete.
    }
    let b = match scheme_end(base) {
        Some(b) if base[b..].starts_with("://") => b,
        _ => return reference.to_string(),
    };
    let bb = base.as_bytes();
    let mut host_end = b + 3;
    while host_end < bb.len() && !b"/?#".contains(&bb[host_end]) {
        host_end += 1;
    }
    if reference.starts_with("//") {
        return format!("{}{}", &base[..b + 1], reference);
    }
    let mut path_end = host_end;
    while path_end < bb.len() && !b"?#".contains(&bb[path_end]) {
        path_end += 1;
    }
    let path = if path_end == host_end { "/" } else { &base[host_end..path_end] };
    let rb = reference.as_bytes();
    let mut cut = 0;
    while cut < rb.len() && !b"?#".contains(&rb[cut]) {
        cut += 1;
    }
    let merged = if reference.starts_with('/') {
        reference[..cut].to_string()
    } else {
        format!("{}{}", &path[..path.rfind('/').map_or(0, |p| p + 1)], &reference[..cut]) // @note A link without a leading slash starts from the folder of the playlist that holds it.
    };
    let mut out: Vec<&str> = Vec::new();
    let segs: Vec<&str> = merged.split('/').collect();
    for (i, s) in segs.iter().enumerate() {
        let last = i == segs.len() - 1;
        if *s == "." {
            if last {
                out.push("");
            }
        } else if *s == ".." { // @note Two dots mean go up one folder, but never above the root.
            if out.len() > 1 {
                out.pop();
            }
            if last {
                out.push("");
            }
        } else {
            out.push(s);
        }
    }
    format!("{}{}{}", &base[..host_end], out.join("/"), &reference[cut..])
}
// @end

// @step master
fn playlist_lines(text: &str) -> Result<Vec<String>, String> {
    let all: Vec<&str> = text.split('\n').map(|l| l.trim()).collect();
    if all[0] != "#EXTM3U" {
        return Err("not a playlist: the first line is not #EXTM3U".into()); // @note Every playlist must start with #EXTM3U. An empty file or a web page fails here.
    }
    Ok(all[1..].iter().filter(|l| !l.is_empty()).map(|l| l.to_string()).collect())
}

struct Variant {
    bandwidth: u64,
    resolution: String,
    codecs: String,
    uri: String,
}

fn parse_master(text: &str, base: &str) -> Result<(Vec<Variant>, String), String> {
    let mut variants = Vec::new();
    let mut session_key = String::new();
    let mut pending: Option<String> = None;
    for l in playlist_lines(text)? {
        if let Some(rest) = l.strip_prefix("#EXT-X-STREAM-INF:") {
            pending = Some(rest.to_string());
        } else if let Some(rest) = l.strip_prefix("#EXT-X-SESSION-KEY:") {
            session_key = rest.to_string();
        } else if !l.starts_with('#') && pending.is_some() { // @note The line after a STREAM-INF tag is the address of that rendition's own playlist.
            let p = pending.take().unwrap();
            let bandwidth = attr(&p, "BANDWIDTH").parse().map_err(|_| "EXT-X-STREAM-INF without BANDWIDTH".to_string())?;
            variants.push(Variant { bandwidth, resolution: attr(&p, "RESOLUTION"), codecs: attr(&p, "CODECS"), uri: resolve(base, &l) });
        }
    }
    Ok((variants, session_key))
}
// @end

// @step media
struct Media {
    target: u32,
    sequence: u32,
    ended: bool,
    init: String,
    segments: Vec<(u32, f64, String)>,
}

fn parse_media(text: &str, base: &str) -> Result<Media, String> {
    let mut m = Media { target: 0, sequence: 0, ended: false, init: String::new(), segments: Vec::new() };
    let mut duration = -1.0;
    for l in playlist_lines(text)? {
        if let Some(rest) = l.strip_prefix("#EXT-X-TARGETDURATION:") {
            m.target = rest.parse().unwrap_or(0);
        } else if let Some(rest) = l.strip_prefix("#EXT-X-MEDIA-SEQUENCE:") {
            m.sequence = rest.parse().unwrap_or(0);
        } else if let Some(rest) = l.strip_prefix("#EXT-X-MAP:") {
            m.init = resolve(base, &attr(rest, "URI")); // @note For fragmented MP4 the map line names the init segment (ftyp and moov) that comes before every media segment.
        } else if let Some(rest) = l.strip_prefix("#EXTINF:") {
            duration = rest.split(',').next().unwrap().parse().unwrap_or(0.0);
        } else if l == "#EXT-X-ENDLIST" {
            m.ended = true; // @note No end tag means the stream is live: more segments will appear and the player must reload the playlist.
        } else if !l.starts_with('#') && duration >= 0.0 {
            let seq = m.sequence + m.segments.len() as u32; // @note A segment's number is the playlist's media sequence plus its place in the list.
            m.segments.push((seq, duration, resolve(base, &l)));
            duration = -1.0;
        }
    }
    if m.target == 0 {
        return Err("media playlist without EXT-X-TARGETDURATION".into());
    }
    Ok(m)
}
// @end

fn vod_or_live(ended: bool) -> &'static str {
    if ended { "vod" } else { "live" }
}

fn main() {
    let (variants, key) = parse_master(MASTER, MASTER_URL).unwrap();
    println!("variants {}", variants.len());
    for v in &variants {
        println!("  {} {} {} {}", v.bandwidth, v.resolution, v.codecs, v.uri);
    }
    let keyformat = attr(&key, "KEYFORMAT");
    println!("session key: {} {} {}", attr(&key, "METHOD"), attr(&key, "URI"), if keyformat.is_empty() { "identity" } else { &keyformat });
    let m = parse_media(MEDIA, MEDIA_URL).unwrap();
    let total: f64 = m.segments.iter().map(|s| s.1).sum();
    println!("media: target {} sequence {} {} segments {} total {:.3}s", m.target, m.sequence, vod_or_live(m.ended), m.segments.len(), total);
    println!("init {}", m.init);
    for s in [&m.segments[0], &m.segments[m.segments.len() - 1]] {
        println!("seg {} {:.3} {}", s.0, s.1, s.2);
    }
    let l = parse_media(LIVE, MEDIA_URL).unwrap();
    println!("live: sequence {} to {} {}", l.sequence, l.segments[l.segments.len() - 1].0, vod_or_live(l.ended));
    for (name, text) in [("empty", ""), ("no tag", "#EXT-X-VERSION:7\nseg.m4s\n"), ("no bandwidth", "#EXTM3U\n#EXT-X-STREAM-INF:CODECS=\"avc1.42c01e,mp4a.40.2\"\nv.m3u8\n")] {
        match parse_master(text, MASTER_URL) {
            Ok(_) => println!("{}: ok", name),
            Err(e) => println!("{}: error {}", name, e),
        }
    }
}
