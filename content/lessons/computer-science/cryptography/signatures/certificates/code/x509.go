// Real X.509 verification with Go's crypto/x509. Run with: go run x509.go
package main

import (
	"crypto/x509"
	"encoding/pem"
	"fmt"
	"time"
)

// @step certs
// Five test certificates, made once with ECDSA P-256 and pasted in. Nothing here is secret: certificates are public.
const rootPEM = `-----BEGIN CERTIFICATE-----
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
const issuingPEM = `-----BEGIN CERTIFICATE-----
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
const bankPEM = `-----BEGIN CERTIFICATE-----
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
const malloryPEM = `-----BEGIN CERTIFICATE-----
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
const shopPEM = `-----BEGIN CERTIFICATE-----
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

func load(p string) *x509.Certificate {
	block, _ := pem.Decode([]byte(p))
	cert, err := x509.ParseCertificate(block.Bytes)
	if err != nil {
		panic(err)
	}
	return cert
}

// @end

// @step verify
func accepts(chain []*x509.Certificate, host string, roots []*x509.Certificate, when time.Time) bool {
	trust, sent := x509.NewCertPool(), x509.NewCertPool()
	for _, r := range roots {
		trust.AddCert(r) // @note The trust store: the only certificates accepted as the end of a path.
	}
	for _, c := range chain[1:] {
		sent.AddCert(c) // @note The intermediates the server sent. They are not trusted, only used to build the path.
	}
	_, err := chain[0].Verify(x509.VerifyOptions{
		Roots:         trust,
		Intermediates: sent,
		DNSName:       host,                                           // @note The name the user asked for. Verify checks it against the leaf's names.
		CurrentTime:   when,                                           // @note A fixed time keeps this listing from breaking when the dates pass.
		KeyUsages:     []x509.ExtKeyUsage{x509.ExtKeyUsageServerAuth}, // @note The purpose: every certificate on the path must allow server authentication.
	})
	return err == nil
}

// @end

func verdict(ok bool) string {
	if ok {
		return "accepted"
	}
	return "rejected"
}

func main() {
	// @step demo
	root, issuing, bank, mallory, shop := load(rootPEM), load(issuingPEM), load(bankPEM), load(malloryPEM), load(shopPEM)
	now := time.Date(2026, 12, 21, 12, 0, 0, 0, time.UTC) // @note A fixed "today", in UTC.
	late := time.Date(2027, 3, 11, 12, 0, 0, 0, time.UTC) // @note One day after the leaf's last valid day.
	sent := []*x509.Certificate{bank, issuing}
	rows := []struct {
		label string
		ok    bool
	}{
		{"bank.example on 2026-12-21", accepts(sent, "bank.example", []*x509.Certificate{root}, now)},
		{"wrong name (evil.example)", accepts(sent, "evil.example", []*x509.Certificate{root}, now)},
		{"expired (2027-03-11)", accepts(sent, "bank.example", []*x509.Certificate{root}, late)},
		{"unknown root (Mallory Root CA)", accepts(sent, "bank.example", []*x509.Certificate{mallory}, now)},
		{"leaf used as CA (shop.example)", accepts([]*x509.Certificate{shop, bank, issuing}, "shop.example", []*x509.Certificate{root}, now)},
	}
	for _, r := range rows {
		fmt.Printf("%-32s: %s\n", r.label, verdict(r.ok))
	}
	// @end
}
