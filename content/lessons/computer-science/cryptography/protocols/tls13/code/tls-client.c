// A real TLS 1.3 client with certificate checking switched on, talking to a server in the same program, so no network is needed.
// The two sides are joined by a pair of in-memory pipes instead of a socket. The one-day test certificate is made here too.
// Build: gcc tls-client.c -lcrypto -lssl   (OpenSSL 3.0 or newer)
#include <openssl/err.h>
#include <openssl/ssl.h>
#include <openssl/x509v3.h>
#include <stdio.h>
#include <string.h>

// @step certificate
static void make_cert(EVP_PKEY **key, X509 **cert) {
    *key = EVP_EC_gen("P-256");
    X509 *x = X509_new();
    X509_set_version(x, 2);
    ASN1_INTEGER_set(X509_get_serialNumber(x), 1);
    X509_gmtime_adj(X509_getm_notBefore(x), -300);
    X509_gmtime_adj(X509_getm_notAfter(x), 24 * 3600);
    X509_set_pubkey(x, *key);
    X509_NAME *name = X509_get_subject_name(x);
    X509_NAME_add_entry_by_txt(name, "CN", MBSTRING_ASC, (const unsigned char *)"localhost", -1, -1, 0);
    X509_set_issuer_name(x, name); // @note The issuer is the subject: the certificate vouches for itself. Only a client told to trust this exact certificate will accept it.
    X509V3_CTX ctx;
    X509V3_set_ctx_nodb(&ctx);
    X509V3_set_ctx(&ctx, x, x, NULL, NULL, 0);
    X509_EXTENSION *san = X509V3_EXT_conf_nid(NULL, &ctx, NID_subject_alt_name, "DNS:localhost"); // @note The one name this certificate is good for. Clients match the name they wanted against this list.
    X509_add_ext(x, san, -1);
    X509_EXTENSION_free(san);
    X509_sign(x, *key, EVP_sha256());
    *cert = x;
}
// @end

// @step server
static SSL_CTX *server_context(EVP_PKEY *key, X509 *cert) {
    SSL_CTX *ctx = SSL_CTX_new(TLS_server_method());
    SSL_CTX_set_min_proto_version(ctx, TLS1_3_VERSION); // @note The server only speaks TLS 1.3.
    SSL_CTX_use_certificate(ctx, cert);
    SSL_CTX_use_PrivateKey(ctx, key);
    return ctx;
}
// @end

// @step client
// Runs one connection. `trusted` is the certificate to trust, or NULL for none. Returns 1 when the handshake and the exchange worked.
static int connect_to(const char *server_name, X509 *trusted, SSL_CTX *server_ctx, char *version, char *reply) {
    SSL_CTX *cctx = SSL_CTX_new(TLS_client_method());
    SSL_CTX_set_min_proto_version(cctx, TLS1_3_VERSION);
    SSL_CTX_set_verify(cctx, SSL_VERIFY_PEER, NULL); // @note Refuse the connection if the certificate does not check. This is the switch that must stay on.
    if (trusted) X509_STORE_add_cert(SSL_CTX_get_cert_store(cctx), trusted); // @note The certificate this client trusts. Without it the store is empty and every certificate is unknown.
    SSL *c = SSL_new(cctx), *s = SSL_new(server_ctx);
    SSL_set1_host(c, server_name); // @note The name the user asked for. OpenSSL checks it against the certificate during the handshake.
    BIO *cb, *sb;
    BIO_new_bio_pair(&cb, 0, &sb, 0);
    SSL_set_bio(c, cb, cb);
    SSL_set_bio(s, sb, sb);
    SSL_set_connect_state(c);
    SSL_set_accept_state(s);
    int done = 0, ok = 0;
    for (int i = 0; i < 20 && !done; i++) { // pass the bytes back and forth until both sides finish or one gives up
        int rc = SSL_do_handshake(c), rs = SSL_do_handshake(s);
        int ec = rc == 1 ? 0 : SSL_get_error(c, rc);
        if (ec != 0 && ec != SSL_ERROR_WANT_READ && ec != SSL_ERROR_WANT_WRITE) done = 1; // @note A certificate problem ends here: the client stops with an SSL error.
        if (rc == 1 && rs == 1) { done = 1; ok = 1; }
    }
    if (ok) {
        char buf[100];
        SSL_write(c, "hello from the client", 21);
        int n = SSL_read(s, buf, sizeof buf);
        char out[120];
        int m = snprintf(out, sizeof out, "echo %.*s", n, buf);
        SSL_write(s, out, m);
        n = SSL_read(c, reply, 100);
        reply[n] = 0;
        snprintf(version, 16, "%s", SSL_get_version(c));
    }
    SSL_free(c); SSL_free(s); SSL_CTX_free(cctx);
    ERR_clear_error();
    return ok;
}
// @end

int main(void) {
    EVP_PKEY *key;
    X509 *cert;
    make_cert(&key, &cert);
    SSL_CTX *server_ctx = server_context(key, cert);
    char version[16] = "", reply[101] = "";
    connect_to("localhost", cert, server_ctx, version, reply);
    printf("version: %s\n", strcmp(version, "TLSv1.3") == 0 ? "TLS 1.3" : version);
    printf("reply: %s\n", reply);
    // @step refusals
    printf("wrong name: %s\n", connect_to("wrong.example", cert, server_ctx, version, reply) ? "accepted" : "rejected"); // @note Same certificate, same key, but the name asked for is not in it.
    printf("unknown issuer: %s\n", connect_to("localhost", NULL, server_ctx, version, reply) ? "accepted" : "rejected"); // @note Nothing says to trust this certificate, so a self-made one is refused.
    // @end
    SSL_CTX_free(server_ctx); X509_free(cert); EVP_PKEY_free(key);
    return 0;
}
