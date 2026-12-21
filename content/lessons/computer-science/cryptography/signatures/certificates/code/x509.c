// Real X.509 verification with OpenSSL 3.   Build: gcc x509.c -lcrypto
#include <openssl/pem.h>
#include <openssl/x509.h>
#include <openssl/x509_vfy.h>
#include <openssl/x509v3.h>
#include <stdio.h>
#include <time.h>

// @step certs
// Five test certificates, made once with ECDSA P-256 and pasted in. Nothing here is secret: certificates are public.
static const char ROOT[] =  // @note A self-signed root, valid 2026 to 2046. Verifiers hold it in a trust store.
    "-----BEGIN CERTIFICATE-----\n"
    "MIIBhjCCASygAwIBAgIBATAKBggqhkjOPQQDAjAaMRgwFgYDVQQDDA9FeGFtcGxl\n"
    "IFJvb3QgQ0EwHhcNMjYwMTAxMDAwMDAwWhcNNDYwMTAxMDAwMDAwWjAaMRgwFgYD\n"
    "VQQDDA9FeGFtcGxlIFJvb3QgQ0EwWTATBgcqhkjOPQIBBggqhkjOPQMBBwNCAAQj\n"
    "AK3GYG+bb8SKgkWsUwj8Nf94C3Lahn1bkoLsRpYS3sBcwBRmHkW70eR9RVRyU3Db\n"
    "Bpx6vSzpO7EGymPAw7Ruo2MwYTAPBgNVHRMBAf8EBTADAQH/MB0GA1UdDgQWBBR2\n"
    "jXbgs32c454vRYijOV9mYlQ4kTAfBgNVHSMEGDAWgBR2jXbgs32c454vRYijOV9m\n"
    "YlQ4kTAOBgNVHQ8BAf8EBAMCAQYwCgYIKoZIzj0EAwIDSAAwRQIgJqARPCRag1Yu\n"
    "Tqykx9SuA6bGKRvfugnFuKr7HywvzpoCIQDKyIyiUZr+t2nKLMVAO4WfBXoeVrX/\n"
    "4vj/998aIVQzQg==\n"
    "-----END CERTIFICATE-----\n";
static const char ISSUING[] =  // @note The intermediate: CA:TRUE, path length 0, signed by the root.
    "-----BEGIN CERTIFICATE-----\n"
    "MIIBjDCCATKgAwIBAgIBAjAKBggqhkjOPQQDAjAaMRgwFgYDVQQDDA9FeGFtcGxl\n"
    "IFJvb3QgQ0EwHhcNMjYwMTAxMDAwMDAwWhcNMzYwMTAxMDAwMDAwWjAdMRswGQYD\n"
    "VQQDDBJFeGFtcGxlIElzc3VpbmcgQ0EwWTATBgcqhkjOPQIBBggqhkjOPQMBBwNC\n"
    "AARxo6ptuKpJw/ENUpX4kP//uaAysYh1kVefdw5DP94LYt16865i78UFJoKchPyx\n"
    "ju4ARMnlIKYdmh8z4FZZJtt0o2YwZDASBgNVHRMBAf8ECDAGAQH/AgEAMB0GA1Ud\n"
    "DgQWBBQu4sjpwj0uNqTMD5moNd5v4m+mrDAfBgNVHSMEGDAWgBR2jXbgs32c454v\n"
    "RYijOV9mYlQ4kTAOBgNVHQ8BAf8EBAMCAQYwCgYIKoZIzj0EAwIDSAAwRQIhAP0A\n"
    "YHifHmcRbsYjOQLNnYIgvJKyqg2VzabQUI+5Rd+IAiAe8JF/g9k4MVGqhbbj3Z6I\n"
    "wvpOYOGSpcbsSaxhMz1Otw==\n"
    "-----END CERTIFICATE-----\n";
