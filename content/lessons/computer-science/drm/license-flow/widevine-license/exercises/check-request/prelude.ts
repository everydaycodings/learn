// REVOKED lists the device IDs the server refuses.
// facts: chain (the vendor signed the certificate), id (the device ID), signature (the request signature holds), keyKnown (the server has this key ID), nonce.
const REVOKED = ["oldlap01"]
type Facts = { chain: boolean; id: string; signature: boolean; keyKnown: boolean; nonce: string }
