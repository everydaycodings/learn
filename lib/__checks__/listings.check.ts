// Compiles and runs every lesson listing in every language, checks its output, and records the result.
// Run: node lib/__checks__/listings.check.ts [set…]   (all sets, or only the named ones; writes <set>.verified.json next to each set)
// A tool that is not installed is skipped locally (the old flag is kept); with CI=true it is a failure.
import { execFile, execFileSync } from "node:child_process"
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { promisify } from "node:util"
import { DEMO, cbc, ctr, ecb, toHex } from "../modes.ts"

const run = promisify(execFile)
const CI = process.env.CI === "true"
const LESSONS = "content/lessons/computer-science/cryptography"

const text = Array.from(Buffer.from(DEMO.text))
const modesOut = [`ecb ${toHex(ecb(text, DEMO.key))}`, `cbc ${toHex(cbc(text, DEMO.key, DEMO.iv))}`, `ctr ${toHex(ctr(text, DEMO.key, DEMO.nonce))}`]

// dir, set, strings the output must contain
type ListingSet = { dir: string; set: string; expect: string[] }
const ALL_SETS: ListingSet[] = [
  { dir: "foundations/encode-hash-encrypt", set: "base64", expect: ["Hi Bob -> SGkgQm9i\nHi B -> SGkgQg==\nHi -> SGk=\nrfc 4648 section 10 : ok\ndecode SGkgQm9i : Hi Bob\nrefused SGk : yes\nrefused SG!g : yes\nrefused SGk=SGk= : yes\nrefused Zh== : yes"] },
  { dir: "foundations/encode-hash-encrypt", set: "three", expect: ["message    : Hi Bob\nencoded    : SGkgQm9i\ndecoded    : Hi Bob (no key needed)\nhashed     : 18bdc796d44d1dbcc0c5b28022c0f8660b2a7c312ce612025468826c5e5a630e\nhash again : same\nencrypted  : 000000000000000000000001f2bc8f21a28b9a721ab49404db629756bfc46ea4f7b6\nright key  : Hi Bob\nwrong key  : rejected\ntwo real seals differ : yes"] },
  { dir: "message-auth/authenticated-encryption", set: "etm", expect: ["header     : v1|row=17\nnonce      : 202122232425262728292a2b\nciphertext : 69204df5ffaed2b58cd4d982c4dc063e\ntag        : 6286a771ac3329f85125fc16de6b06acf927e651692e0042b5b4b871504a2077\nopened     : PAY 100 TO ALICE\nedited ciphertext : rejected\nedited header     : rejected"] },
  { dir: "attacks/padding-oracle", set: "oracle-fix", expect: ["ciphertext : 6c2a7f25719a4dc5a66ef65ab0a2c487\ntag        : abd3c8aee954cb4ba3b26bc0be463b4032062d5e945069e03dccda91b6424156\nopened     : PAY 100 TO BOB\nbit flipped in the ciphertext : invalid message\nbit flipped in the iv         : invalid message\ntag cut short                 : invalid message\nempty input                   : invalid message\nnot whole blocks              : invalid message\nzero blocks, valid tag        : invalid message\nbad padding, valid tag        : invalid message"] },
  { dir: "message-auth/authenticated-encryption", set: "envelope", expect: ["blob length       : 46\nopened            : PAY 100 TO ALICE\nedited ciphertext : rejected\nmoved to row=42   : rejected\nversion set to 2  : rejected\nkey id set to 8   : rejected\nreplayed          : accepted\ntwo seals equal   : false"] },
  { dir: "symmetric/aes-rounds", set: "aes", expect: ["69c4e0d86a7b0430d8cdb78070b4c55a"] },
  { dir: "symmetric/aes-rounds", set: "gcm", expect: ["decrypted: transfer $100 to alice", "tampered : authentication failed"] },
  { dir: "symmetric/block-modes", set: "modes", expect: modesOut },
  { dir: "hashing/sha256-steps", set: "sha256", expect: ["abc : ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad", "448 : 248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1"] },
  { dir: "public-key/elliptic-curves", set: "ecc", expect: ["2G = (6, 3)", "13G = (16, 4)", "19G = infinity", "Alice 5G = (9, 16)", "Bob 3G = (10, 6)", "shared = (3, 16)", "same   = True"] },
  { dir: "public-key/elliptic-curves", set: "ecdh", expect: ["alice secret  : d6840f6b42f6edafd13116e0e12565202fef8e9ece7dce03812464d04b9442de", "bob secret    : d6840f6b42f6edafd13116e0e12565202fef8e9ece7dce03812464d04b9442de", "match         : True", "off-curve     : rejected"] },
  { dir: "hashing/sha256-steps", set: "filehash", expect: ["sha256 : 248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1", "chunks : 14", "match   : true", "altered : false"] },
  { dir: "public-key/rsa-by-hand", set: "rsa", expect: ["n=55 phi=40 e=3 d=27\ncipher: 17 15 23 23 20\nplain: HELLO"] },
  { dir: "public-key/rsa-by-hand", set: "oaep", expect: ["ciphertext bytes: 384\ndecrypted: attack at dawn\nsame ciphertext twice: False\ntampered: rejected"] },
  { dir: "public-key/hybrid-encryption", set: "hybrid", expect: ["enc=8 alice=2 bob=2\nkey a80b0b39d5d540ea4889967e1606d1f2\nchunk 1 c2975b5b2bd5328ba84c8a0955663471547743c3839143da8a58\nchunk 2 4c93eb9297d418f3ccdaf41d82017bda5ea5b3a5c5a88f3bce5e\nchunk 3 b5a0f4d73036773ae510f85af6f09bf4c4bed4fccfcae76593\nopened: Beauty is truth, truth beauty\nedited chunk: rejected\nlast chunk dropped: rejected\nall chunks dropped: rejected\nchunks swapped: rejected\nenc 31 (not 8): refused\nwrong recipient: rejected"] },
  { dir: "public-key/hybrid-encryption", set: "hpke", expect: ["rfc 9180 A.1.1 enc            : ok\nrfc 9180 A.1.1 shared secret  : ok\nrfc 9180 A.1.1 key and nonce  : ok\nrfc 9180 A.1.1 ciphertexts    : ok\nrfc 9180 A.1.1 recipient side : ok\nround trip, 3 chunks          : Beauty is truth, truth beauty\nchanged ciphertext            : rejected\nwrong info                    : rejected\nwrong recipient               : rejected\nlast chunk dropped            : rejected\nall chunks dropped            : rejected\nchunks reordered              : rejected\nall-zero enc                  : rejected"] },
  { dir: "public-key/diffie-hellman", set: "dh", expect: ["A=8 B=19\nalice=2 bob=2\neve found a = 6"] },
  { dir: "public-key/diffie-hellman", set: "x25519", expect: ["agreed: true\nsame key: true length: 32\nrejected: true"] },
  { dir: "symmetric/block-modes", set: "safe", expect: ["opened: PAY 100 TO ALICE\ntampered: rejected\ntampered: rejected"] },
  { dir: "hashing/salting", set: "salt", expect: ["alice $s256$5b1e0c7a9d3f42e8a6c1b07d94e2f358$15c9ed2f8edf22e448b7597f8e60718337d8d3cab31d77460e00edd36d592601\nbob   $s256$c04a7e19b2d85f63e1a9047bd3c6285f$197db0ab4da26ebad0cc310beec8ae4066d2ac006039a0f9365e5c93635b55e7\nunsalted: alice and bob have equal hashes: True\nsalted: alice and bob have equal hashes: False\nverify alice hunter2: True\nverify alice hunter3: False\nunsalted: table of 10024 hashes cracks 4 of 4\nsalted: same table cracks 0 of 4\nsalted: one table per user, 40096 hashes in all, cracks 4 of 4"] },
  { dir: "hashing/salting", set: "saltstore", expect: ["record format: $pbkdf2-sha256$i=600000$<salt>$<hash>\nsalt bytes in the record: 16\nsame password, two records equal: False\nverify right password: True\nverify wrong password: False\nverify with the wrong pepper: False\nmigrated old hash verifies: True\nmigrated, wrong password: False\nstolen old hash typed as the password: False"] },
  { dir: "hashing/password-hashing", set: "pbkdf2", expect: ["rfc 7914 c=1  : ok\nalice, 1000   : e531193c081516583c1a1483d0ad36b378784a3740f1de99bf6a216e3191077d\nlibrary agrees: True"] },
  { dir: "hashing/password-hashing", set: "pwstore", expect: ["alice registered at cost 12\nwrong password : refused, cost stays 12\nright password : accepted, cost now 14\nright again    : accepted, cost stays 14\nunknown user   : refused, hashes computed: 1\nsame password, two records equal: False"] },
  { dir: "message-auth/hmac", set: "hmac", expect: ["tag      : 884057434648dfe93b41c79c52f44ecbeb67c81bb71dd10f6cca5f6f5e40a0b4\nrfc 4231 : ok\ngenuine  : accepted\nchanged  : rejected"] },
  { dir: "../authentication/auth-basics/what-is-authentication", set: "challenge", expect: ["challenge text     : example.com|alice|n-7f3a9c\nresponse           : 473401f8a26d474960ebfcae134509af3ced3fea4ed4d56ddc9ae021bd607e4e\nfirst login        : accepted\nsame answer again  : already used\nanswer 1 on nonce 2: bad response\nnever issued       : unknown challenge"] },
  { dir: "../authentication/auth-basics/what-is-authentication", set: "basic", expect: ["header sent          : Basic YWxpY2U6bGFudGVybi01ZTdi\nno header            : 401 WWW-Authenticate: Basic realm=\"example.com\", charset=\"UTF-8\"\nright password       : 200 OK\nwrong password       : 401 wrong user or password\nread from the wire   : alice:lantern-5e7b\ncaptured, sent again : 200 OK\npassword with colons : alice|a:b:c\nchallenge, first try : accepted\nchallenge, copy sent : already used"] },
  { dir: "message-auth/hmac", set: "webhook", expect: ["signature : a103f3ee5aaa8b63f858dd4a371bcffc24ec2400c15d5227b6ca1829c5b65817\nfresh     : accepted\ntampered  : rejected: bad signature\nreplayed  : rejected: too old"] },
  { dir: "signatures/digital-signatures", set: "schnorr", expect: ["public key  Q = 9G = (7, 6)\nnonce       k = 13\ncommit      R = kG = (16, 4)\nchallenge   e = 14\nresponse    s = 6\ncheck       sG = (16, 13)  R + eQ = (16, 13)\ngenuine message : True\nchanged message : False\nchanged s       : False\nwrong key       : False"] },
  { dir: "post-quantum/lattice-keys", set: "lwe", expect: ["secret   : 3 1 4 2\npublic b : 9 66 91 73 57 95 9 33\nbit 1    : u = 34 36 1 13, v = 25\ndecrypted: 1 (v - u.s = 51, distance from 0 is 46)\nkey sent : b2\nkey got  : b2\nnoise 1  : 0 of 512 read wrong\nnoise 9  : 16 of 512 read wrong"] },
  { dir: "signatures/digital-signatures", set: "ed25519", expect: ["public key       : d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a\nsignature        : 226587ad74e8877c15a7d66f9b014ac8942bd1a62ebd9de08a0ad1c481a720bb6c4c466dceb5bbe6ca7ff7063d964d1c91442eb8e5a951a9a6fd451a3020130e\nsigned twice, same bytes: True\ngenuine message  : True\nchanged message  : False\nchanged signature: False"] },
  { dir: "symmetric/chacha20", set: "chacha", expect: ["quarter-round: ea2a92f4 cb1cf8ce 4581472e 5881c4bb\nblock 1: 224f51f3401bd9e12fde276fb8631ded8c131f823d2c06e27e4fcaec9ef3cf788a3b0aa372600a92b57974cded2b9334794cba40c63e34cdea212c4cf07d41b7\nciphertext: 6e2e359a2568f98041ba0728dd0d6981e97e7aec1d4360c20a27afccfd9fae0bf91b65c5524733ab8f593dabcd62b3571639d624e65152ab8f530c359f0861d807ca0dbf500d6a6156a38e088a22b65e52bc514d16ccf806818ce91ab77937365af90bbf74a35be6b40b8eedf2785e42874d\ndecrypted: Ladies and Gentlemen"] },
  { dir: "symmetric/chacha20", set: "chachapoly", expect: ["tag: 1ae10b594f09e26a7e902ecbd0600691\nopened: Ladies and Gentlemen of the class of '99: If I could offer you only one tip for the future, sunscreen would be it.\ntampered: rejected\nwrong associated data: rejected\nxor of ciphertexts equals xor of messages: true\nsecond message from the first: the vault opens at midnight!!"] },
  { dir: "hidden/steganography", set: "lsb", expect: ["picture  : 48 x 32, 4608 values, room for 574 bytes\nfirst six: 71 121 201 70 120 200\nhidden   : 88 bits, 43 values changed, biggest change 1\nrevealed : MEET AT 6\nspread   : first places 4162 1466 575 1217 456\nspread revealed : MEET AT 6\nwrong key reads it : false"] },
  { dir: "hidden/steganography", set: "stegoseal", expect: ["sealed   : 37 bytes, a0a1a2a3a4a5a6a7a8a9aaabab5d3979658a569f544d21b3d1265c171f12393c63ec2c8c8d\nhidden   : 312 bits, 157 values changed\nopened   : MEET AT 6\none hidden bit flipped         : rejected\none upper bit changed elsewhere: rejected\nwhole picture brightened by 1  : rejected\nunused lowest bit flipped      : accepted: MEET AT 6"] },
  { dir: "hidden/steganalysis", set: "chisquare", expect: ["lesson  clean                         chi2    70.857  df  72  p 0.516\nlesson  MEET AT 6 (88 bits)           chi2    70.162  df  72  p 0.539\nlesson  1152 bits, whole picture      chi2    58.483  df  72  p 0.875\nlesson  1152 bits, first 1152 values  chi2    14.140  df  29  p 0.991\nlesson  every value hidden            chi2    35.219  df  72  p 1.000\nquiet   clean                         chi2   206.794  df  69  p 0.000\nquiet   MEET AT 6 (88 bits)           chi2   205.122  df  69  p 0.000\nquiet   1152 bits, whole picture      chi2   133.185  df  69  p 0.000\nquiet   1152 bits, first 1152 values  chi2     8.511  df  25  p 0.999\nquiet   every value hidden            chi2    28.970  df  69  p 1.000"] },
  { dir: "hidden/steganalysis", set: "rsdetect", expect: ["smooth grey picture, 64 x 64. RS estimate of the share of values that carry a hidden bit:\nshare hidden   replace   matching\n        0%   -0.009   -0.009\n       10%    0.064    0.021\n       25%    0.251    0.096\n       50%    0.396    0.041\npairs test, quiet colour picture, every value hidden (chi2 / df):\nclean         2.997\nreplace       0.420\nmatching      1.658"] },
  { dir: "keys/key-derivation", set: "hkdf", expect: ["rfc 5869 case 1 : ok\nrfc 5869 case 3 : ok\nprk     : 2f28524127d96a420b724da068215fe8009b195c3ddc1db1c6b5c7d0486a191b\nc2s     : 20b37be953069924be4e297b292600a412af54d6d4f1423ec261cc418be33889\ns2c     : ae07c27d54bba4a8e66e8e773cdf00e62dca3ff27cf5d13c85e60a8047b53b13\nnonce   : 0e642530b5f54082b348cd50\ntoo long: refused"] },
  { dir: "keys/key-derivation", set: "sessionkeys", expect: ["c2s                      : 20b37be953069924be4e297b292600a412af54d6d4f1423ec261cc418be33889\ns2c                      : ae07c27d54bba4a8e66e8e773cdf00e62dca3ff27cf5d13c85e60a8047b53b13\nnonce base               : 0e642530b5f54082b348cd50\nother side agrees        : yes\nc2s equals s2c           : no\nreflected, one key       : accepted\nreflected, two keys      : rejected\none bit flipped, all differ: yes\nfile key A               : 11ce62cbec25fbacc85f37acde567a9ca9f8792d8380ba11ee1eea70c8801bb8\nfile key B               : 690d381e994843fda77941fda5fd6f0a9e08b3b74e523401fd3a95d3008e5e57\nfile A again             : same key"] },
  { dir: "foundations/classical-ciphers", set: "vigenere", expect: ["message   : MEET ME AT NOON\nkey       : RIVER\nlocked    : DMZX DV IO RFFV\nunlocked  : MEET ME AT NOON\ncaesar 3  : PHHW PH DW QRRQ\nshift 3   : PHHW PH DW QRRQ"] },
  { dir: "foundations/classical-ciphers", set: "crack", expect: ["letters    : 691\nlength 1   : 0.0463\nlength 5   : 0.0668\nkey length : 5\nkey        : RIVER\nplain      : THELIGHTHOUSEKEEPERCLIMBEDTHESTAIRSEACHE"] },
  { dir: "keys/secure-random", set: "drbg", expect: ["cavp count 0 : ok\nsecond output: e528e9abf2dece54 ...\nkey replaced : yes\nsame seed    : same output\none bit off  : different output"] },
  { dir: "keys/secure-random", set: "token", expect: ["key          : 32 bytes\nreset token  : 36 characters, prefix rst_\ntwo tokens   : differ\ndie rolls    : 600 rolls, lowest 1 highest 6"] },
  { dir: "hashing/sha3-sponge", set: "sha3", expect: ["abc         : 3a985da74fe225b2045c172d6bd390bd855f086e3e9d525b46bfe24511431532\nempty       : a7ffc6f8bf1ed76651c14756a061d662f580ff4de43b49fa82d80a4b80f8434a\n200 letters : cce34485baf2bf2aca99b94833892a4f52896d3d153f7b840cc4f9fe695f1387\nkeccak-256  : 4e03657aea45a94fc7d47ba826c8d667c0d1e6e33a64a036ec44f58fa12d6c45"] },
  { dir: "hashing/sha3-sponge", set: "shake", expect: ["sha3-256 abc : 3a985da74fe225b2045c172d6bd390bd855f086e3e9d525b46bfe24511431532\nshake128 32  : 5881092dd818bf5cf8a3ddb793fbcba74097d5c526a6d35f97b83351940f2cc8\nshake128 16  : 5881092dd818bf5cf8a3ddb793fbcba7\nprefix       : yes\nab|c, a|bc joined  : same\nwith lengths       : different"] },
  { dir: "foundations/one-time-pad", set: "otp", expect: ["ciphertext     : dd7a8516f023\ndecrypted      : ATTACK\nkey for DEFEND : 993fc353be67\nopens as       : DEFEND\nshort pad      : refused\nsent at offset : 0 bob read ATTACK\nsent at offset : 6 bob read DEFEND\nbytes left     : 12\nused pad again : refused\nc1 xor c2 = m1 xor m2 : true\nread m2 from m1: DEFEND"] },
  { dir: "foundations/one-time-pad", set: "stream", expect: ["key bytes      : 32\nmessage bytes  : 1000\nciphertext+tag : 1016\nopened intact  : true\ntampered       : rejected\nnonce 1        : 000000010000000000000000\nnonce 2        : 000000010000000000000001\nsame nonce, c1 xor c2 = m1 xor m2 : true\nattacker knows m1, reads m2       : HOLD THE RIVER ROAD UNTIL NOON!\nfresh nonce, attacker reads m2    : false"] },
  { dir: "advanced/homomorphic-encryption", set: "homo-paillier", expect: ["n = 35, n squared = 1225, lambda = 12, mu = 3\nEnc(12, r=4) = 429\nEnc(9, r=3) = 712\nEnc(12, r=6) = 1196\nsum ciphertext = 423\ndecrypted sum = 21\ntwice Enc(12) = 291, decrypts to 24\nr = 5 refused: r shares a factor with n"] },
  { dir: "advanced/homomorphic-encryption", set: "homo-real", expect: ["modulus n: 2048 bits, ciphertext: at most 512 bytes\nsum decrypts to 777777\nsame message twice, same ciphertext: false\nmauled result without a tag decrypts to 778777\nmauled result with a tag: refused\nuntouched result with a tag: accepted\nmessage n + 5 refused: yes\nciphertext 0 refused: yes"] },
  { dir: "foundations/enigma", set: "enigma-machine", expect: ["AAAAA -> BDZGO\nA x 30 -> BDZGOWCXLTKSBTMCDLPBMUQOFXYHCX\nHELLOWORLD -> ILBDAAMTAZ\nHELLOWORLD with plugs AM FI NV PS TU WZ -> FLBDMGAUMW\nback again -> HELLOWORLD\ndouble step: ADU ADV AEW BFX BFY\nA x 26 contains an A: no\ncrib WETTERBERICHT in ABCEYLTFYIPFHIMPCADVLVRKHLBIXJFNDRPKDYKKVHWUG: 19 of 33 offsets possible, true offset 15 kept: yes"] },
  { dir: "hashing/merkle-trees", set: "merkle", expect: ["leaf c.txt       : f931962f0917c346d447293c07b687ae1609f7003f8a44a06a75c4145b1e1929\npair a.txt+b.txt : fb33dff7b9f27b94d57431d3c72e3268e5dda9c4de3d2b0d34ab34146d6e6806\nroot of 8 files  : 587ca8afc0b33271ba86903de11b1a2137ae2d3a692dd9eda2ccced551a27f32\nproof for c.txt, index 2: 3 hashes, 96 bytes\n  right 5c7117fb9edb0cec387257891105da6a6616722af247083e2d6eda671529cdc5\n  left  fb33dff7b9f27b94d57431d3c72e3268e5dda9c4de3d2b0d34ab34146d6e6806\n  right f2214532b16cce23a329d639002408786276ce95a09d6b74067a5648b117ef99\nverify charlie   : accepted\nverify charlie!  : rejected\nverify, sides swapped : rejected\nroot of 5 files  : 27fb5ac1b7d728b57862f8db5ad1fdb3f6f8f9281552842c2242cfaba97f8646"] },
  { dir: "hashing/merkle-trees", set: "merklelog", expect: ["head at 5 entries  : 27fb5ac1b7d728b57862f8db5ad1fdb3f6f8f9281552842c2242cfaba97f8646\nhead at 8 entries  : 587ca8afc0b33271ba86903de11b1a2137ae2d3a692dd9eda2ccced551a27f32\nhead at 11 entries : 89f05b294c1c31e1f192b9579484025527e168e7b66699c5907bed03cf1d4509\nc.txt in 11 : proof length 4, accepted\nk.txt in 11 : proof length 2, accepted\n5 -> 8      : proof length 4, accepted\n8 -> 11     : proof length 1, accepted\nattacks\n  edited file charlie!         : refused\n  real file at index 3         : refused\n  index 11 in a log of 11      : refused\n  one hash cut from the proof  : refused\n  one hash added to the proof  : refused\n  two child hashes as a file   : refused\n  evil.txt with its own root   : refused\n  history rewritten (a.txt)    : refused\n  [a,b,c] and [a,b,c,c]        : different roots"] },
  { dir: "keys/key-management", set: "keywrap", expect: ["ana record       : 01777261706e6f6e63652d30313d053120bb15fd76f399cd79325dcb140c1c05ace5180f9d326e8b593d898f54646174616e6f6e63652d3031544f363f561caa98edcaefe3b21802c90c9a53294b4b5644b4b05f642fa8a25beb0d1845\nana opens        : sunrise on the beach\nin ben's slot    : rejected (the wrapped key was rejected)\nana rewrapped    : 02777261706e6f6e63652d313115bb414949fdb57b122cfaa205d462bed211ad99e8b0e903663518fd99d83408646174616e6f6e63652d3031544f363f561caa98edcaefe3b21802c90c9a53294b4b5644b4b05f642fa8a25beb0d1845\nlocked file same : yes\nv1 key on it     : rejected (key version 2 is not in the ring)\nretire v1 now    : no, 2 records still use it\nretire v1 later  : yes, no record names it"] },
  { dir: "keys/key-management", set: "keyring", expect: ["sealed ana         : 93 bytes, key id 1\nsealed ben         : 99 bytes, key id 1\nsealed cy          : 94 bytes, key id 1\ntwo seals differ   : yes\nana opens          : sunrise on the beach\nrotate to v2       : ring holds [1, 2], primary 2\nold ana still opens: yes\nnew upload key id  : 2\nretire v1 now      : refused, 3 records still use it\nrewrapped          : 3 records, key ids now [2], locked files unchanged: yes\n-- attacks that must fail --\nmoved to ben's slot: rejected (the wrapped key was rejected)\nkey id edited to 1 : rejected (the wrapped key was rejected)\none bit flipped    : rejected (the file was rejected)\nben's key in ana   : rejected (the wrapped key was rejected)\nretire v1          : done, ring holds [2]\nold backup of ana  : rejected (key version 1 is not in the ring)"] },
  { dir: "protocols/passkeys", set: "passkey", expect: ["alice public     : d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a\ngenuine login    : accepted\nsignature        : 361555f38b247a443d12dead24e61f1cf682ffee296224f115f9d5b275a9ae3f8240670d3942bcaa6e291de5a2a60c09d9111c1139c7c6ef5774b27e17f0840c\nreplayed login   : rejected: unknown or used challenge\nlookalike page   : device: no passkey for sh0p.example\nlookalike as shop: browser refuses: shop.example does not fit https://sh0p.example\norigin rewritten : rejected: bad signature\nother user's key : rejected: bad signature\nanswered late    : rejected: challenge expired"] },
  { dir: "protocols/passkeys", set: "webauthn", expect: ["signed bytes     : 69 (37 authenticator data + 32 hash of client data)\nflags            : 0x1d UP=1 UV=1 BE=1 BS=1\ncounter          : 8 (stored 7)\ngenuine          : accepted\nlookalike origin : rejected: origin not allowed\nwrong challenge  : rejected: wrong challenge\nother site's hash: rejected: rpIdHash is for another site\nuser not verified: rejected: user not verified\nflipped signature: rejected: bad signature\nempty signature  : rejected: bad signature\nreplayed counter : rejected: counter did not go up\n36-byte auth data: rejected: authenticator data too short or client data not JSON\nempty auth data  : rejected: authenticator data too short or client data not JSON\nempty client data: rejected: authenticator data too short or client data not JSON"] },
  { dir: "protocols/tokens-and-jwt", set: "jwt", expect: ["token         : eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJodHRwczovL2F1dGguZXhhbXBsZS50ZXN0Iiwic3ViIjoiYWxpY2UiLCJhdWQiOiJzaG9wLWFwaSIsInJvbGUiOiJ1c2VyIiwiaWF0IjoxNzAwMDAwMDAwLCJleHAiOjE3MDAwMDA5MDB9.HRmnCfGLbTVM3L5Ni5u4LMQWMKzIuuEzvNUJo7LvcYI\nrfc 7515 A.1  : ok\ngenuine       : accepted sub=alice role=user\nedited role   : rejected: bad signature\nalg none      : rejected: algorithm\nexpired       : rejected: expired\nother aud     : rejected: wrong audience\nexp as text   : rejected: bad exp\nno exp        : rejected: bad exp\ntwo parts     : rejected: malformed\npadding added : rejected: malformed"] },
  { dir: "protocols/tokens-and-jwt", set: "session", expect: ["access k2          : accepted sub=alice\naccess k1          : accepted sub=alice\nk1 removed         : rejected: unknown key\nalg HS256 + pubkey : rejected: algorithm\nalg none           : rejected: algorithm\nkid ../../etc      : rejected: unknown key\nid token           : rejected: wrong type\nedited sub         : rejected: bad signature\nexpired            : rejected: expired\nlogin              : token 1 issued, store holds 1 record\nstore key 1        : b1ea87b1e8e826a8dec8a4a9f6e3359592b099ffccb120bae19d7f5c659baaf0\nrotate 1           : accepted, token 2 issued\nrotate 2           : accepted, token 3 issued\nreplay 1           : rejected: reuse detected, family revoked\nrotate 3           : rejected: family revoked\nrandom string      : rejected: unknown token"] },
  { dir: "signatures/certificates", set: "chain", expect: ["bank.example on 2026-12-21      : accepted\nwrong name (evil.example)       : rejected: name\nexpired (2027-03-11)            : rejected: dates\nunknown root (Mallory Root CA)  : rejected: trust\nedited end date                 : rejected: signature\nleaf used as CA (shop.example)  : rejected: ca"] },
  { dir: "signatures/certificates", set: "x509", expect: ["bank.example on 2026-12-21      : accepted\nwrong name (evil.example)       : rejected\nexpired (2027-03-11)            : rejected\nunknown root (Mallory Root CA)  : rejected\nleaf used as CA (shop.example)  : rejected"] },
  { dir: "protocols/double-ratchet", set: "ratchet", expect: ["rfc 4231 case 2 : ok\nchain key 0     : 96bd527545dde09cb63b305507280c73045eb849d60dbe777bf3580613352705\nmessage key 0   : 904a3c74fa104d8f4255d401b7c2ca0cfcb6da953f17c47a7132814aaa0db31e\nmessage key 1   : 9eb94ee682de9e8057dca6a8d4f751ef71180d3a337bb56a95149aef18775854\nmessage key 2   : 1a8f36fe5eec9d5cc33c376a211df993d34cacdbb22cff45abe02ea904a37dd4\nchain key 3     : 18f173befd35dc88e346ed95cbdac878e8d4704a1f5ba0bb25f639f8888d374d\nthief, keys 3 to 12 equal the real ones : yes\nthief, any of them equals key 0, 1 or 2 : no"] },
  { dir: "protocols/double-ratchet", set: "doubleratchet", expect: ["1 alice -> bob  pub d0928995 pn 0 n 0  ct 38763311  opened: hi bob\n2 alice -> bob  pub d0928995 pn 0 n 1  ct a2d4a196  opened: lunch at noon?\n3 bob -> alice  pub d67c75eb pn 0 n 0  ct 4098c42e  opened: yes, noon works\n4 bob -> alice  pub d67c75eb pn 0 n 1  ct b313cb62  opened: see you at the cafe\n5 alice -> bob  pub 2fb47436 pn 2 n 0  ct af7b5d6f  opened: on my way\n6 alice -> bob  pub 2fb47436 pn 2 n 1  ct e176d586  opened: running 5 minutes late\n7 bob -> alice  pub 5c180e3e pn 2 n 0  ct 38fa6fc4  opened: no problem\n8 alice -> bob  pub d9068c65 pn 2 n 0  ct bd04b7e6  opened: arrived\ndelivered four            : opened four, stored keys 3\ndelivered one             : opened one, stored keys 2\ndelivered three           : opened three, stored keys 1\nreplay of three           : refused (this message number was already used), state unchanged: yes\nreplay of message 1       : refused (the check failed), state unchanged: yes\nforged message            : refused (the check failed), state unchanged: yes\nchanged number in header  : refused (the check failed), state unchanged: yes\nn = 1000000               : refused (too many skipped messages), state unchanged: yes\nall-zero public key       : refused (the Diffie-Hellman result is all zeros), state unchanged: yes\ngenuine five              : opened five, stored keys 1"] },
  { dir: "hidden/watermarks", set: "spread", expect: ["picture                        : 48 x 32, grey values 92 to 200\nmark                           : strength 4, 1536 of 1536 values changed, by 4\nunmarked picture, right key    : z =   0.28   score =  0.07\nmarked picture, right key      : z =  13.66   score =  3.94\nmarked picture, wrong key      : z =   0.40   score =  0.11\nlimit, false alarm 1 in 1000000 : z = 4.75\n1000 wrong keys                : highest z = 2.88, above the limit: 0\nbrightened by 20               : z =  13.66   score =  3.94\nnoise of up to 16 added        : z =   9.07   score =  3.66\nrounded to multiples of 16     : z =  13.09   score =  4.15\nright half painted grey        : z =  11.24   score =  1.99\nblurred                        : z =   0.24   score =  0.01\ncut, offset unknown            : z =  -0.27   score = -0.12\ncut, offset known (3, 2)       : z =   9.43   score =  4.10\ncut, 25 offsets searched       : best z = 9.43 at (3, 2), limit for 25 tries = 5.37"] },
  { dir: "hidden/watermarks", set: "fingerprint", expect: ["copies          : 8 recipients, strength 4, one pattern each\nleaked copy     : recipient 5's picture, brightened by 20, noise up to 8 added\nscores          : 0:1.28 1:0.90 2:1.44 3:0.67 4:0.40 5:11.45 6:-1.04 7:-0.50\nlimit           : z above 5.16\naccused         : [5]\n2, 6 average    : accused [2, 6], scores 2:8.71 6:6.19\n2, 5, 6 average : accused [2], scores 2:6.10 5:4.55 6:3.48\nlabel           : {\"creator\":\"Hill Studio\",\"picture_sha256\":\"eee46c8467dcec996a4bcec009049d20d4c2f1e1b56cc43fe869724633b19337\"}\nsignature       : 84eb99b22236aedffa0cc34c0582258e812e95a1254723ba8f732c9570ca972706213873f9694277ba444d90c20fd4dbd4024ba135f1a64472072620e8b5110c\nlabel as sent   : accepted\nbrightened by 1 : label rejected, mark still names [5] (z 13.64)\nlabel cut off   : nothing to check, mark still names [5] (z 13.64)"] },
  { dir: "post-quantum/hash-signatures", set: "lamport", expect: ["message    : PAY BOB 5\ndigest     : 01100101\nkey        : pair 0 hashes 43ffff 03cca5\nsignature  : 8 secrets of 32 bytes = 256 bytes\nverify     : accepted\nother text : rejected (PAY BOB 6)\nempty sig  : rejected\nfull size  : 256 pairs, signature 8192 bytes, public key 16384 bytes\nsecond     : PAY EVE 500 digest 10101111\nknown      : 12 of 16 secrets\nsignable   : 16 of 256 digests\nforged     : PAY MALLORY 500 #11 accepted\none signature only : PAY MALLORY 500 #99"] },
  { dir: "post-quantum/hash-signatures", set: "slhdsa", expect: ["root       : 56308edf5dbc2949a3d51de365d166171c18bcd9bcaeb11c9017f7cabf209565\nsignature  : 832 bytes = 8 secrets + 16 hashes + 2 path hashes, 32 bytes each\nsign 0     : index 0 PAY BOB 5 accepted\nsign 1     : index 1 PAY BOB 6 accepted\nsign 2     : index 2 PAY BOB 7 accepted\nsign 3     : index 3 PAY BOB 8 accepted\nfifth      : refused, all 4 keys used\nwrong text : rejected\nindex -1   : rejected\nindex 4    : rejected\nindex moved: rejected\nempty path : rejected\nshort path : rejected\nbad path   : rejected\nrestored   : index 0 signs a second message, accepted\nforged     : PAY MALLORY 500 #11 accepted (never signed by the owner)"] },
  { dir: "advanced/secret-sharing", set: "shamir", expect: ["prime 2087, secret 1234, any 3 of 5\npolynomial       : 1234 + 90x + 55x^2\nshares           : (1,1379) (2,1634) (3,1999) (4,387) (5,972)\nshares 1 2 3     : 1234\nshares 2 4 5     : 1234\nall 10 groups    : 10 of 10 give 1234\ntwo shares       : refused (too few shares)\ntwo, pretend k=2 : 1124 (not 1234)\nsecrets that fit shares 1 and 2 : 2087 of 2087\ncurve for secret 1234 : yes\ncurve for secret 500  : [500, 1191, 1775]\nshare 3 changed  : 1235 (wrong, and nothing says so)\nempty list       : refused (no shares)\nthreshold 6 of 5 : refused (threshold above shares)\nthreshold 1      : refused (threshold below 2)\nsecret 2087      : refused (secret out of range)\nsecret 0         : 0\nduplicate x      : refused (duplicate x)\nx = 0            : refused (x is zero)\nrandom split     : rebuilt 1234 | same shares as above: no"] },
  { dir: "advanced/secret-sharing", set: "bytesplit", expect: ["key (test only)  : 0b30557a9fc4e90e33587da2c7ec11365b80a5caef14395e83a8cdf2173c6186\nshare 1          : 03012bd0359abfe4c92ed3389d82e7cc31d63b60c5eacf34d93e63c8edd237dc0166\nshare 2          : 0302c5d201f18255b5c6db0ad4b95cb6cbd8032fbc57bfc8c50026b772a4c1c62d25\nshare 3          : 0303e5326111a27595e63b6a34997c96eb3863cfdc779fe82560c6d75284e1264dc5\nshare 4          : 0304820b9b2cca9421933482e7e3ab30e025bd0edeb20ff146ac31c77906ce57ff20\nshare 5          : 0305a2ebfbcceab401b3d4e207c38b10c0c5ddeebe922fd1a6ccd1a75926eeb79fc0\ncommitment 1     : f982040553fbbbef...\ncommitment 2     : c2c26a49b30e099b...\ncommitment 3     : d7cfa9015ae35111...\ncommitment 4     : 9e6eb6b582bb7b63...\ncommitment 5     : fda73fe5b8f45659...\nkey check        : 37369a850169692c...\nshares 1 3 5     : rebuilt, key check ok\nshares 2 4 5     : rebuilt, key check ok\nall 10 groups    : 10 of 10 rebuild the key\ntwo shares       : refused (too few shares)\nshare 4 changed  : share 4 does not match its commitment\n  no commitments : key check fails\nempty key        : refused (empty secret)\nthreshold 6 of 5 : refused (threshold above shares)\nthreshold 1      : refused (threshold below 2)\nduplicate x      : refused (duplicate x)\nx = 0            : refused (x is zero)\ntwo lengths      : refused (shares differ in length)\nrandom split     : rebuilt yes | same shares as above: no | two splits equal: no"] },
  { dir: "attacks/timing-attacks", set: "timing-compare", expect: ["early-exit steps      : A7QZ=1 KXQZ=2 K7XZ=3 K7QX=4 K7QZ=4\nxor-accumulate steps  : A7QZ=4 KXQZ=4 K7XZ=4 K7QX=4 K7QZ=4\nxor-accumulate result : A7QZ=no KXQZ=no K7XZ=no K7QX=no K7QZ=yes\nplatform result       : A7QZ=no KXQZ=no K7XZ=no K7QX=no K7QZ=yes\nverify, other lengths : K7Q=no K7QZ0=no K7QZ=yes"] },
  { dir: "advanced/zero-knowledge", set: "zk-schnorr", expect: ["group        : p=23 q=11 g=4\npublic key   : y = g^x = 8\ncommit       : r=5 t=g^r=12\nchallenge    : c=3\nresponse     : s=(r+c*x) mod q=4\ncheck        : g^s=3 t*y^c=3 accepted=true\nall 121 pairs: true\ncheater      : committed t=6 and s=9 first, survives 1 of 11 challenges: c=3\nsimulator    : 121 transcripts, all accepted=true, same set as honest=true\nr reused     : c=3 gives s=4, c=8 gives s=6, recovered x=7\ns + q        : accepted=false"] },
  { dir: "advanced/zero-knowledge", set: "zk-fiat-shamir", expect: ["group          : RFC 3526 group 14, p has 2048 bits, q has 2047 bits\norder of g     : g^q mod p = 1 is true\nproof          : t and s are 256 bytes each\nverify         : accepted=true\nother message  : accepted=false\nother key      : accepted=false\ntampered s     : accepted=false\ns + q          : accepted=false\nt = 0          : accepted=false\ny = 1          : accepted=false\none r twice    : secret recovered=true\nfresh r each   : secret recovered=false"] },
  { dir: "post-quantum/quantum-key-distribution", set: "qkd-bb84", expect: ["without Eve: kept 988 of 2000, wrong 0 (0.0%)\n              sample errors 0 of 200 (0.0%): keep\nwith Eve   : kept 988 of 2000, wrong 249 (25.2%)\n              sample errors 49 of 200 (24.5%): abort"] },
  { dir: "protocols/blockchain", set: "chain-blocks", expect: ["block 1: nonce 39, hash 0047bfc3f93e, tries 40\nblock 2: nonce 84, hash 00aabbde34ff, tries 85\nblock 3: nonce 163, hash 00d497085087, tries 164\nblock 4: nonce 217, hash 00228471fb67, tries 218\nfirst bad block, as mined          : none\nblock 2 edited, nonce kept         : block 2 (work)\nblock 2 mined again, rest kept     : block 3 (link)\nlinks fixed, no work done          : block 2 (work)\nsame chain, checker told K = 0     : none (so never read K from the block)\nblocks 2 to 4 mined again          : none, 674 tries (the honest blocks 2 to 4 took 467)\nempty list of blocks               : none"] },
  { dir: "protocols/blockchain", set: "chain-header", expect: ["header bytes        : 80\nheader (hex)        : 0100000000000000000000000000000000000000000000000000000000000000000000003ba3edfd7a7b12b27ac72c3e67768f617fc81bc3888a51323a9fb8aa4b1e5e4a29ab5f49ffff001d1dac2b7c\nSHA-256 twice, raw  : 6fe28c0ab6f1b372c1a6a246ae63f74f931e8365e15a089c68d6190000000000\nreversed (as shown) : 000000000019d6689c085ae165831e934ff763ae46a2a6c172b3f1b60a8ce26f\npublished hash      : 000000000019d6689c085ae165831e934ff763ae46a2a6c172b3f1b60a8ce26f\nmatches published   : yes\ntarget from bits    : 00000000ffff0000000000000000000000000000000000000000000000000000\nhash at most target : yes\nleading zero bits   : 43\nnonce plus one      : 9b227a4a5daa matches: no meets target: no\nroot not reversed   : f3554f2f2af9 matches: no"] },
  { dir: "protocols/tls13", set: "tls-keys", expect: ["shared: 8bd4054fb55b9d63fdfbacf9f04b9f0d35e6d63f537563efd46272900f89492d\nhandshake secret: 1dc826e93606aa6fdc0aadc12f741b01046aa6b99f691ed221a9f0ca043fbeac\ns hs traffic: b67b7d690cc16c4e75e54213cb2d37b4e9c912bcded9105d42befd59d391ad38\ns hs key: 3fce516009c21727d0f2e4e86ee403bc\ns hs iv: 5d313eb2671276ee13000b30\nserver finished: 9b9b141d906337fbd2cbdce71df4deda4ab42c309572cb7fffee5454b78f0718\nmain secret: 18df06843d13a08bf2a449844c5f8a478001bc4d4c627984d5a41da8d0402919\nc ap traffic: 9e40646ce79a7f9dc05af8889bce6552875afa0b06df0087f792ebb7c17504a5\nc ap key: 17422dda596ed5d9acd890e3c63f5051\nc ap iv: 5b78923dee08579033e523d9\nrecord 0: type 23, content 000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f202122232425262728292a2b2c2d2e2f3031\none bit flipped: rejected\nsequence 1: rejected"] },
  { dir: "protocols/tls13", set: "tls-client", expect: ["version: TLS 1.3\nreply: echo hello from the client\nwrong name: rejected\nunknown issuer: rejected"] },
  { dir: "../authentication/multi-factor/totp", set: "totp", expect: ["rfc4226 counter 0      : 755224\nrfc4226 counter 9      : 520489\nrfc6238 t=59, 8 digits : 94287082\nalice secret           : HKOF44NQJWBPNQPHUCNV2PZENCWOAE2X\nalice uri              : otpauth://totp/example.com:alice@example.com?secret=HKOF44NQJWBPNQPHUCNV2PZENCWOAE2X&issuer=example.com&algorithm=SHA1&digits=6&period=30\nalice step             : 56666666\nalice code             : 393646\nsubmit code            : accepted step 56666666\nsubmit it again        : replay step 56666666\nstep before (slow)     : replay step 56666665\nnext code, 30 s later  : accepted step 56666667\ncode from 120 s ago    : wrong"] },
  { dir: "../authentication/multi-factor/totp", set: "mfa", expect: ["relay, 12 s after typing   : accepted step 56666666\nalice's own submit         : refused\nrelay, 45 s after typing   : refused\nbrute force, limit 5       : locked after 5 guesses\nchance in those guesses    : 15 in 1000000\nalice's right code now     : locked\nstored recovery hash       : abd22524ab53f348...\nrecovery code              : accepted\nrecovery code again        : refused"] },
  { dir: "../authentication/multi-factor/sms-and-push", set: "otp-sms", expect: ["24-bit naive, code 000000 : 17 chances\n24-bit naive, code 999999 : 16 chances\n32-bit naive, code 000000 : 4295 chances\n32-bit naive, code 999999 : 4294 chances\nblock ffffffff           : none, ask for more bytes\nblocks ffffffff 2a5c9107 : 709511\nsend at 1000             : sent, code 709511\nstored hash              : 98515eda0b251b1e...\nstored expiry and tries  : 1300 and 3\nresend at 1010           : too-soon\nresend at 1040           : sent, code 320739\nresend at 1100           : sent, code 215045\nresend at 1200           : limit\nfirst code at 1110       : wrong\nempty answer             : empty\ntries left               : 2\nnewest code              : accepted\nsame code again          : used\nthree wrong answers      : wrong, wrong, wrong\nright code after them    : too-many-tries\none second before expiry : accepted\nat the expiry second     : expired"] },
  { dir: "../authentication/multi-factor/sms-and-push", set: "push-verify", expect: ["no number matching         : signed in at prompt 7 after 180 s\nnumber matching            : not signed in after 12 prompts; prompt 7 wrong-number: alice typed 42, the number was 93\nlimit of 3 prompts         : blocked at prompt 4, alice's phone stayed quiet\nlimit of 8 prompts         : signed in at prompt 7 after 180 s\nmatching, fake page        : signed in at prompt 7 after 180 s\napprove after 90 s         : expired\napprove on time            : approved\napprove the same again     : used\nbyte 200                   : need-another-byte\nalice reports it           : reported\nnext prompt                : locked"] },
  { dir: "../authentication/passwords/password-login", set: "login", expect: ["policy \"Tr0ub4dor&3\": too short\npolicy \"correct horse battery staple\": blocklist\npolicy 129 characters: too long\npolicy \"violet-teapot-marsh-47\": ok\nrecord parts: algo=pbkdf2-sha256 i=600000 salt=16 bytes hash=32 bytes\nright password: True welcome, work 600000\nwrong password: False wrong user or password, work 600000\nunknown user: False wrong user or password, work 600000\nold account, wrong password, dummy only: work 100000\nold account, wrong password, padded: work 600000\nold account, right password: True welcome, now stored at i=600000\nstored hash typed as the password: False\nattack 1, naive: alice -> wrong password, nobody -> no such user\nattack 1, fixed: alice -> wrong user or password, nobody -> wrong user or password\nattack 2, naive work: alice 600000, nobody 0\nattack 2, fixed work: alice 600000, nobody 600000\nattack 3, naive: found \"sunshine\" at guess 7\nattack 3, throttled: 12 guesses, 7 refused, nothing found"] },
  { dir: "../authentication/passwords/password-login", set: "reset", expect: ["request alice@example.com: if that address has an account, we sent a link\nrequest nobody@example.com: if that address has an account, we sent a link\nemails sent: 1\ntoken: 64 hex characters, database stores a hash: 64 hex characters, equal: False\nwrong token: wrong token\nweak new password: too short, token kept\ngood password after 5 minutes: ok, sessions cleared: 1\nthe same link again: used\na new link after 16 minutes: expired"] },
  { dir: "../authentication/sessions/sessions-and-cookies", set: "session", expect: ["real id from the secure generator: 32 hex characters\nalice logs in at t=0, id 2a35404b56616c77828d98a3aeb9c4cf\nSet-Cookie: __Host-sid=2a35404b56616c77828d98a3aeb9c4cf; Max-Age=28800; Path=/; Secure; HttpOnly; SameSite=Lax\nlookup t=600   : alice\nlookup t=2000  : alice\nlookup t=3800  : none\nlookup t=3900  : none\nbefore login      : anonymous\nafter login       : new id true, old id none, new id alice\nafter rotate      : old id none, new id alice\nused every 1200 s : at t=34900 none\nattacks on lookup\n  empty id    : none\n  unknown id  : none\n  constructor : none\n  short id    : none\nafter logout      : none\nSet-Cookie: __Host-sid=; Max-Age=0; Path=/; Secure; HttpOnly; SameSite=Lax\nlog out everywhere: 2 removed, 1 left\ncookie checks\n  Domain on __Host-  : refused (__Host- needs Secure, Path=/ and no Domain)\n  None without Secure: refused (SameSite=None needs Secure)\n  semicolon in value : refused (bad cookie value)"] },
  { dir: "../authentication/sessions/sessions-and-cookies", set: "signed", expect: ["cookie              : alice.28800.4aea3ac4fd230484d197fd588d34984e4e42a0974b9493258dd4c69ec5704ab0\nt=100               : alice\nt=28799             : alice\nt=28800             : none (expired)\nalice changed to bob: none (tampered)\nexpiry moved on     : none (tampered)\ntag cut short       : none (malformed)\nno tag at all       : none (malformed)\nafter logout, t=200 : alice (nothing on the server can say no before the expiry)"] },
  { dir: "../authentication/sessions/csrf", set: "csrf-token", expect: ["issue alice           : 383f464d545b626970777e858c939aa1\nissue alice again     : same token\nissue bob             : 6d747b828990979ea5acb3bac1c8cfd6\nreal generator        : 32 hex characters\nright token           : accepted\nno token              : refused (token missing)\nempty string          : refused (token missing)\nwrong token           : refused (wrong token)\nbob's token           : refused (wrong token)\none character changed : refused (wrong token)\nno session            : refused (no token for this session)\nsigned token          : 767d848b9299a0a7aeb5bcc3cad1d8df.f29f0a5314dea368ec8bacb8e07099dbc12bf5621eedce1323a499629165e8f2\nsigned, right         : accepted\nsigned, bob's session : refused (tag does not fit this session)\nsigned, planted cookie: refused (malformed token)\nsigned, field changed : refused (cookie and field differ)\nsigned, nothing sent  : refused (token missing)\nnaive, planted cookie : accepted (the cookie and the field agree, so anyone who can set a cookie passes)"] },
  { dir: "../authentication/sessions/csrf", set: "origin-check", expect: ["evil link, GET                  : allow (safe method, nothing to protect)\nsame-origin form post           : allow (Sec-Fetch-Site: same-origin)\ncross-site form post            : refuse (Sec-Fetch-Site: cross-site)\nsibling subdomain, strict       : refuse (Sec-Fetch-Site: same-site)\nsibling subdomain, lenient      : allow (Sec-Fetch-Site: same-site, allowed by policy)\ncross-site DELETE               : refuse (Sec-Fetch-Site: cross-site)\nunknown Sec-Fetch-Site          : refuse (Sec-Fetch-Site: bogus)\ntrusted partner                 : allow (trusted origin https://pay.example.org)\nold browser, Origin ours        : allow (Origin matches)\nold browser, Origin evil        : refuse (Origin is https://evil.example)\nOrigin: null                    : refuse (Origin is null)\nOrigin look-alike               : refuse (Origin is https://example.com.evil.example)\nonly a Referer, ours            : allow (Referer is on this origin)\nonly a Referer, look-alike      : refuse (Referer is https://example.com.evil.example)\nno headers, strict              : refuse (no origin information)\nno headers, assume not a browser: allow (no headers, assumed not a browser)"] },
  { dir: "../authentication/sessions/remember-me", set: "remember", expect: ["issue                    : cookie b40fa6ad1c2d:a342e5d8eadd1f845348569f3f47fbd5a02e817879fcf18f897a8e2a580f7b41\nstored                   : hash e5dfc3915fcea15c8f3992de39a8797bcc5cb1916a450e19d5c65789e55a0169\nday 1                    : ok, alice, new cookie b40fa6ad1c2d:95b4f9fd20940abbb109b14c8c9b7648761eda4cab44648543d695ae2b76b87c\nday 1 + 3 s, old cookie  : race, alice, no new cookie\nday 2, old cookie        : theft, rows left 0\nday 2, newest cookie     : unknown\nempty cookie             : malformed\nnot a cookie             : malformed\nunknown selector         : unknown\nexactly 30 days later    : expired\nwrong validator          : theft, rows left 0"] },
  { dir: "../authentication/sessions/remember-me", set: "devices", expect: ["devices on day 6 (most recent first)\n  laptop  b40fa6ad1c2d  last used day 5, expires day 30\n  phone   95b4f9fd2094  last used day 2, expires day 30\n  tablet  e4d430c21d05  last used day 0, expires day 30\nmallory revokes the phone       : refused\nalice revokes the phone         : removed, 2 left\nphone cookie on day 7           : unknown\nlog out everywhere, keep laptop : 1 removed, 1 left\npassword changed                : 1 removed, 0 left\nleak, plain validators stored   : the table holds alice's cookie: yes\nleak, hashes stored             : table value as a cookie: theft, rows left 0\nrotation off, alice day 3       : ok\nrotation off, thief day 10      : ok\nrotation off, thief day 29      : ok\nrotation off, alice day 30      : expired\nrotation on, alice day 3        : ok\nrotation on, thief day 10       : theft\nrotation on, alice day 11       : unknown (the row is gone, she types her password)"] },
  { dir: "../authentication/tokens/api-keys", set: "apikey", expect: ["real key from the secure generator: 67 characters, shape ok\ncrc32 of \"123456789\"              : cbf43926\nkey, shown once                   : exa_live_7390adca_b7d4f10e2b4865829fbcd9f613304d6a87a4c1de_5ac6b09d\nparts                             : env live, id 7390adca, secret b7d4f10e...\nstored row                        : id 7390adca, hash d35f28482a6d8653..., scopes invoices:read\nsecret anywhere in the store      : no\ngood key                          : ok (billing-report)\ngood key, wants invoices:write    : refused: scope\nempty key                         : refused: empty\none character changed             : refused: checksum\nunknown id                        : refused: unknown\nright id, wrong secret            : refused: wrong\nthe stored hash used as the key   : refused: wrong\nafter revoking                    : refused: revoked\ndatabase lookups                  : 6 of 8 requests"] },
  { dir: "../authentication/tokens/api-keys", set: "rotate", expect: ["t=0    old key in use           : ok\nt=100  old, new one issued      : ok\nt=150  new key                  : ok\nt=199  old key, grace period    : ok\nt=200  old key, grace is over   : refused: expired\nt=250  new key                  : ok\nleak: scanner on the committed file\n  line 2: exa_live_ddfa1734_213... checksum fits\n  line 3: exa_live_ddfa1734_213... checksum fails, skipped\nt=300  revoked first            : refused: revoked\nlast use of the leaked key      : t=250 (check it against your own traffic)\nt=310  replacement key          : ok\nt=310  leaked key still in git  : refused: revoked"] },
  { dir: "../authentication/delegated/oauth2", set: "pkce", expect: ["verifier          : dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk\nchallenge         : E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM\nmatches RFC 7636  : yes\nauthorize url     : https://example.com/oauth/authorize?response_type=code&client_id=printshop&redirect_uri=https%3A%2F%2Fprintshop.example%2Fcallback&scope=photos%3Aread%20photos%3Awrite&state=af0ifjsldkj&code_challenge=E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM&code_challenge_method=S256\nright verifier    : ok\nsame code again   : invalid_grant\nwrong verifier    : invalid_grant\nno verifier       : invalid_grant\ntoo short         : invalid_grant\nother redirect    : invalid_grant\nother client      : invalid_grant\nplain method      : invalid_grant"] },
  { dir: "../authentication/delegated/oauth2", set: "flow", expect: ["authorize url     : https://example.com/oauth/authorize?response_type=code&client_id=printshop&redirect_uri=https%3A%2F%2Fprintshop.example%2Fcallback&scope=photos%3Aread&state=CQgHBgUEAwIBAP_-_fz7-g&code_challenge=E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM&code_challenge_method=S256\ncallback          : https://printshop.example/callback?code=c_2ceb4df5993cba2b&state=CQgHBgUEAwIBAP_-_fz7-g\naccess token      : t_5d08324acb961fcf (scope photos:read)\nGET /photos       : 200 beach.jpg, dog.jpg, cake.jpg\nstolen code       : invalid_grant (stopped by pkce)\nwrong verifier    : invalid_grant (stopped by pkce)\nevil redirect     : redirect_uri is not registered, nobody is redirected (stopped by redirect)\nredirect at token : invalid_grant (stopped by binding)\nno state          : refused (stopped by state)\nwrong state       : refused (stopped by state)\ncode twice        : invalid_grant (stopped by once), first token now 401\nwrite scope       : 403 insufficient_scope (stopped by scopes)\nno challenge      : invalid_request (stopped by pkce)"] },
  { dir: "../authentication/tokens/bearer-tokens", set: "tokens", expect: ["token length          : 243\ngenuine               : 200 sub=alice scope=read\nlower-case scheme     : 200 sub=alice scope=read\nno header             : 401 no credentials\nwrong scheme          : 401 no credentials\nempty token           : 401 invalid_token (logged: empty token)\nscope edited          : 401 invalid_token (logged: bad signature)\nalg none              : 401 invalid_token (logged: algorithm)\n899 seconds later     : 200 sub=alice scope=read\n900 seconds later     : 401 invalid_token (logged: expired)\nother audience        : 401 invalid_token (logged: wrong audience)\nexp as text           : 401 invalid_token (logged: bad exp)"] },
  { dir: "../authentication/tokens/bearer-tokens", set: "refresh", expect: ["stored for token 1  : a9f76a5739edd134...\nno rotation\nattacker, minute 3  : ok\nalice, hour 1       : ok\nattacker, day 10    : ok\nattacker, day 29    : ok\nattacker, day 45    : expired\nattacker, day 70    : expired\nrotation only\nattacker, minute 3  : ok\nalice, hour 1       : refused: used before\nattacker, day 10    : ok\nattacker, day 29    : ok\nattacker, day 45    : ok\nattacker, day 70    : ok\nrotation and reuse detection\nattacker, minute 3  : ok\nalice, hour 1       : reuse: family revoked\nattacker, day 10    : family revoked\nattacker, day 29    : family revoked\nattacker, day 45    : family revoked\nattacker, day 70    : family revoked"] },
  { dir: "../authentication/delegated/openid-connect", set: "idtoken", expect: ["header        : {\"alg\":\"ES256\",\"kid\":\"k1\",\"typ\":\"JWT\"}\npayload       : {\"iss\":\"https://accounts.example.com\",\"sub\":\"248289761001\",\"aud\":\"printshop-web\",\"exp\":1700000600,\"iat\":1700000000,\"auth_time\":1699999950,\"nonce\":\"n-0S6_WzA2Mjf3kQp9XvTg\"}\nrfc 7515 A.3  : ok\ngenuine       : accepted sub=248289761001\nwrong key     : rejected: bad signature\nedited sub    : rejected: bad signature\nalg none      : rejected: algorithm\nalg HS256     : rejected: algorithm\nunknown kid   : rejected: unknown key\nwrong iss     : rejected: wrong issuer\nother app     : rejected: wrong audience\nexpired       : rejected: expired\nwrong nonce   : rejected: nonce mismatch\nno nonce      : rejected: nonce mismatch"] },
  { dir: "../authentication/delegated/openid-connect", set: "oidc-login", expect: ["discovery      : issuer matches, jwks_uri https://accounts.example.com/jwks.json\njwks cache     : k1\nlogin 1        : accepted sub=248289761001, account 1\ncallback twice : rejected: unknown state\nrotated        : example.com signs with k2 and publishes k1 k2\nlogin 2        : rejected: unknown key, refetched k1 k2, accepted sub=248289761001, account 1\nother app      : rejected: wrong audience\nreplayed token : rejected: nonce mismatch\nunsigned token : rejected: algorithm\nby email       : accepted sub=m-77, account 1 (account 1 is alice's)\nby iss + sub   : accepted sub=m-77, account 2"] },
  { dir: "../authentication/passwords/breached-passwords", set: "range", expect: ["password\n  sha-1   5BAA61E4C9B93F3F0682250B6CF8331B7EE68FD8\n  prefix  5BAA6 (sent)\n  suffix  1E4C9B93F3F0682250B6CF8331B7EE68FD8 (kept)\n  reply   10 lines, 2 padding\n  found   9800000 times: breached\nviolet-teapot-marsh-47\n  sha-1   D8EEFDCBE6A4BC3DAE7A5B26BDD1E02A49B025AD\n  prefix  D8EEF (sent)\n  suffix  DCBE6A4BC3DAE7A5B26BDD1E02A49B025AD (kept)\n  reply   7 lines, 0 padding\n  found   0 times: not breached\nedge cases\n  empty reply            : 0\n  lower-case suffix      : 9800000\n  junk and blank lines   : 1 usable row\n  padding row asked for  : 0\n  repeated suffix        : 267\n  empty password         : DA39A"] },
  { dir: "../authentication/passwords/breached-passwords", set: "blocklist", expect: ["sign-up, service up\n  violet-teapot-marsh-47        accept (not in the reply)\n  correct horse battery staple  refuse: choose another (seen 4200 times in breaches)\n  Password1234567               refuse (local list: password)\n  Alice20242024202              refuse (local list: alice)\n  short                         refuse (too short: 5 of at least 15)\nsign-up, service down\n  violet-teapot-marsh-47        accept, check again later (range check unavailable)\n  same, admin account           refuse for now: check unavailable (range check unavailable)\n  Password1234567               refuse (local list: password)\nlogin, password checked again\n  sunshine1234567, seen         sign in, then ask for a new password\n  violet-teapot-marsh-47        sign in\n  service down                  sign in\nempty 200 reply counted as: unknown\nbucket at 800,000,000 passwords: 762.9 hashes share a 5-character prefix"] },
]
const only = process.argv.slice(2)
const SETS = only.length ? ALL_SETS.filter((s) => only.includes(s.set)) : ALL_SETS
if (!SETS.length) throw new Error(`no such set: ${only}`)
const RUST_DEPS: Record<string, string> = {
  idtoken: 'p256 = { version = "=0.13.2", features = ["ecdsa"] }\nbase64 = "=0.22.1"',
  "oidc-login": 'p256 = { version = "=0.13.2", features = ["ecdsa"] }\nbase64 = "=0.22.1"',
  tokens: 'hmac = "=0.12.1"\nsha2 = "=0.10.8"\nbase64 = "=0.22.1"',
  refresh: 'sha2 = "=0.10.8"',
  pkce: 'sha2 = "=0.10.8"\nbase64 = "=0.22.1"',
  flow: 'sha2 = "=0.10.8"',
  apikey: 'sha2 = "=0.10.8"',
  rotate: 'sha2 = "=0.10.8"',
  login: 'pbkdf2 = "=0.12.2"\nsha2 = "=0.10.8"\nhex = "=0.4.3"\ngetrandom = "=0.2.15"',
  reset: 'sha2 = "=0.10.8"\nhex = "=0.4.3"\ngetrandom = "=0.2.15"',
  totp: 'hmac = "=0.12.1"\nsha1 = "=0.10.6"',
  mfa: 'hmac = "=0.12.1"\nsha1 = "=0.10.6"\nsha2 = "=0.10.8"',
  "otp-sms": 'hmac = "=0.12.1"\nsha2 = "=0.10.8"',
  'zk-fiat-shamir': 'openssl = "=0.10.83"',
  fingerprint: 'ed25519-dalek = "=2.1.1"\nsha2 = "=0.10.8"',
  chain: 'sha2 = "=0.10.8"',
  x509: 'openssl = "=0.10.83"',
  'homo-real': 'openssl = "=0.10.83"',
  merkle: 'sha2 = "=0.10.8"\nhex = "=0.4.3"',
  merklelog: 'sha2 = "=0.10.8"\nhex = "=0.4.3"',
  otp: "",
  stream: 'aes-gcm = "=0.10.3"',
  aes: "",
  base64: "",
  three: 'base64 = "=0.22.1"\nsha2 = "=0.10.8"\naes-gcm = "=0.10.3"\ngetrandom = "=0.2.15"',
  etm: 'aes = "=0.8.4"\nctr = "=0.9.2"\nhmac = "=0.12.1"\nsha2 = "=0.10.8"',
  "oracle-fix": 'aes = "=0.8.4"\ncbc = { version = "=0.1.2", features = ["alloc"] }\nhmac = "=0.12.1"\nsha2 = "=0.10.8"',
  envelope: 'aes-gcm = "=0.10.3"',
  gcm: 'aes-gcm = "=0.10.3"',
  modes: 'aes = "=0.8.4"',
  sha256: "",
  filehash: 'sha2 = "=0.10.8"\nsubtle = "=2.6.1"',
  ecc: "",
  ecdh: 'p256 = { version = "=0.13.2", features = ["ecdh"] }',
  rsa: "",
  oaep: 'openssl = "=0.10.83"',
  safe: 'aes-gcm = "=0.10.3"',
  dh: "",
  hybrid: 'aes-gcm = "=0.10.3"\nhkdf = "=0.12.4"\nsha2 = "=0.10.8"',
  hpke: 'aes-gcm = "=0.10.3"\nhmac = "=0.12.1"\nsha2 = "=0.10.8"\nx25519-dalek = { version = "=2.0.1", features = ["static_secrets"] }\nrand_core = { version = "=0.6.4", features = ["getrandom"] }',
  x25519: 'x25519-dalek = "=2.0.1"\nrand_core = { version = "=0.6.4", features = ["getrandom"] }\nhkdf = "=0.12.4"\nsha2 = "=0.10.8"',
  salt: 'sha2 = "=0.10.8"\nhex = "=0.4.3"\ngetrandom = "=0.2.15"',
  saltstore: 'pbkdf2 = "=0.12.2"\nsha2 = "=0.10.8"\nhmac = "=0.12.1"\nhex = "=0.4.3"\ngetrandom = "=0.2.15"',
  pbkdf2: 'hmac = "=0.12.1"\nsha2 = "=0.10.8"\npbkdf2 = "=0.12.2"',
  pwstore: 'scrypt = { version = "=0.11.0", default-features = false }\nsubtle = "=2.6.1"\ngetrandom = "=0.2.15"',
  hmac: 'sha2 = "=0.10.8"',
  challenge: 'hmac = "=0.12.1"\nsha2 = "=0.10.8"\nhex = "=0.4.3"',
  basic: 'base64 = "=0.22.1"\nhmac = "=0.12.1"\nsha2 = "=0.10.8"\nhex = "=0.4.3"',
  webhook: 'hmac = "=0.12.1"\nsha2 = "=0.10.8"',
  schnorr: 'sha2 = "=0.10.8"',
  lwe: "",
  lamport: 'sha2 = "=0.10.8"',
  slhdsa: 'sha2 = "=0.10.8"',
  ed25519: 'ed25519-dalek = "=2.1.1"',
  chacha: "",
  chachapoly: 'chacha20poly1305 = "=0.10.1"',
  lsb: "",
  stegoseal: 'aes-gcm = "=0.10.3"',
  chisquare: "",
  rsdetect: "",
  hkdf: 'hmac = "=0.12.1"\nsha2 = "=0.10.8"',
  sessionkeys: 'hkdf = "=0.12.4"\nhmac = "=0.12.1"\nsha2 = "=0.10.8"',
  drbg: 'hmac = "=0.12.1"\nsha2 = "=0.10.8"',
  keywrap: 'aes-gcm = "=0.10.3"',
  keyring: 'aes-gcm = "=0.10.3"',
  token: 'getrandom = "=0.4.4"',
  vigenere: "",
  crack: "",
  sha3: "",
  shake: 'sha3 = "=0.10.8"',
  jwt: 'hmac = "=0.12.1"\nsha2 = "=0.10.8"\nbase64 = "=0.22.1"',
  session: 'ed25519-dalek = "=2.1.1"\nsha2 = "=0.10.8"\nhmac = "=0.12.1"\nbase64 = "=0.22.1"\nhex = "=0.4.3"',
  passkey: 'ed25519-dalek = "=2.1.1"\nsha2 = "=0.10.8"',
  webauthn: 'p256 = { version = "=0.13.2", features = ["ecdsa"] }\nsha2 = "=0.10.8"\nserde_json = "=1.0.157"\nbase64 = "=0.22.1"',
  ratchet: 'hmac = "=0.12.1"\nsha2 = "=0.10.8"',
  shamir: 'getrandom = "=0.2.15"',
  bytesplit: 'sha2 = "=0.10.8"\ngetrandom = "=0.2.15"',
  doubleratchet: 'aes-gcm = "=0.10.3"\nhkdf = "=0.12.4"\nhmac = "=0.12.1"\nsha2 = "=0.10.8"\nx25519-dalek = { version = "=2.0.1", features = ["static_secrets"] }',
  'timing-compare': 'openssl = "=0.10.83"',
  "chain-blocks": 'sha2 = "=0.10.8"\nhex = "=0.4.3"',
  "chain-header": 'sha2 = "=0.10.8"\nhex = "=0.4.3"',
  'tls-keys': 'openssl = "=0.10.83"',
  'tls-client': 'openssl = "=0.10.83"',
  signed: 'hmac = "=0.12.1"\nsha2 = "=0.10.8"\nhex = "=0.4.3"',
  'csrf-token': 'hmac = "=0.12.1"\nsha2 = "=0.10.8"\nhex = "=0.4.3"',
  remember: 'sha2 = "=0.10.8"\nhex = "=0.4.3"',
  devices: 'sha2 = "=0.10.8"\nhex = "=0.4.3"',
  range: 'sha1 = "=0.10.6"',
  blocklist: 'sha1 = "=0.10.6"',
}