static const char BANK[] =  // @note The leaf for bank.example and www.bank.example. CA:FALSE, valid 90 days from 2026-12-10.
    "-----BEGIN CERTIFICATE-----\n"
    "MIIBxDCCAWugAwIBAgIBAzAKBggqhkjOPQQDAjAdMRswGQYDVQQDDBJFeGFtcGxl\n"
    "IElzc3VpbmcgQ0EwHhcNMjYxMjEwMDAwMDAwWhcNMjcwMzEwMDAwMDAwWjAXMRUw\n"
    "EwYDVQQDDAxiYW5rLmV4YW1wbGUwWTATBgcqhkjOPQIBBggqhkjOPQMBBwNCAASV\n"
    "3yeL4wGXm2VyzLy8k29uw+IJLDd1tB45FejbkG8bAi1G/qeDhZ8mCRPkjYBG+9jz\n"
    "bMqWdGfVEivBc1Sz6u1fo4GhMIGeMAwGA1UdEwEB/wQCMAAwHQYDVR0OBBYEFA4M\n"
    "fRW4zzNvXvomfQNxWuckwMPQMB8GA1UdIwQYMBaAFC7iyOnCPS42pMwPmag13m/i\n"
    "b6asMA4GA1UdDwEB/wQEAwIHgDATBgNVHSUEDDAKBggrBgEFBQcDATApBgNVHREE\n"
    "IjAgggxiYW5rLmV4YW1wbGWCEHd3dy5iYW5rLmV4YW1wbGUwCgYIKoZIzj0EAwID\n"
    "RwAwRAIgOODSZGwauNk/S4WT/d3fiTxv8xCz3l4QrOMZnpiVs0oCIDYsrzK9atKG\n"
    "28nqrXyksUgsiUPhwDcYHJE7TKWnLNkE\n"
    "-----END CERTIFICATE-----\n";
static const char MALLORY[] =  // @note Someone else's self-signed root. Nobody trusts it.
    "-----BEGIN CERTIFICATE-----\n"
    "MIIBhjCCASygAwIBAgIBBDAKBggqhkjOPQQDAjAaMRgwFgYDVQQDDA9NYWxsb3J5\n"
    "IFJvb3QgQ0EwHhcNMjYwMTAxMDAwMDAwWhcNNDYwMTAxMDAwMDAwWjAaMRgwFgYD\n"
    "VQQDDA9NYWxsb3J5IFJvb3QgQ0EwWTATBgcqhkjOPQIBBggqhkjOPQMBBwNCAAQu\n"
    "LNkOPsj3igcuzdQQwS47q3X3JqeISQh1nqYQ4uBSy0MN2ldFmdlMuNnK7YQq9ylN\n"
    "dq7z9Ym04i5juC6NYGToo2MwYTAPBgNVHRMBAf8EBTADAQH/MB0GA1UdDgQWBBRl\n"
    "Tt5ZdNFzeBE6yB5z9aYRPtW82zAfBgNVHSMEGDAWgBRlTt5ZdNFzeBE6yB5z9aYR\n"
    "PtW82zAOBgNVHQ8BAf8EBAMCAQYwCgYIKoZIzj0EAwIDSAAwRQIgYr9AI0xPQxuK\n"
    "TdBNfx+fScv0SqfHJKQfgfF7LjutsMQCIQCcn/j8cLNewmANV55NfXeBiWwBwxcK\n"
    "DqYiuap5R6Ku2Q==\n"
    "-----END CERTIFICATE-----\n";
