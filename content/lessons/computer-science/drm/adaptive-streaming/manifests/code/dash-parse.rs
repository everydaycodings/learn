// Read a DASH manifest (MPD): a small XML reader, templates and timelines, and the content protection elements.
// No crates. Run with: rustc dash-parse.rs && ./dash-parse
const MPD: &str = r#"<?xml version="1.0" encoding="UTF-8"?>
<MPD xmlns="urn:mpeg:dash:schema:mpd:2011" xmlns:cenc="urn:mpeg:cenc:2013" profiles="urn:mpeg:dash:profile:isoff-live:2011" type="static" mediaPresentationDuration="PT48S" minBufferTime="PT4S">
  <Period id="1" start="PT0S">
    <AdaptationSet contentType="video" mimeType="video/mp4" segmentAlignment="true" startWithSAP="1">
      <ContentProtection schemeIdUri="urn:mpeg:dash:mp4protection:2011" value="cbcs" cenc:default_KID="7c745cac-571c-f7d7-4128-e25c83c9a84e"/>
      <ContentProtection schemeIdUri="urn:uuid:edef8ba9-79d6-4ace-a3c8-27dcd51d21ed"/>
      <ContentProtection schemeIdUri="urn:uuid:9a04f079-9840-4286-ab92-e65be0885f95"/>
      <SegmentTemplate timescale="1000" duration="6000" initialization="$RepresentationID$/init.mp4" media="$RepresentationID$/seg_$Number$.m4s"/>
      <Representation id="v240" bandwidth="400000" width="426" height="240" codecs="avc1.42c01e"/>
      <Representation id="v360" bandwidth="800000" width="640" height="360" codecs="avc1.4d401e"/>
      <Representation id="v720" bandwidth="2800000" width="1280" height="720" codecs="avc1.64001f"/>
      <Representation id="v1080" bandwidth="5000000" width="1920" height="1080" codecs="avc1.640028"/>
    </AdaptationSet>
    <AdaptationSet contentType="audio" mimeType="audio/mp4" lang="en">
      <ContentProtection schemeIdUri="urn:mpeg:dash:mp4protection:2011" value="cbcs" cenc:default_KID="7c745cac-571c-f7d7-4128-e25c83c9a84e"/>
      <ContentProtection schemeIdUri="urn:uuid:edef8ba9-79d6-4ace-a3c8-27dcd51d21ed"/>
      <ContentProtection schemeIdUri="urn:uuid:9a04f079-9840-4286-ab92-e65be0885f95"/>
      <SegmentTemplate timescale="48000" initialization="$RepresentationID$/init.mp4" media="$RepresentationID$/t$Time$.m4s">
        <SegmentTimeline>
          <S t="0" d="288000" r="7"/>
        </SegmentTimeline>
      </SegmentTemplate>
      <Representation id="a1" bandwidth="128000" codecs="mp4a.40.2" audioSamplingRate="48000"/>
    </AdaptationSet>
  </Period>
</MPD>
"#;

const MPD_URL: &str = "https://cdn.example.com/lighthouse/dash/manifest.mpd";

// @step xml
struct Node {
    name: String,
    raw: String,
    parent: Option<usize>,
}

// Every element in document order, with the text of its attributes and the index of its parent.
fn parse_xml(text: &str) -> Result<Vec<Node>, String> {
    let mut nodes: Vec<Node> = Vec::new();
    let mut stack: Vec<usize> = Vec::new();
    let mut i = 0;
    while let Some(p) = text[i..].find('<') {
        let lt = i + p;
        if text[lt..].starts_with("<!--") {
            match text[lt..].find("-->") {
                Some(e) => { i = lt + e + 3; continue; }
                None => break,
            }
        }
        if text[lt..].starts_with("<?") {
            match text[lt..].find("?>") {
                Some(e) => { i = lt + e + 2; continue; }
                None => break,
            }
        }
        let gt = lt + text[lt..].find('>').ok_or("unfinished tag")?;
        i = gt + 1;
        if text[lt + 1..].starts_with('/') {
            stack.pop();
            continue;
        }
        let self_closing = text[..gt].ends_with('/');
        let inner = &text[lt + 1..if self_closing { gt - 1 } else { gt }];
        let (name, raw) = match inner.find(char::is_whitespace) {
            Some(sp) => (&inner[..sp], &inner[sp..]),
            None => (inner, ""),
        };
        nodes.push(Node { name: name.to_string(), raw: raw.to_string(), parent: stack.last().copied() }); // @note A node remembers its parent, so "the children of this AdaptationSet" is a filter. Text, entities and namespaces are not handled: this is a small reader, not an XML parser.
        if !self_closing {
            stack.push(nodes.len() - 1);
        }
    }
    Ok(nodes)
}

// The value of name="..." inside a tag's attribute text. The name must follow a space, so d does not match id.
fn xattr(raw: &str, name: &str) -> String {
    let needle = format!(" {}=\"", name);
    match raw.find(&needle) {
        None => String::new(),
        Some(at) => {
            let start = at + needle.len();
            raw[start..].find('"').map_or(String::new(), |e| raw[start..start + e].to_string())
        }
    }
}
// @end

// @step fill
// "PT1H2M3.5S" is 3723.5 seconds. Only hours, minutes and seconds are read.
fn iso_seconds(s: &str) -> f64 {
    let Some(rest) = s.strip_prefix("PT") else { return 0.0 };
    let (mut total, mut num) = (0.0, String::new());
    for c in rest.chars() {
        if c.is_ascii_digit() || c == '.' {
            num.push(c);
        } else {
            let unit = match c { 'H' => 3600.0, 'M' => 60.0, _ => 1.0 };
            total += num.parse::<f64>().unwrap_or(0.0) * unit;
            num.clear();
        }
    }
    total
}

