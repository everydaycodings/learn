// Written from buildData() in lib/licfetch.ts; lib/__checks__/licfetch.check.ts compares the two.
export const data = {
 "request": "7c745cac571cf7d74128e25c83c9a84e654e2c87d7820cbeb1b5b550f4316654616c6963652d3031913261f47f4c240d1190aaca915550f99f593fff68e0d3ca924aadb091dddd1bd505761f668f76f21a52fb7eff1ff0aca2555e1b236e584b7178d4df54d5bf33bb266290184cba185c485ef072f16c976eb00d73db728db133cfe4a3e5746f076d95c3366e5bdd492f8d237da7527d474eafc679ba2bdd183972e8ea4c15350ab993584579e29c54ad5b401b9c9d76a1fe8f23aa6dacd39e549a610c53a125386a33babf67aa18ab32a416cf759b3f044ad6623264d819cb2385a7518b704e0b",
 "response": "654e2c87d7820cbeb1b5b550f43166546f38ee4a35923e88b39e170cc44303a620169ce9aa0ec890d17287827bf48f15d6f730dcbc1a3881e94a7a09109ecf16aec32747a4ec0e3eaf0ae64ea75e5fe962f3e4ea8cf58133fa95e185212fe5680511a506d1cde1daf231a674335c3ecfb3cbbf2ce29675bd0d16b344d696b969799dcbe186a870c70c678e5e87446484253837180692ffe89df1bf5ebaf685d205636c0f",
 "cert": "616c6963652d3031913261f47f4c240d1190aaca915550f99f593fff68e0d3ca924aadb091dddd1bd505761f668f76f21a52fb7eff1ff0aca2555e1b236e584b7178d4df54d5bf33bb266290184cba185c485ef072f16c976eb00d73db728db133cfe4a3e5746f076d95c3366e5bdd492f8d237da7527d474eafc679ba2bdd183972e8ea4c15350a",
 "vendorKey": "538ff939fe445789709c0e50262db47641312c785ad7fca28585e16b3322b9f5",
 "serverKey": "594df9d4d6a901268a2c5df67f185e844f7254fadcfca87f31308c4f0a0ffb02",
 "nonce": "654e2c87d7820cbeb1b5b550f4316654",
 "deviceId": "alice-01",
 "signKey": "913261f47f4c240d1190aaca915550f99f593fff68e0d3ca924aadb091dddd1b",
 "encKey": "d505761f668f76f21a52fb7eff1ff0aca2555e1b236e584b7178d4df54d5bf33",
 "eph": "6f38ee4a35923e88b39e170cc44303a620169ce9aa0ec890d17287827bf48f15",
 "filmCt": "3e34c4e56af5f85c71c5875fcbf2e7239a4edb",
 "matrix": {
  "no-token": {
   "none": "refused|proxy|not signed in",
   "token": "plays||Lighthouse, frame 1",
   "chain": "refused|proxy|not signed in",
   "revoked": "refused|proxy|not signed in",
   "request-sig": "refused|proxy|not signed in",
   "nonce-fresh": "refused|proxy|not signed in",
   "response-nonce": "refused|proxy|not signed in",
   "response-sig": "refused|proxy|not signed in"
  },
  "replay": {
   "none": "refused|server|nonce already used",
   "token": "refused|server|nonce already used",
   "chain": "refused|server|nonce already used",
   "revoked": "refused|server|nonce already used",
   "request-sig": "refused|server|nonce already used",
   "nonce-fresh": "refused|cdm|response is for a different request",
   "response-nonce": "refused|server|nonce already used",
   "response-sig": "refused|server|nonce already used"
  },
  "rogue": {
   "none": "refused|server|certificate not signed by the vendor",
   "token": "refused|server|certificate not signed by the vendor",
   "chain": "plays||Lighthouse, frame 1",
   "revoked": "refused|server|certificate not signed by the vendor",
   "request-sig": "refused|server|certificate not signed by the vendor",
   "nonce-fresh": "refused|server|certificate not signed by the vendor",
   "response-nonce": "refused|server|certificate not signed by the vendor",
   "response-sig": "refused|server|certificate not signed by the vendor"
  },
  "other-sig": {
   "none": "refused|server|bad request signature",
   "token": "refused|server|bad request signature",
   "chain": "refused|server|bad request signature",
   "revoked": "refused|server|bad request signature",
   "request-sig": "refused|cdm|license cannot be opened",
   "nonce-fresh": "refused|server|bad request signature",
   "response-nonce": "refused|server|bad request signature",
   "response-sig": "refused|server|bad request signature"
  },
  "revoked": {
   "none": "refused|server|device revoked",
   "token": "refused|server|device revoked",
   "chain": "refused|server|device revoked",
   "revoked": "plays||Lighthouse, frame 1",
   "request-sig": "refused|server|device revoked",
   "nonce-fresh": "refused|server|device revoked",
   "response-nonce": "refused|server|device revoked",
   "response-sig": "refused|server|device revoked"
  },
  "edit-response": {
   "none": "refused|cdm|bad server signature",
   "token": "refused|cdm|bad server signature",
   "chain": "refused|cdm|bad server signature",
   "revoked": "refused|cdm|bad server signature",
   "request-sig": "refused|cdm|bad server signature",
   "nonce-fresh": "refused|cdm|bad server signature",
   "response-nonce": "refused|cdm|bad server signature",
   "response-sig": "refused|cdm|license cannot be opened"
  },
  "old-response": {
   "none": "refused|cdm|response is for a different request",
   "token": "refused|cdm|response is for a different request",
   "chain": "refused|cdm|response is for a different request",
   "revoked": "refused|cdm|response is for a different request",
   "request-sig": "refused|cdm|response is for a different request",
   "nonce-fresh": "refused|cdm|response is for a different request",
   "response-nonce": "plays||Lighthouse, frame 1",
   "response-sig": "refused|cdm|response is for a different request"
  },
  "other-device": {
   "none": "refused|cdm|response is for a different request",
   "token": "refused|cdm|response is for a different request",
   "chain": "refused|cdm|response is for a different request",
   "revoked": "refused|cdm|response is for a different request",
   "request-sig": "refused|cdm|response is for a different request",
   "nonce-fresh": "refused|cdm|response is for a different request",
   "response-nonce": "refused|cdm|license cannot be opened",
   "response-sig": "refused|cdm|response is for a different request"
  }
 },
 "layout": {
  "cert": [
   [
    "device ID",
    8
   ],
   [
    "signing key",
    32
   ],
   [
    "encryption key",
    32
   ],
   [
    "vendor signature",
    64
   ]
  ],
  "request": [
   [
    "key ID",
    16
   ],
   [
    "nonce",
    16
   ],
   [
    "certificate",
    136
   ],
   [
    "device signature",
    64
   ]
  ],
  "response": [
   [
    "nonce",
    16
   ],
   [
    "ephemeral key",
    32
   ],
   [
    "sealed license",
    52
   ],
   [
    "server signature",
    64
   ]
  ]
 },
 "scenarios": [
  {
   "id": "no-token",
   "label": "A stranger with no account",
   "what": "Someone who is not signed in sends a perfectly good request from a perfectly good device."
  },
  {
   "id": "replay",
   "label": "A recorded request, sent again",
   "what": "A listener on the network copies Alice's request and sends the same bytes again from Bob's TV."
  },
  {
   "id": "rogue",
   "label": "A device with a certificate from another vendor",
   "what": "A home-made player has its own certificate, signed by a different authority, and asks honestly."
  },
  {
   "id": "other-sig",
   "label": "Alice's certificate, Bob's signature",
   "what": "Bob's TV puts Alice's certificate in its request but signs with its own key."
  },
  {
   "id": "revoked",
   "label": "A device on the revocation list",
   "what": "Alice's old laptop, listed as broken, sends a valid request."
  },
  {
   "id": "edit-response",
   "label": "A response changed on the way back",
   "what": "Someone on the network flips one byte of the sealed license in Alice's response."
  },
  {
   "id": "old-response",
   "label": "An old response played again",
   "what": "Alice asks for a license twice. The first response is swapped in for the second."
  },
  {
   "id": "other-device",
   "label": "Alice's response on Bob's TV",
   "what": "A copy of the response made for Alice's phone is handed to Bob's TV."
  }
 ],
 "checks": [
  {
   "id": "token",
   "where": "proxy",
   "label": "the backend checks the viewer is signed in"
  },
  {
   "id": "chain",
   "where": "server",
   "label": "the server checks the certificate chains to the vendor"
  },
  {
   "id": "revoked",
   "where": "server",
   "label": "the server checks the revocation list"
  },
  {
   "id": "request-sig",
   "where": "server",
   "label": "the server checks the device signature on the request"
  },
  {
   "id": "nonce-fresh",
   "where": "server",
   "label": "the server refuses a nonce it has seen"
  },
  {
   "id": "response-nonce",
   "where": "CDM",
   "label": "the CDM checks the response answers its own request"
  },
  {
   "id": "response-sig",
   "where": "CDM",
   "label": "the CDM checks the server signature"
  }
 ],
 "lastDay": 7,
 "keyId": "7c745cac571cf7d74128e25c83c9a84e",
 "contentKey": "8a2f2a112c8b2bb32350df1dc6e93ae1",
 "film": "Lighthouse, frame 1",
 "iv": "f0e1d2c3b4a59687"
}
