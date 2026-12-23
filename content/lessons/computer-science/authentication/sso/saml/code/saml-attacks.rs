// A model of a SAML 2.0 login: a signed assertion and the checks an app runs, in order. Crates: hmac, sha2 and hex (RustCrypto). Not real XML: use a maintained SAML library in production.
use hmac::{Hmac, Mac};
use sha2::{Digest, Sha256};
use std::collections::{HashMap, HashSet};

const IDP: &str = "https://login.example.com/idp"; // the identity provider's entity ID
const SP: &str = "https://app.example.com/saml/metadata"; // our entity ID: the audience an assertion must name
const ACS: &str = "https://app.example.com/saml/acs"; // our assertion consumer service: where the response is posted
const KEY: &str = "idp-signing-key-4f9a2c"; // a MODEL: real SAML signs with the IdP's RSA or ECDSA private key and checks with its public key
const NOW: i64 = 1_700_000_000; // the moment the assertion is made
const ARRIVES: i64 = NOW + 5; // the moment it reaches the app
const SKEW: i64 = 30; // seconds of slack for clocks that disagree
const REQ: &str = "_9d2e41"; // the AuthnRequest alice's login started with

// @step parse
struct El {
    depth: usize,
    name: String,
    attrs: Vec<(String, String)>,
}

// One element per line, two spaces per level, then name key=value ... Anything else is refused.
fn parse(text: &str) -> Option<Vec<El>> {
    let mut els: Vec<El> = Vec::new();
    for raw in text.split('\n') {
        if raw.trim().is_empty() {
            continue;
        }
        let indent = raw.len() - raw.trim_start().len();
        let words: Vec<&str> = raw.trim().split(' ').collect();
        let depth = indent / 2;
        let too_deep = depth > els.last().map_or(0, |e| e.depth + 1);
        if indent % 2 != 0 || too_deep || words[1..].iter().any(|w| !w.contains('=')) {
            return None; // @note A line that is not well formed makes the whole document invalid.
        }
        let attrs = words[1..].iter().map(|w| { let (k, v) = w.split_once('=').unwrap(); (k.to_string(), v.to_string()) }).collect();
        els.push(El { depth, name: words[0].to_string(), attrs });
    }
    Some(els)
}

fn end(els: &[El], i: usize) -> usize {
    let mut j = i + 1;
    while j < els.len() && els[j].depth > els[i].depth { // @note An element owns every line below it that is indented further.
        j += 1;
    }
    j
}

fn attr<'a>(e: &'a El, key: &str) -> Option<&'a str> {
    e.attrs.iter().find(|(k, _)| k == key).map(|(_, v)| v.as_str())
}

// The attribute `key` of the first element called `name` below element i.
fn get<'a>(els: &'a [El], i: usize, name: &str, key: &str) -> Option<&'a str> {
    (i + 1..end(els, i)).find(|&j| els[j].name == name).and_then(|j| attr(&els[j], key))
}
// @end

// @step canon
fn line(e: &El, base: usize) -> String {
    let attrs: Vec<String> = e.attrs.iter().map(|(k, v)| format!("{k}={v}")).collect();
    format!("{}{}", "  ".repeat(e.depth - base), [vec![e.name.clone()], attrs].concat().join(" "))
}

// The exact text a signature covers: element i and everything below it, the Signature inside it left out.
fn canon(els: &[El], i: usize) -> String {
    let mut out = Vec::new();
    let mut j = i;
    while j < end(els, i) {
        if j > i && els[j].name == "Signature" {
            j = end(els, j); // @note The enveloped-signature rule: a signature never covers itself.
            continue;
        }
        out.push(line(&els[j], els[i].depth)); // @note The indent is counted from this element, so moving it deeper changes nothing.
        j += 1;
    }
    out.join("\n")
}
// @end

// @step sign
fn digest_of(text: &str) -> String {
    hex::encode(Sha256::digest(text.as_bytes())) // @note Step one of XML-DSig: a hash of the exact referenced element.
}

fn sign(info: &str) -> String {
    let mut mac = Hmac::<Sha256>::new_from_slice(KEY.as_bytes()).unwrap();
    mac.update(info.as_bytes()); // @note Step two: sign the small SignedInfo that holds the reference and the digest, not the document.
    hex::encode(mac.finalize().into_bytes())
}
// @end

// @step issue
struct Opts<'a> {
    id: &'a str,
    name: &'a str,
    role: &'a str,
    audience: &'a str,
    recipient: &'a str,
    irt: Option<&'a str>,
    at: i64,
}

impl Default for Opts<'_> {
    fn default() -> Self {
        Opts { id: "_a81c05", name: "alice@example.com", role: "editor", audience: SP, recipient: ACS, irt: Some(REQ), at: NOW }
    }
}