static const char SHOP[] =  // @note A certificate for shop.example, signed with the bank's leaf key. The leaf is not a CA, so it must be refused.
    "-----BEGIN CERTIFICATE-----\n"
    "MIIBrjCCAVOgAwIBAgIBBTAKBggqhkjOPQQDAjAXMRUwEwYDVQQDDAxiYW5rLmV4\n"
    "YW1wbGUwHhcNMjYxMjEwMDAwMDAwWhcNMjcwMzEwMDAwMDAwWjAXMRUwEwYDVQQD\n"
    "DAxzaG9wLmV4YW1wbGUwWTATBgcqhkjOPQIBBggqhkjOPQMBBwNCAATG7FzGKjtr\n"
    "kMLcjin7++BUibGtLAW462auvGstzSG6EEVi4IzOZJaG6vJI3uvM7C5ZgcgV78oU\n"
    "7bzm6t0mGRp+o4GPMIGMMAwGA1UdEwEB/wQCMAAwHQYDVR0OBBYEFF+BpQ/KVXdN\n"
    "boEFBrGP+feHg1pGMB8GA1UdIwQYMBaAFA4MfRW4zzNvXvomfQNxWuckwMPQMA4G\n"
    "A1UdDwEB/wQEAwIHgDATBgNVHSUEDDAKBggrBgEFBQcDATAXBgNVHREEEDAOggxz\n"
    "aG9wLmV4YW1wbGUwCgYIKoZIzj0EAwIDSQAwRgIhAP5UgqKXJw7x5FvTmWlEl86q\n"
    "V1s18EbWIJgYYS6wslcAAiEAgC6YvUOPdSUKiJ/3miCSc0ub4Fljvtc/a4L+MWKC\n"
    "gdU=\n"
    "-----END CERTIFICATE-----\n";

static X509 *load(const char *pem) {
  BIO *bio = BIO_new_mem_buf(pem, -1);
  X509 *cert = PEM_read_bio_X509(bio, NULL, NULL, NULL);
  BIO_free(bio);
  return cert;
}
// @end

// @step verify
// chain[0] is the leaf; the rest are the intermediates the server sent. Returns 1 when OpenSSL accepts the path.
static int accepts(X509 **chain, int n, const char *host, X509 *root, time_t when) {
  STACK_OF(X509) *sent = sk_X509_new_null();
  for (int i = 1; i < n; i++) sk_X509_push(sent, chain[i]);  // @note The intermediates the server sent. They are not trusted, only used to build the path.
  X509_STORE *store = X509_STORE_new();
  X509_STORE_add_cert(store, root);  // @note The trust store: the only certificates accepted as the end of a path.
  X509_STORE_CTX *ctx = X509_STORE_CTX_new();
  X509_STORE_CTX_init(ctx, store, chain[0], sent);
  X509_STORE_CTX_set_purpose(ctx, X509_PURPOSE_SSL_SERVER);  // @note The purpose: every certificate on the path must allow server authentication.
  X509_VERIFY_PARAM *param = X509_STORE_CTX_get0_param(ctx);
  X509_VERIFY_PARAM_set_time(param, when);  // @note A fixed time keeps this listing from breaking when the dates pass.
  X509_VERIFY_PARAM_set1_host(param, host, 0);  // @note The name the user asked for. OpenSSL checks it against the leaf's names, with the wildcard rules.
  int ok = X509_verify_cert(ctx);  // @note Builds the path and runs every check: signatures, dates, CA flags, path length, purpose and name.
  X509_STORE_CTX_free(ctx);
  X509_STORE_free(store);
  sk_X509_free(sent);
  return ok == 1;
}
// @end

static void show(const char *label, int ok) { printf("%-32s: %s\n", label, ok ? "accepted" : "rejected"); }

int main(void) {
  // @step demo
  X509 *root = load(ROOT), *issuing = load(ISSUING), *bank = load(BANK), *mallory = load(MALLORY), *shop = load(SHOP);
  time_t now = 1797854400;   // @note A fixed "today": 2026-12-21 12:00 UTC.
  time_t late = 1804766400;  // @note 2027-03-11 12:00 UTC, one day after the leaf's last valid day.
  X509 *sent[] = {bank, issuing};
  X509 *forged[] = {shop, bank, issuing};
  show("bank.example on 2026-12-21", accepts(sent, 2, "bank.example", root, now));
  show("wrong name (evil.example)", accepts(sent, 2, "evil.example", root, now));
  show("expired (2027-03-11)", accepts(sent, 2, "bank.example", root, late));
  show("unknown root (Mallory Root CA)", accepts(sent, 2, "bank.example", mallory, now));
  show("leaf used as CA (shop.example)", accepts(forged, 3, "shop.example", root, now));
  // @end
  return 0;
}