const LANGS = {
  python: { ext: "py", tool: ["python3", "--version"], cmds: (f: string) => [["python3", f]] },
  c: { ext: "c", tool: ["gcc", "--version"], cmds: (f: string) => [["gcc", "-Wall", "-Werror", "-o", "prog", f, "-lcrypto", "-lssl"], ["./prog"]] },
  rust: { ext: "rs", tool: ["rustc", "--version"], cmds: () => [] as string[][] },
  go: { ext: "go", tool: ["go", "version"], cmds: (f: string) => [["go", "run", f]] },
  ts: { ext: "ts", tool: ["node", "--version"], cmds: (f: string) => [["node", f]] },
} as const
type Lang = keyof typeof LANGS

const has = ([cmd, ...args]: readonly string[]) => {
  try { execFileSync(cmd, args, { stdio: "ignore" }); return true } catch { return false }
}

/** Marker rules: every @step has an @end, no nesting, and the step names match across languages. */
function stepNames(file: string): string[] {
  const names: string[] = []
  let open = false
  for (const line of readFileSync(file, "utf8").split("\n")) {
    const step = line.match(/^\s*(?:#|\/\/)\s*@step\s+(\S+)\s*$/)
    if (step) {
      if (open) throw new Error(`${file}: @step ${step[1]} inside an open step`)
      open = true; names.push(step[1])
    } else if (/^\s*(?:#|\/\/)\s*@end\s*$/.test(line)) {
      if (!open) throw new Error(`${file}: @end without @step`)
      open = false
    }
  }
  if (open) throw new Error(`${file}: @step ${names.at(-1)} has no @end`)
  return names
}

async function runOne(code: string, set: string, lang: Lang, expect: string[]): Promise<string> {
  const { ext, cmds } = LANGS[lang]
  const file = `${set}.${ext}`
  const dir = mkdtempSync(path.join(tmpdir(), `listing-${set}-${lang}-`))
  const exec = async (cwd: string, [cmd, ...args]: string[]) =>
    (await run(cmd, args, { cwd, encoding: "utf8", timeout: 600_000, env: { ...process.env, GOFLAGS: "-mod=mod" } })).stdout
  try {
    copyFileSync(path.join(code, file), path.join(dir, file))
    let out = ""
    if (lang === "rust" && RUST_DEPS[set]) {
      // Rust with crates: a cargo project per set, reused between runs so builds are cached.
      const proj = path.join(tmpdir(), "learn-listings-rs", set)
      mkdirSync(path.join(proj, "src"), { recursive: true })
      writeFileSync(path.join(proj, "Cargo.toml"), `[package]\nname = "${set}rs"\nversion = "0.1.0"\nedition = "2021"\n\n[dependencies]\n${RUST_DEPS[set]}\n`)
      copyFileSync(path.join(dir, file), path.join(proj, "src/main.rs"))
      out = await exec(proj, ["cargo", "run", "-q"])
    } else if (lang === "rust") {
      await exec(dir, ["rustc", "-o", "prog", file])
      out = await exec(dir, ["./prog"])
    } else {
      for (const c of cmds(file)) out = await exec(dir, c)
    }
    const missing = expect.filter((s) => !out.includes(s))
    return missing.length ? `missing output: ${missing[0].slice(0, 60)}` : ""
  } catch (e) {
    return String((e as { stderr?: string }).stderr || e).slice(0, 600)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

// 1. marker checks (always, all languages)
let failed = false
const fail = (msg: string) => { console.log(`FAIL  ${msg}`); failed = true }
for (const { dir, set } of SETS) {
  const code = path.join(LESSONS, dir, "code")
  try {
    const names = (Object.keys(LANGS) as Lang[]).map((l) => stepNames(path.join(code, `${set}.${LANGS[l].ext}`)).sort().join(","))
    if (new Set(names).size !== 1) fail(`${set}: @step names differ between languages: ${names.join(" | ")}`)
  } catch (e) { fail(String(e)) }
}

// 2. run every language of every set, at most 4 at once
const available = Object.fromEntries((Object.keys(LANGS) as Lang[]).map((l) => [l, has(LANGS[l].tool)])) as Record<Lang, boolean>
const jobs = SETS.flatMap((s) => (Object.keys(LANGS) as Lang[]).map((lang) => ({ ...s, lang })))
const outcome = new Map<string, "ok" | "fail" | "skip">()
let next = 0
await Promise.all(Array.from({ length: 4 }, async () => {
  while (next < jobs.length) {
    const { dir, set, lang, expect } = jobs[next++]
    const label = `${set} ${lang}`
    if (!available[lang]) {
      if (CI) fail(`${label} (${LANGS[lang].tool[0]} not installed)`)
      else console.log(`skip  ${label} (${LANGS[lang].tool[0]} not installed)`)
      outcome.set(label, CI ? "fail" : "skip")
      continue
    }
    const err = await runOne(path.join(LESSONS, dir, "code"), set, lang, expect)
    if (err) fail(`${label}\n${err}`)
    else console.log(`ok    ${label}`)
    outcome.set(label, err ? "fail" : "ok")
  }
}))

// 3. record the flags, keeping the old value for skipped listings. CI never rewrites files.
if (!CI) {
  for (const { dir, set } of SETS) {
    const file = path.join(LESSONS, dir, "code", `${set}.verified.json`)
    let old: Record<string, boolean> = {}
    try { old = JSON.parse(readFileSync(file, "utf8")) } catch {}
    const flags = Object.fromEntries((Object.keys(LANGS) as Lang[]).map((l) => {
      const o = outcome.get(`${set} ${l}`)
      return [l, o === "skip" ? (old[l] ?? false) : o === "ok"]
    }))
    writeFileSync(file, JSON.stringify(flags) + "\n")
  }
}
process.exit(failed ? 1 : 0)
