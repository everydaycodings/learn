// Cargo.toml:  openssl = "=0.10.83"   (the OpenSSL library, called from Rust)
// Real X.509 verification with the openssl crate. Run with: cargo run
use openssl::stack::Stack;
use openssl::x509::store::X509StoreBuilder;
use openssl::x509::verify::X509VerifyParam;
use openssl::x509::{X509StoreContext, X509};

// @step certs
// Five test certificates, made once with ECDSA P-256 and pasted in. Nothing here is secret: certificates are public.
const ROOT: &str = r"-----BEGIN CERTIFICATE-----
MIIBhjCCASygAwIBAgIBATAKBggqhkjOPQQDAjAaMRgwFgYDVQQDDA9FeGFtcGxl
IFJvb3QgQ0EwHhcNMjYwMTAxMDAwMDAwWhcNNDYwMTAxMDAwMDAwWjAaMRgwFgYD
VQQDDA9FeGFtcGxlIFJvb3QgQ0EwWTATBgcqhkjOPQIBBggqhkjOPQMBBwNCAAQj
AK3GYG+bb8SKgkWsUwj8Nf94C3Lahn1bkoLsRpYS3sBcwBRmHkW70eR9RVRyU3Db
Bpx6vSzpO7EGymPAw7Ruo2MwYTAPBgNVHRMBAf8EBTADAQH/MB0GA1UdDgQWBBR2
jXbgs32c454vRYijOV9mYlQ4kTAfBgNVHSMEGDAWgBR2jXbgs32c454vRYijOV9m
YlQ4kTAOBgNVHQ8BAf8EBAMCAQYwCgYIKoZIzj0EAwIDSAAwRQIgJqARPCRag1Yu
Tqykx9SuA6bGKRvfugnFuKr7HywvzpoCIQDKyIyiUZr+t2nKLMVAO4WfBXoeVrX/
4vj/998aIVQzQg==
-----END CERTIFICATE-----
"; // @note A self-signed root, valid 2026 to 2046. Verifiers hold it in a trust store.
const ISSUING: &str = r"-----BEGIN CERTIFICATE-----
MIIBjDCCATKgAwIBAgIBAjAKBggqhkjOPQQDAjAaMRgwFgYDVQQDDA9FeGFtcGxl
IFJvb3QgQ0EwHhcNMjYwMTAxMDAwMDAwWhcNMzYwMTAxMDAwMDAwWjAdMRswGQYD
VQQDDBJFeGFtcGxlIElzc3VpbmcgQ0EwWTATBgcqhkjOPQIBBggqhkjOPQMBBwNC
AARxo6ptuKpJw/ENUpX4kP//uaAysYh1kVefdw5DP94LYt16865i78UFJoKchPyx
ju4ARMnlIKYdmh8z4FZZJtt0o2YwZDASBgNVHRMBAf8ECDAGAQH/AgEAMB0GA1Ud
DgQWBBQu4sjpwj0uNqTMD5moNd5v4m+mrDAfBgNVHSMEGDAWgBR2jXbgs32c454v
RYijOV9mYlQ4kTAOBgNVHQ8BAf8EBAMCAQYwCgYIKoZIzj0EAwIDSAAwRQIhAP0A
YHifHmcRbsYjOQLNnYIgvJKyqg2VzabQUI+5Rd+IAiAe8JF/g9k4MVGqhbbj3Z6I
wvpOYOGSpcbsSaxhMz1Otw==
-----END CERTIFICATE-----
"; // @note The intermediate: CA:TRUE, path length 0, signed by the root.
const BANK: &str = r"-----BEGIN CERTIFICATE-----
MIIBxDCCAWugAwIBAgIBAzAKBggqhkjOPQQDAjAdMRswGQYDVQQDDBJFeGFtcGxl
IElzc3VpbmcgQ0EwHhcNMjYxMjEwMDAwMDAwWhcNMjcwMzEwMDAwMDAwWjAXMRUw
EwYDVQQDDAxiYW5rLmV4YW1wbGUwWTATBgcqhkjOPQIBBggqhkjOPQMBBwNCAASV
3yeL4wGXm2VyzLy8k29uw+IJLDd1tB45FejbkG8bAi1G/qeDhZ8mCRPkjYBG+9jz
bMqWdGfVEivBc1Sz6u1fo4GhMIGeMAwGA1UdEwEB/wQCMAAwHQYDVR0OBBYEFA4M
fRW4zzNvXvomfQNxWuckwMPQMB8GA1UdIwQYMBaAFC7iyOnCPS42pMwPmag13m/i
b6asMA4GA1UdDwEB/wQEAwIHgDATBgNVHSUEDDAKBggrBgEFBQcDATApBgNVHREE
IjAgggxiYW5rLmV4YW1wbGWCEHd3dy5iYW5rLmV4YW1wbGUwCgYIKoZIzj0EAwID
RwAwRAIgOODSZGwauNk/S4WT/d3fiTxv8xCz3l4QrOMZnpiVs0oCIDYsrzK9atKG
28nqrXyksUgsiUPhwDcYHJE7TKWnLNkE
-----END CERTIFICATE-----
"; // @note The leaf for bank.example and www.bank.example. CA:FALSE, valid 90 days from 2026-12-10.
const MALLORY: &str = r"-----BEGIN CERTIFICATE-----
MIIBhjCCASygAwIBAgIBBDAKBggqhkjOPQQDAjAaMRgwFgYDVQQDDA9NYWxsb3J5
IFJvb3QgQ0EwHhcNMjYwMTAxMDAwMDAwWhcNNDYwMTAxMDAwMDAwWjAaMRgwFgYD
VQQDDA9NYWxsb3J5IFJvb3QgQ0EwWTATBgcqhkjOPQIBBggqhkjOPQMBBwNCAAQu
LNkOPsj3igcuzdQQwS47q3X3JqeISQh1nqYQ4uBSy0MN2ldFmdlMuNnK7YQq9ylN
dq7z9Ym04i5juC6NYGToo2MwYTAPBgNVHRMBAf8EBTADAQH/MB0GA1UdDgQWBBRl
Tt5ZdNFzeBE6yB5z9aYRPtW82zAfBgNVHSMEGDAWgBRlTt5ZdNFzeBE6yB5z9aYR
PtW82zAOBgNVHQ8BAf8EBAMCAQYwCgYIKoZIzj0EAwIDSAAwRQIgYr9AI0xPQxuK
TdBNfx+fScv0SqfHJKQfgfF7LjutsMQCIQCcn/j8cLNewmANV55NfXeBiWwBwxcK
DqYiuap5R6Ku2Q==
-----END CERTIFICATE-----
"; // @note Someone else's self-signed root. Nobody trusts it.
const SHOP: &str = r"-----BEGIN CERTIFICATE-----
MIIBrjCCAVOgAwIBAgIBBTAKBggqhkjOPQQDAjAXMRUwEwYDVQQDDAxiYW5rLmV4
YW1wbGUwHhcNMjYxMjEwMDAwMDAwWhcNMjcwMzEwMDAwMDAwWjAXMRUwEwYDVQQD
DAxzaG9wLmV4YW1wbGUwWTATBgcqhkjOPQIBBggqhkjOPQMBBwNCAATG7FzGKjtr
kMLcjin7++BUibGtLAW462auvGstzSG6EEVi4IzOZJaG6vJI3uvM7C5ZgcgV78oU
7bzm6t0mGRp+o4GPMIGMMAwGA1UdEwEB/wQCMAAwHQYDVR0OBBYEFF+BpQ/KVXdN
boEFBrGP+feHg1pGMB8GA1UdIwQYMBaAFA4MfRW4zzNvXvomfQNxWuckwMPQMA4G
A1UdDwEB/wQEAwIHgDATBgNVHSUEDDAKBggrBgEFBQcDATAXBgNVHREEEDAOggxz
aG9wLmV4YW1wbGUwCgYIKoZIzj0EAwIDSQAwRgIhAP5UgqKXJw7x5FvTmWlEl86q
V1s18EbWIJgYYS6wslcAAiEAgC6YvUOPdSUKiJ/3miCSc0ub4Fljvtc/a4L+MWKC
gdU=
-----END CERTIFICATE-----
"; // @note A certificate for shop.example, signed with the bank's leaf key. The leaf is not a CA, so it must be refused.