// What the identity provider sends: a response holding one assertion, with its signature inside it.
fn issue(o: Opts) -> String {
    let off = o.at + 240;
    let conf = o.irt.map_or(String::new(), |r| format!(" InResponseTo={r}"));
    let body = [
        format!("Assertion ID={}", o.id),
        format!("  Issuer Value={IDP}"),
        format!("  Subject NameID={}", o.name),
        format!("    SubjectConfirmationData Recipient={} NotOnOrAfter={off}{conf}", o.recipient),
        format!("  Conditions NotBefore={} NotOnOrAfter={off}", o.at - 60),
        format!("    Audience Value={}", o.audience),
        format!("  AuthnStatement AuthnInstant={}", o.at - 10),
        format!("  Attribute Name=role Value={}", o.role),
    ];
    let digest = digest_of(&canon(&parse(&body.join("\n")).unwrap(), 0)); // @note Hash the assertion first, without any signature in it.
    let signature = format!("  Signature Reference={} Digest={digest} SignatureValue={}", o.id, sign(&format!("Reference={};Digest={digest}", o.id)));
    let head = format!("Response ID=_b30c77{conf} Destination={ACS}");
    let mut lines = vec![head];
    for l in std::iter::once(body[0].clone()).chain(std::iter::once(signature)).chain(body[1..].iter().cloned()) { // @note Then put the signature inside the assertion, as its first child.
        lines.push(format!("  {l}"));
    }
    lines.join("\n")
}
// @end

