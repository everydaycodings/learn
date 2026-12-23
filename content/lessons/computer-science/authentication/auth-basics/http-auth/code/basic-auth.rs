// The framework side of HTTP authentication: read a challenge that offers several schemes (RFC 9110), choose one, and answer Bearer requests with the right status and error (RFC 6750). Standard library only.
use std::collections::HashMap;

const REALM: &str = "example.com";
const OFFER: &str = r#"Bearer realm="example.com", Basic realm="example.com, staff", charset="UTF-8""#;
const NOW: u32 = 1000;

fn token(t: &str) -> Option<(&'static str, u32)> {
    match t {
        "t-9c1e" => Some(("read", 2000)),
        "t-31d0" => Some(("read write", 500)),
        _ => None,
    }
}

// @step parse
struct Challenge {
    scheme: String,
    params: HashMap<String, String>,
}

fn split_list(text: &str) -> Vec<String> {
    let chars: Vec<char> = text.chars().collect();
    let (mut out, mut cur, mut in_q, mut i) = (Vec::new(), String::new(), false, 0);
    while i < chars.len() {
        let c = chars[i];
        if in_q && c == '\\' && i + 1 < chars.len() { // @note Inside quotes a backslash makes the next character plain, so \" does not end the string.
            cur.push(c);
            cur.push(chars[i + 1]);
            i += 2;
            continue;
        }
        if c == '"' {
            in_q = !in_q;
        }
        if c == ',' && !in_q { // @note Commas split the list only outside quotes. The realm "example.com, staff" stays in one piece.
            out.push(cur.trim().to_string());
            cur.clear();
        } else {
            cur.push(c);
        }
        i += 1;
    }
    out.push(cur.trim().to_string());
    out.into_iter().filter(|p| !p.is_empty()).collect()
}

fn unquote(v: &str) -> String {
    let c: Vec<char> = v.chars().collect();
    if c.len() < 2 || c[0] != '"' || c[c.len() - 1] != '"' {
        return v.to_string();
    }
    let (mut out, mut i) = (String::new(), 1); // @note Drop the quotes, and the backslash of each escape: the character after it is kept as it is.
    while i < c.len() - 1 {
        if c[i] == '\\' {
            i += 1;
        }
        out.push(c[i]);
        i += 1;
    }
    out
}

fn put(c: &mut Challenge, kv: &str) {
    let (k, v) = kv.split_once('=').unwrap();
    c.params.insert(k.trim().to_lowercase(), unquote(v.trim()));
}

fn parse_challenges(text: &str) -> Vec<Challenge> {
    let mut out: Vec<Challenge> = Vec::new();
    for piece in split_list(text) {
        match piece.split_once('=') {
            Some((name, _)) if !name.trim().contains(' ') => put(out.last_mut().unwrap(), &piece), // @note No space before the equals sign: a parameter of the challenge before it.
            _ => { // @note Otherwise a new challenge begins. The word before the first space is the scheme, and a parameter may follow it.
                let (scheme, first) = piece.split_once(' ').unwrap_or((&piece, ""));
                out.push(Challenge { scheme: scheme.to_string(), params: HashMap::new() });
                if !first.is_empty() {
                    put(out.last_mut().unwrap(), first);
                }
            }
        }
    }
    out
}

fn pick(cs: &[Challenge], have_token: bool) -> String {
    let offered: Vec<String> = cs.iter().map(|c| c.scheme.to_lowercase()).collect(); // @note Scheme names are case-insensitive.
    for s in ["digest", "bearer", "basic"] { // @note The client goes by its own list, strongest first. RFC 9110 says to choose the most secure scheme it understands.
        if offered.iter().any(|o| o == s) && (s != "bearer" || have_token) {
            return s[..1].to_uppercase() + &s[1..];
        }
    }
    "none".to_string() // @note Only schemes the client does not know: it cannot log in.
}
// @end

// @step bearer
fn challenge(extra: &[(&str, &str)]) -> String {
    let mut parts = vec![format!("realm=\"{}\"", REALM)];
    for (k, v) in extra {
        parts.push(format!("{}=\"{}\"", k, v));
    }
    format!("Bearer {}", parts.join(", "))
}

fn bearer_reply(header: Option<&str>, query: Option<&str>, need: &str) -> (u32, Option<String>) {
    let tok;
    match (header, query) {
        (Some(h), q) => {
            let (scheme, rest) = h.split_once(' ').unwrap_or((h, ""));
            if scheme.to_lowercase() != "bearer" { // @note Another scheme: the server says what it accepts, and gives no error code.
                return (401, Some(challenge(&[])));
            }
            if q.is_some() { // @note Two ways to send a token in one request is a malformed request (RFC 6750 section 3.1).
                return (400, Some(challenge(&[("error", "invalid_request")])));
            }
            tok = rest;
        }
        (None, Some(_)) => { // @note RFC 6750 allows access_token in the URL, RFC 9700 says clients must not use it, so this server refuses it. Logs, history and Referer headers would keep it.
            return (400, Some(challenge(&[("error", "invalid_request")])));
        }
        (None, None) => return (401, Some(challenge(&[]))), // @note No credentials at all: 401 and the bare challenge. RFC 6750 says to leave out the error code, because nothing failed yet.
    }
    let Some((scopes, expires)) = token(tok) else {
        return (401, Some(challenge(&[("error", "invalid_token")])));
    };
    if expires <= NOW { // @note Expired is invalid_token too, and the client may fetch a new token and try again.
        return (401, Some(challenge(&[("error", "invalid_token"), ("error_description", "The access token expired")])));
    }
    if !scopes.split(' ').any(|s| s == need) { // @note A real token that lacks the scope is 403: a new login would not help. The scope that is needed goes into the challenge.
        return (403, Some(challenge(&[("error", "insufficient_scope"), ("scope", need)])));
    }
    (200, None)
}
// @end

// @step demo
fn line(label: &str, text: &str) {
    println!("{:<23}: {}", label, text);
}

fn show(label: &str, (status, www): (u32, Option<String>)) {
    line(label, &format!("{} {}", status, www.unwrap_or("OK".to_string())));
}

fn main() {
    let cs = parse_challenges(OFFER);
    line("challenges", &format!("{}, {}", cs[0].scheme, cs[1].scheme));
    line("basic realm", &cs[1].params["realm"]); // @note The comma and the space are part of the realm, not a separator.
    line("basic charset", &cs[1].params["charset"]);
    line("no token, client uses", &pick(&cs, false));
    line("with token, client uses", &pick(&cs, true));
    line("only Negotiate offered", &pick(&parse_challenges("Negotiate"), true));
    show("no credentials", bearer_reply(None, None, "read"));
    show("unknown token", bearer_reply(Some("Bearer t-nope"), None, "read"));
    show("expired token", bearer_reply(Some("Bearer t-31d0"), None, "read"));
    show("token without scope", bearer_reply(Some("Bearer t-9c1e"), None, "write"));
    show("good token", bearer_reply(Some("Bearer t-9c1e"), None, "read"));
    show("token in the URL", bearer_reply(None, Some("t-9c1e"), "read"));
    show("header and URL", bearer_reply(Some("Bearer t-9c1e"), Some("t-9c1e"), "read"));
    show("Basic sent instead", bearer_reply(Some("Basic YWxpY2U6"), None, "read"));
}
// @end
