// Hash a file in chunks with OpenSSL, then compare the result safely. Build: gcc -o filehash filehash.c -lcrypto
#include <openssl/crypto.h>
#include <openssl/evp.h>
#include <stdio.h>
#include <string.h>

int main(void) {
    // @step write
    FILE *f = tmpfile(); // @note An anonymous file, a stand-in for one you downloaded.
    fputs("abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq", f); // @note 56 bytes, the NIST two-block example.
    rewind(f);
    // @end

    // @step stream
    EVP_MD_CTX *ctx = EVP_MD_CTX_new(); // @note A hashing object that keeps the running value inside it.
    EVP_DigestInit_ex(ctx, EVP_sha256(), NULL);
    unsigned char buf[4]; // @note Four bytes at a time so the loop shows. Real code reads 64 KiB or more.
    size_t n;
    int chunks = 0;
    while ((n = fread(buf, 1, sizeof buf, f)) > 0) {
        EVP_DigestUpdate(ctx, buf, n); // @note Feed one piece. The file is never held in memory all at once.
        chunks++;
    }
    unsigned char raw[32];
    unsigned int len = 0;
    EVP_DigestFinal_ex(ctx, raw, &len); // @note The final padding is added here, once, and the 32 bytes come out.
    EVP_MD_CTX_free(ctx);
    fclose(f);
    char digest[65];
    for (int i = 0; i < 32; i++) sprintf(digest + 2 * i, "%02x", raw[i]);
    printf("sha256 : %s\n", digest);
    printf("chunks : %d\n", chunks);
    // @end

    // @step compare
    const char *published = "248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1"; // @note What the download page says the hash should be.
    char altered[65];
    strcpy(altered, published);
    altered[0] = '0'; // @note The same text with its first digit changed, as if the file were damaged.
    printf("match   : %s\n", CRYPTO_memcmp(digest, published, 64) == 0 ? "true" : "false"); // @note CRYPTO_memcmp takes the same time wherever the bytes differ. memcmp stops at the first difference.
    printf("altered : %s\n", CRYPTO_memcmp(digest, altered, 64) == 0 ? "true" : "false"); // @note A single changed digit is enough to fail.
    // @end
    return 0;
}
