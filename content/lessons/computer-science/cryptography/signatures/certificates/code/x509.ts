// Verifying X.509 in Node 24. Node has no API that builds and validates a whole path at a time we choose, so this listing does it by hand
// with X509Certificate. Run with: node x509.ts
import { X509Certificate } from "node:crypto"

// @step certs
// Five test certificates, made once with ECDSA P-256 and pasted in. Nothing here is secret: certificates are public.
const ROOT = `-----BEGIN CERTIFICATE-----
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
` // @note A self-signed root, valid 2026 to 2046. Verifiers hold it in a trust store.
const ISSUING = `-----BEGIN CERTIFICATE-----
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
` // @note The intermediate: CA:TRUE, path length 0, signed by the root.
const BANK = `-----BEGIN CERTIFICATE-----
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
` // @note The leaf for bank.example and www.bank.example. CA:FALSE, valid 90 days from 2026-12-10.
const MALLORY = `-----BEGIN CERTIFICATE-----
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
` // @note Someone else's self-signed root. Nobody trusts it.
const SHOP = `-----BEGIN CERTIFICATE-----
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
` // @note A certificate for shop.example, signed with the bank's leaf key. The leaf is not a CA, so it must be refused.
const [root, issuing, bank, mallory, shop] = [ROOT, ISSUING, BANK, MALLORY, SHOP].map((p) => new X509Certificate(p))
// @end

// @step verify
const SERVER_AUTH = "1.3.6.1.5.5.7.3.1" // @note The object identifier for "may authenticate a TLS server".

function accepts(chain: X509Certificate[], host: string, roots: X509Certificate[], when: Date): boolean {
  const anchor = roots.find((r) => chain[chain.length - 1].checkIssued(r)) // @note Find the trusted root by the last issuer's name and key id.
  if (!anchor) return false // @note Unknown root.
  const path = [...chain, anchor]
  if (!path[0].checkHost(host)) return false // @note The name check, with wildcard rules, against the subject alternative names.
  if (!path[0].keyUsage?.includes(SERVER_AUTH)) return false // @note Node lists the extended key usage here. A leaf must allow server authentication.
  for (let i = 0; i < path.length; i++) {
    const c = path[i]
    if (when < new Date(c.validFrom) || when > new Date(c.validTo)) return false // @note The dates, for every certificate on the path.
    const up = path[i + 1]
    if (!up) break
    if (!c.checkIssued(up) || !c.verify(up.publicKey)) return false // @note The issuer names match, and the signature checks under the issuer's key.
    if (!up.ca) return false // @note The CA flag. Without this line a leaf can issue certificates.
  }
  // Not done here: the path-length limit and the key-usage bits of CA certificates. Node does not expose them, so a complete verifier needs OpenSSL, as in the C listing.
  return true
}
// @end

// @step demo
const now = new Date("2026-12-21T12:00:00Z") // @note A fixed "today", in UTC.
const late = new Date("2027-03-11T12:00:00Z") // @note One day after the leaf's last valid day.
const sent = [bank, issuing]
const cases: [string, boolean][] = [
  ["bank.example on 2026-12-21", accepts(sent, "bank.example", [root], now)],
  ["wrong name (evil.example)", accepts(sent, "evil.example", [root], now)],
  ["expired (2027-03-11)", accepts(sent, "bank.example", [root], late)],
  ["unknown root (Mallory Root CA)", accepts(sent, "bank.example", [mallory], now)],
  ["leaf used as CA (shop.example)", accepts([shop, bank, issuing], "shop.example", [root], now)],
]
for (const [label, ok] of cases) console.log(`${label.padEnd(32)}: ${ok ? "accepted" : "rejected"}`)
// @end