fn fill_template(t: &str, id: &str, number: u64, time: u64) -> String {
    t.replace("$RepresentationID$", id).replace("$Number$", &number.to_string()).replace("$Time$", &time.to_string()) // @note The three names a player swaps for real values. A real parser also handles widths such as $Number%05d$.
}

// Entries are (t, d, r): t is where the entry starts (None means right after the one before), d is its length, r is how many times it repeats after the first.
fn timeline_times(entries: &[(Option<u64>, u64, u64)]) -> Vec<u64> {
    let mut times = Vec::new();
    let mut next = 0;
    for &(t, d, r) in entries {
        let mut at = t.unwrap_or(next);
        for _ in 0..=r { // @note r="7" means eight segments, not seven: the first plus seven repeats.
            times.push(at);
            at += d;
        }
        next = at;
    }
    times
}
// @end

// resolve and scheme_end are the by-hand link joining from the HLS listing.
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

// @step mpd
struct Rep {
    id: String,
    bandwidth: u64,
    size: String,
    init: String,
    urls: Vec<String>,
}

struct Set {
    kind: String,
    mime: String,
    protection: Vec<(String, String, String)>,
    reps: Vec<Rep>,
}

fn parse_mpd(text: &str, base: &str) -> Result<(String, f64, Vec<Set>), String> {
    let nodes = parse_xml(text)?;
    let kids = |parent: usize, name: &str| -> Vec<usize> {
        (0..nodes.len()).filter(|&i| nodes[i].parent == Some(parent) && nodes[i].name == name).collect()
    };
    let root = nodes.iter().position(|n| n.name == "MPD").ok_or("not a manifest: no MPD element")?;
    let period = *kids(root, "Period").first().ok_or("not a manifest: no Period element")?;
    let duration = iso_seconds(&xattr(&nodes[root].raw, "mediaPresentationDuration"));
    let mut sets = Vec::new();
    for a in kids(period, "AdaptationSet") {
        let protection = kids(a, "ContentProtection")
            .iter()
            .map(|&c| (xattr(&nodes[c].raw, "schemeIdUri"), xattr(&nodes[c].raw, "value"), xattr(&nodes[c].raw, "cenc:default_KID").replace('-', "")))
            .collect();
        let mut reps = Vec::new();
        for r in kids(a, "Representation") {
            let mut tpls = kids(r, "SegmentTemplate");
            if tpls.is_empty() {
                tpls = kids(a, "SegmentTemplate"); // @note A template may sit on the Representation or be shared by the whole AdaptationSet. The nearest one wins.
            }
            let raw = &nodes[r].raw;
            let id = xattr(raw, "id");
            let size = if xattr(raw, "width").is_empty() { "-".to_string() } else { format!("{}x{}", xattr(raw, "width"), xattr(raw, "height")) };
            let (mut init, mut urls) = (String::new(), Vec::new());
            if let Some(&tpl) = tpls.first() {
                let t = &nodes[tpl].raw;
                let timescale: f64 = xattr(t, "timescale").parse().unwrap_or(1.0);
                let start_number: u64 = xattr(t, "startNumber").parse().unwrap_or(1);
                let times = match kids(tpl, "SegmentTimeline").first() {
                    Some(&tl) => {
                        let entries: Vec<(Option<u64>, u64, u64)> = kids(tl, "S")
                            .iter()
                            .map(|&s| (xattr(&nodes[s].raw, "t").parse().ok(), xattr(&nodes[s].raw, "d").parse().unwrap_or(0), xattr(&nodes[s].raw, "r").parse().unwrap_or(0)))
                            .collect();
                        timeline_times(&entries)
                    }
                    None => {
                        let d: u64 = xattr(t, "duration").parse().unwrap_or(1);
                        let count = (duration * timescale / d as f64).ceil() as u64; // @note With no timeline, every segment lasts exactly duration, so the count is the film length divided by it, rounded up.
                        (0..count).map(|k| k * d).collect()
                    }
                };
                init = resolve(base, &fill_template(&xattr(t, "initialization"), &id, 0, 0));
                urls = times.iter().enumerate().map(|(k, &tm)| resolve(base, &fill_template(&xattr(t, "media"), &id, start_number + k as u64, tm))).collect();
            }
            reps.push(Rep { id, bandwidth: xattr(raw, "bandwidth").parse().unwrap_or(0), size, init, urls });
        }
        sets.push(Set { kind: xattr(&nodes[a].raw, "contentType"), mime: xattr(&nodes[a].raw, "mimeType"), protection, reps });
    }
    Ok((xattr(&nodes[root].raw, "type"), duration, sets))
}
// @end

fn main() {
    let (kind, duration, sets) = parse_mpd(MPD, MPD_URL).unwrap();
    println!("mpd {} {:.3}s", kind, duration);
    for s in &sets {
        println!("set {} {}", s.kind, s.mime);
        for (scheme, value, kid) in &s.protection {
            if scheme == "urn:mpeg:dash:mp4protection:2011" {
                println!("  protection scheme {} kid {}", value, kid);
            } else {
                println!("  protection system {}", &scheme[9..]);
            }
        }
        for r in &s.reps {
            println!("  rep {} {} {} segments {}", r.id, r.bandwidth, r.size, r.urls.len());
            println!("    init {}", r.init);
            println!("    first {}", r.urls[0]);
            println!("    last {}", r.urls[r.urls.len() - 1]);
        }
    }
    for (name, text) in [("empty", ""), ("not xml", "hello")] {
        match parse_mpd(text, MPD_URL) {
            Ok(_) => println!("{}: ok", name),
            Err(e) => println!("{}: error {}", name, e),
        }
    }
}