fn load(pem: &str) -> X509 {
    X509::from_pem(pem.as_bytes()).unwrap()
}
// @end

// @step verify
// chain[0] is the leaf; the rest are the intermediates the server sent.
fn accepts(chain: &[&X509], host: &str, root: &X509, when: i64) -> bool {
    let mut sent = Stack::new().unwrap();
    for c in &chain[1..] {
        sent.push((*c).clone()).unwrap(); // @note The intermediates the server sent. They are not trusted, only used to build the path.
    }
    let mut builder = X509StoreBuilder::new().unwrap();
    builder.add_cert(root.clone()).unwrap(); // @note The trust store: the only certificates accepted as the end of a path.
    let mut param = X509VerifyParam::new().unwrap();
    param.set_time(when); // @note A fixed time keeps this listing from breaking when the dates pass.
    param.set_host(host).unwrap(); // @note The name the user asked for. OpenSSL checks it against the leaf's names, with the wildcard rules.
    builder.set_param(&param).unwrap();
    let store = builder.build();
    let mut ctx = X509StoreContext::new().unwrap();
    ctx.init(&store, chain[0], &sent, |c| c.verify_cert()).unwrap() // @note Builds the path and runs every check: signatures, dates, CA flags, path length and name.
}
// @end

fn show(label: &str, ok: bool) {
    println!("{:<32}: {}", label, if ok { "accepted" } else { "rejected" });
}

fn main() {
    // @step demo
    let (root, issuing, bank, mallory, shop) = (load(ROOT), load(ISSUING), load(BANK), load(MALLORY), load(SHOP));
    let now = 1797854400; // @note A fixed "today": 2026-12-21 12:00 UTC, as seconds since 1970.
    let late = 1804766400; // @note 2027-03-11 12:00 UTC, one day after the leaf's last valid day.
    let sent = [&bank, &issuing];
    show("bank.example on 2026-12-21", accepts(&sent, "bank.example", &root, now));
    show("wrong name (evil.example)", accepts(&sent, "evil.example", &root, now));
    show("expired (2027-03-11)", accepts(&sent, "bank.example", &root, late));
    show("unknown root (Mallory Root CA)", accepts(&sent, "bank.example", &mallory, now));
    show("leaf used as CA (shop.example)", accepts(&[&shop, &bank, &issuing], "shop.example", &root, now));
    // @end
}