// @step verify
type Row = (String, &'static str, String);

// Run every check in order and stop at the first that fails. Returns the rows, then the name and role, or None for both.
fn verify(text: &str, now: i64, pending: &mut HashSet<String>, seen: &mut HashMap<String, i64>, allow_unsolicited: bool) -> (Vec<Row>, Option<String>, Option<String>) {
    let mut rows: Vec<Row> = Vec::new();
    // records one check and says whether it failed
    fn refused(rows: &mut Vec<Row>, name: &str, bad: Option<String>, ok: String) -> bool {
        let failed = bad.is_some();
        rows.push((name.to_string(), if failed { "FAIL" } else { "pass" }, bad.unwrap_or(ok)));
        failed
    }
    macro_rules! stop {
        ($name:expr, $bad:expr, $ok:expr) => {
            if refused(&mut rows, $name, $bad, $ok) {
                return (rows, None, None);
            }
        };
    }

    let els = parse(text).unwrap_or_default();
    stop!("parse", if els.is_empty() || els[0].name != "Response" { Some("not a response document".to_string()) } else { None }, format!("{} elements", els.len()));
    let ids: Vec<&str> = els.iter().filter_map(|e| attr(e, "ID")).collect();
    let dup = ids.iter().enumerate().find(|(i, x)| ids[..*i].contains(x)).map(|(_, x)| x.to_string());
    stop!("ids", dup.map(|d| format!("ID {d} appears twice")), format!("{} IDs, all different", ids.len()));
    let asserts: Vec<usize> = (0..els.len()).filter(|&i| els[i].name == "Assertion").collect();
    let shape = if asserts.len() != 1 { Some(format!("{} assertions", asserts.len())) } else if els[asserts[0]].depth != 1 { Some("the assertion is not a direct child of the response".to_string()) } else { None };
    stop!("shape", shape, "one assertion, depth 1".to_string());
    let a = asserts[0]; // @note From here on the app reads this one element and nothing else in the document.
    let sig = (a + 1..end(&els, a)).find(|&j| els[j].name == "Signature");
    let aid = attr(&els[a], "ID").unwrap().to_string();
    let named = sig.map_or(false, |s| attr(&els[s], "Reference") == Some(aid.as_str()));
    stop!("reference", if named { None } else { Some("the signature does not name this assertion".to_string()) }, "signature inside the assertion names its ID".to_string());
    let sig = sig.unwrap();
    let want = attr(&els[sig], "Digest").unwrap();
    let value = attr(&els[sig], "SignatureValue").unwrap();
    let mut mac = Hmac::<Sha256>::new_from_slice(KEY.as_bytes()).unwrap();
    mac.update(format!("Reference={aid};Digest={want}").as_bytes());
    let bad = if digest_of(&canon(&els, a)) != want {
        Some("the digest does not fit the element".to_string())
    } else if hex::decode(value).map_or(true, |v| mac.verify_slice(&v).is_err()) { // @note verify_slice compares in constant time, like any secret check.
        Some("the signature value is wrong".to_string())
    } else {
        None
    };
    stop!("signature", bad, "digest fits, signature value fits".to_string());
    let issuer = get(&els, a, "Issuer", "Value").unwrap_or("");
    stop!("issuer", if issuer == IDP { None } else { Some(format!("issuer is {issuer}")) }, IDP.to_string());
    let num = |name: &str, k: &str| get(&els, a, name, k).and_then(|s| s.parse::<i64>().ok()).unwrap_or(0);
    let (nb, na, conf) = (num("Conditions", "NotBefore"), num("Conditions", "NotOnOrAfter"), num("SubjectConfirmationData", "NotOnOrAfter"));
    let late = if nb > now + SKEW { Some("not yet valid") } else if now - SKEW >= na { Some("expired") } else if now - SKEW >= conf { Some("confirmation expired") } else { None };
    stop!("time", late.map(String::from), format!("valid {nb} to {na}, now {now}, slack {SKEW} s")); // @note NotOnOrAfter is the first moment it is no longer good, so a time equal to it fails.
    let aud = get(&els, a, "Audience", "Value").unwrap_or("");
    stop!("audience", if aud == SP { None } else { Some(format!("audience is {aud}")) }, SP.to_string());
    let rcp = get(&els, a, "SubjectConfirmationData", "Recipient").unwrap_or("");
    stop!("recipient", if rcp == ACS { None } else { Some(format!("recipient is {rcp}")) }, ACS.to_string());
    let irt = get(&els, a, "SubjectConfirmationData", "InResponseTo");
    let why = match irt {
        None if allow_unsolicited => None,
        None => Some("no InResponseTo: nobody asked for this".to_string()),
        Some(r) if pending.contains(r) => None,
        Some(r) => Some(format!("we sent no request {r}")),
    };
    let ok = irt.map_or("no InResponseTo, IdP-initiated login allowed".to_string(), |r| format!("request {r} was ours"));
    stop!("reply", why, ok); // @note A response must answer a request this browser's session made. Without one, only if IdP-initiated logins are on.
    stop!("replay", if seen.contains_key(&aid) { Some(format!("{aid} was already used")) } else { None }, format!("{aid} is new")); // @note The ID list is what stops a captured response with no request in it.
    if let Some(r) = irt {
        pending.remove(r); // @note A request is answered once.
    }
    seen.insert(aid, na + SKEW); // @note Keep the ID until the assertion could no longer pass the time check, then forget it.
    let role = (a + 1..end(&els, a)).find(|&j| els[j].name == "Attribute" && attr(&els[j], "Name") == Some("role")).and_then(|j| attr(&els[j], "Value")).map(String::from);
    (rows, get(&els, a, "Subject", "NameID").map(String::from), role)
}

fn outcome(rows: &[Row], name: &Option<String>, role: &Option<String>) -> String {
    match name {
        Some(n) => format!("accepted {n}{}", role.as_ref().map_or(String::new(), |r| format!(" role={r}"))),
        None => format!("refused {}: {}", rows[rows.len() - 1].0, rows[rows.len() - 1].2),
    }
}
// @end

// @step attacks
const MALLORY: &str = "_5c77e0";
const MAIL: &str = "mallory@example.com";

fn mallory(irt: Option<&str>) -> String {
    issue(Opts { id: MALLORY, name: MAIL, role: "viewer", irt, ..Opts::default() }) // @note Mallory has a genuine account, so the IdP really signed this assertion for him.
}

fn wrapped() -> String {
    let real = mallory(Some(REQ));
    let real: Vec<&str> = real.split('\n').collect();
    let evil = issue(Opts { id: "_evil01", role: "admin", ..Opts::default() }); // @note A made-up assertion for alice, with no signature.
    let mut out = vec![real[0].to_string()];
    out.extend(evil.split('\n').skip(1).filter(|l| !l.contains("Signature ")).map(String::from));
    out.push("  Extensions".to_string());
    out.extend(real[1..].iter().map(|l| format!("  {l}"))); // @note The made-up one goes where an app looks. The signed one is hidden one level deeper.
    out.join("\n")
}

fn digest_of_id(doc: &str, id: &str) -> String {
    let els = parse(doc).unwrap();
    let i = els.iter().position(|e| attr(e, "ID") == Some(id)).unwrap();
    digest_of(&canon(&els, i))
}

fn run(label: &str, doc: &str, times: usize, allow: bool) {
    let (mut pending, mut seen) = (HashSet::from([REQ.to_string()]), HashMap::new()); // @note Each case starts from a fresh app state: one pending request, no used IDs.
    let mut last = (Vec::new(), None, None);
    for _ in 0..times {
        last = verify(doc, ARRIVES, &mut pending, &mut seen, allow);
    }
    println!("{label:<23}: {}", outcome(&last.0, &last.1, &last.2));
}

fn main() {
    let same = digest_of_id(&wrapped(), MALLORY) == digest_of_id(&mallory(Some(REQ)), MALLORY);
    println!("moved into Extensions: {}", if same { "digest unchanged" } else { "digest changed" });
    run("alice, first post", &issue(Opts::default()), 1, false);
    run("wrapped assertion", &wrapped(), 1, false);
    run("duplicate ID", &wrapped().replacen("ID=_evil01", &format!("ID={MALLORY}"), 1), 1, false);
    run("edited name", &mallory(Some(REQ)).replacen(MAIL, "alice@example.com", 1), 1, false);
    run("another app's audience", &issue(Opts { audience: "https://wiki.example.com/saml/metadata", ..Opts::default() }), 1, false);
    run("another ACS URL", &issue(Opts { recipient: "https://staging.example.com/saml/acs", ..Opts::default() }), 1, false);
    run("captured long ago", &issue(Opts { at: NOW - 600, ..Opts::default() }), 1, false);
    run("posted twice", &issue(Opts::default()), 2, false);
    run("IdP-initiated, off", &issue(Opts { irt: None, ..Opts::default() }), 1, false);
    run("IdP-initiated, twice", &issue(Opts { irt: None, ..Opts::default() }), 2, true);
    run("pushed into alice", &mallory(Some("_c5510e")), 1, false);
}
// @end
