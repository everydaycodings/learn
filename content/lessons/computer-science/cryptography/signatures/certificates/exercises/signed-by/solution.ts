// Was `cert` issued by `issuer`? Given: tbs(cert) is the certificate's text, and verifySignature(key, text, R, s) checks a signature.
// A certificate has subject, issuer, key, R and s (the signature is the pair R and s).
function signedBy(cert: Cert, issuer: Cert): boolean {
  return cert.issuer === issuer.subject && verifySignature(issuer.key, tbs(cert), cert.R, cert.s)
}
