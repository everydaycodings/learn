// Registry of lessons that have real content. Entries not listed here keep the "being written" placeholder.
import type { LessonDef } from "@/lib/lesson-types"
import { meta as aesMeta } from "@/content/lessons/computer-science/cryptography/symmetric/aes-rounds/meta"
import { meta as modesMeta } from "@/content/lessons/computer-science/cryptography/symmetric/block-modes/meta"
import { meta as chachaMeta } from "@/content/lessons/computer-science/cryptography/symmetric/chacha20/meta"
import { meta as sha256Meta } from "@/content/lessons/computer-science/cryptography/hashing/sha256-steps/meta"
import { meta as passwordMeta } from "@/content/lessons/computer-science/cryptography/hashing/password-hashing/meta"
import { meta as hmacMeta } from "@/content/lessons/computer-science/cryptography/message-auth/hmac/meta"
import { meta as rsaMeta } from "@/content/lessons/computer-science/cryptography/public-key/rsa-by-hand/meta"
import { meta as dhMeta } from "@/content/lessons/computer-science/cryptography/public-key/diffie-hellman/meta"
import { meta as eccMeta } from "@/content/lessons/computer-science/cryptography/public-key/elliptic-curves/meta"
import { meta as signaturesMeta } from "@/content/lessons/computer-science/cryptography/signatures/digital-signatures/meta"
import { meta as certsMeta } from "@/content/lessons/computer-science/cryptography/signatures/certificates/meta"
import { meta as randomMeta } from "@/content/lessons/computer-science/cryptography/keys/secure-random/meta"
import { meta as kdfMeta } from "@/content/lessons/computer-science/cryptography/keys/key-derivation/meta"
import { meta as latticeMeta } from "@/content/lessons/computer-science/cryptography/post-quantum/lattice-keys/meta"
import { meta as basicsMeta } from "@/content/lessons/computer-science/cryptography/foundations/encode-hash-encrypt/meta"
import { meta as enigmaMeta } from "@/content/lessons/computer-science/cryptography/foundations/enigma/meta"
import { meta as tlsMeta } from "@/content/lessons/computer-science/cryptography/protocols/tls13/meta"
import { meta as chainMeta } from "@/content/lessons/computer-science/cryptography/protocols/blockchain/meta"
import { meta as qkdMeta } from "@/content/lessons/computer-science/cryptography/post-quantum/quantum-key-distribution/meta"
import { meta as classicalMeta } from "@/content/lessons/computer-science/cryptography/foundations/classical-ciphers/meta"
import { meta as otpMeta } from "@/content/lessons/computer-science/cryptography/foundations/one-time-pad/meta"
import { meta as saltMeta } from "@/content/lessons/computer-science/cryptography/hashing/salting/meta"
import { meta as sha3Meta } from "@/content/lessons/computer-science/cryptography/hashing/sha3-sponge/meta"
import { meta as merkleMeta } from "@/content/lessons/computer-science/cryptography/hashing/merkle-trees/meta"
import { meta as aeadMeta } from "@/content/lessons/computer-science/cryptography/message-auth/authenticated-encryption/meta"
import { meta as hybridMeta } from "@/content/lessons/computer-science/cryptography/public-key/hybrid-encryption/meta"
import { meta as keymgmtMeta } from "@/content/lessons/computer-science/cryptography/keys/key-management/meta"
import { meta as jwtMeta } from "@/content/lessons/computer-science/cryptography/protocols/tokens-and-jwt/meta"
import { meta as passkeysMeta } from "@/content/lessons/computer-science/cryptography/protocols/passkeys/meta"
import { meta as ratchetMeta } from "@/content/lessons/computer-science/cryptography/protocols/double-ratchet/meta"
import { meta as oracleMeta } from "@/content/lessons/computer-science/cryptography/attacks/padding-oracle/meta"
import { meta as timingMeta } from "@/content/lessons/computer-science/cryptography/attacks/timing-attacks/meta"
import { meta as shamirMeta } from "@/content/lessons/computer-science/cryptography/advanced/secret-sharing/meta"
import { meta as zkMeta } from "@/content/lessons/computer-science/cryptography/advanced/zero-knowledge/meta"
import { meta as homoMeta } from "@/content/lessons/computer-science/cryptography/advanced/homomorphic-encryption/meta"
import { meta as hashsigMeta } from "@/content/lessons/computer-science/cryptography/post-quantum/hash-signatures/meta"
import { meta as stegoMeta } from "@/content/lessons/computer-science/cryptography/hidden/steganography/meta"
import { meta as detectMeta } from "@/content/lessons/computer-science/cryptography/hidden/steganalysis/meta"
import { meta as watermarkMeta } from "@/content/lessons/computer-science/cryptography/hidden/watermarks/meta"
import { meta as authnMeta } from "@/content/lessons/computer-science/authentication/auth-basics/what-is-authentication/meta"
import { meta as loginMeta } from "@/content/lessons/computer-science/authentication/passwords/password-login/meta"
import { meta as sessionMeta } from "@/content/lessons/computer-science/authentication/sessions/sessions-and-cookies/meta"
import { meta as totpMeta } from "@/content/lessons/computer-science/authentication/multi-factor/totp/meta"
import { meta as breachMeta } from "@/content/lessons/computer-science/authentication/passwords/breached-passwords/meta"
import { meta as csrfMeta } from "@/content/lessons/computer-science/authentication/sessions/csrf/meta"
import { meta as rememberMeta } from "@/content/lessons/computer-science/authentication/sessions/remember-me/meta"
import { meta as pushMeta } from "@/content/lessons/computer-science/authentication/multi-factor/sms-and-push/meta"
import { meta as bearerMeta } from "@/content/lessons/computer-science/authentication/tokens/bearer-tokens/meta"
import { meta as apikeyMeta } from "@/content/lessons/computer-science/authentication/tokens/api-keys/meta"
import { meta as oauthMeta } from "@/content/lessons/computer-science/authentication/delegated/oauth2/meta"
import { meta as oidcMeta } from "@/content/lessons/computer-science/authentication/delegated/openid-connect/meta"
import { meta as authplanMeta } from "@/content/lessons/computer-science/authentication/end-to-end/auth-design/meta"
import { meta as authbuildMeta } from "@/content/lessons/computer-science/authentication/end-to-end/auth-build/meta"
import { meta as authprodMeta } from "@/content/lessons/computer-science/authentication/end-to-end/auth-production/meta"
import { meta as httpauthMeta } from "@/content/lessons/computer-science/authentication/auth-basics/http-auth/meta"
import { meta as magicMeta } from "@/content/lessons/computer-science/authentication/passwordless/magic-links/meta"
import { meta as passkeyappMeta } from "@/content/lessons/computer-science/authentication/passwordless/passkeys-in-practice/meta"
import { meta as samlMeta } from "@/content/lessons/computer-science/authentication/sso/saml/meta"
import { meta as drmintroMeta } from "@/content/lessons/computer-science/drm/drm-basics/what-is-drm/meta"
import { meta as fmp4Meta } from "@/content/lessons/computer-science/drm/adaptive-streaming/fragmented-mp4/meta"
import { meta as manifestMeta } from "@/content/lessons/computer-science/drm/adaptive-streaming/manifests/meta"
import { meta as cencboxMeta } from "@/content/lessons/computer-science/drm/cenc/cenc-boxes/meta"
import { meta as cbcsMeta } from "@/content/lessons/computer-science/drm/cenc/cbcs-vs-cenc/meta"
import { meta as emeapiMeta } from "@/content/lessons/computer-science/drm/license-flow/eme-api/meta"
import { meta as licfetchMeta } from "@/content/lessons/computer-science/drm/license-flow/widevine-license/meta"
import { meta as licserverMeta } from "@/content/lessons/computer-science/drm/license-flow/license-servers/meta"
import { meta as seclevelMeta } from "@/content/lessons/computer-science/drm/device-trust/security-levels/meta"
import { meta as drmsysMeta } from "@/content/lessons/computer-science/drm/device-trust/drm-systems/meta"
import { meta as fwmarkMeta } from "@/content/lessons/computer-science/drm/beyond-encryption/forensic-watermarking/meta"
import { meta as drmlimitMeta } from "@/content/lessons/computer-science/drm/beyond-encryption/drm-limits/meta"
import { meta as protectMeta } from "@/content/lessons/computer-science/drm/drm-pipeline/protect-a-video/meta"
import { Nutshell } from "@/components/lesson/aes/nutshell"
import { ModesHero } from "@/components/lesson/modes/hero"
import { ChachaHero } from "@/components/lesson/chacha/hero"
import { Sha256Hero } from "@/components/lesson/sha256/hero"
import { PasswordHero } from "@/components/lesson/password/hero"
import { HmacHero } from "@/components/lesson/hmac/hero"
import { RsaHero } from "@/components/lesson/rsa/hero"
import { DhHero } from "@/components/lesson/dh/hero"
import { EccHero } from "@/components/lesson/ecc/hero"
import { SignaturesHero } from "@/components/lesson/signatures/hero"
import { CertsHero } from "@/components/lesson/certs/hero"
import { RandomHero } from "@/components/lesson/random/hero"
import { KdfHero } from "@/components/lesson/kdf/hero"
import { LatticeHero } from "@/components/lesson/lattice/hero"
import { BasicsHero } from "@/components/lesson/basics/hero"
import { EnigmaHero } from "@/components/lesson/enigma/hero"
import { TlsHero } from "@/components/lesson/tls/hero"
import { ChainHero } from "@/components/lesson/chain/hero"
import { QkdHero } from "@/components/lesson/qkd/hero"
import { ClassicalHero } from "@/components/lesson/classical/hero"
import { OtpHero } from "@/components/lesson/otp/hero"
import { SaltHero } from "@/components/lesson/salt/hero"
import { Sha3Hero } from "@/components/lesson/sha3/hero"
import { MerkleHero } from "@/components/lesson/merkle/hero"
import { AeadHero } from "@/components/lesson/aead/hero"
import { HybridHero } from "@/components/lesson/hybrid/hero"
import { KeymgmtHero } from "@/components/lesson/keymgmt/hero"
import { JwtHero } from "@/components/lesson/jwt/hero"
import { PasskeysHero } from "@/components/lesson/passkeys/hero"
import { RatchetHero } from "@/components/lesson/ratchet/hero"
import { OracleHero } from "@/components/lesson/oracle/hero"
import { TimingHero } from "@/components/lesson/timing/hero"
import { ShamirHero } from "@/components/lesson/shamir/hero"
import { ZkHero } from "@/components/lesson/zk/hero"
import { HomoHero } from "@/components/lesson/homo/hero"
import { HashsigHero } from "@/components/lesson/hashsig/hero"
import { StegoHero } from "@/components/lesson/stego/hero"
import { DetectHero } from "@/components/lesson/detect/hero"
import { WatermarkHero } from "@/components/lesson/watermark/hero"
import { AuthnHero } from "@/components/lesson/authn/hero"
import { LoginHero } from "@/components/lesson/login/hero"
import { SessionHero } from "@/components/lesson/session/hero"
import { TotpHero } from "@/components/lesson/totp/hero"
import { BreachHero } from "@/components/lesson/breach/hero"
import { CsrfHero } from "@/components/lesson/csrf/hero"
import { RememberHero } from "@/components/lesson/remember/hero"
import { PushHero } from "@/components/lesson/push/hero"
import { BearerHero } from "@/components/lesson/bearer/hero"
import { ApikeyHero } from "@/components/lesson/apikey/hero"
import { OauthHero } from "@/components/lesson/oauth/hero"
import { OidcHero } from "@/components/lesson/oidc/hero"
import { AuthplanHero } from "@/components/lesson/authplan/hero"
import { AuthbuildHero } from "@/components/lesson/authbuild/hero"
import { AuthprodHero } from "@/components/lesson/authprod/hero"
import { HttpauthHero } from "@/components/lesson/httpauth/hero"
import { MagicHero } from "@/components/lesson/magic/hero"
import { PasskeyappHero } from "@/components/lesson/passkeyapp/hero"
import { SamlHero } from "@/components/lesson/saml/hero"
import { DrmintroHero } from "@/components/lesson/drmintro/hero"
import { Fmp4Hero } from "@/components/lesson/fmp4/hero"
import { ManifestHero } from "@/components/lesson/manifest/hero"
import { CencboxHero } from "@/components/lesson/cencbox/hero"
import { CbcsHero } from "@/components/lesson/cbcs/hero"
import { EmeapiHero } from "@/components/lesson/emeapi/hero"
import { LicfetchHero } from "@/components/lesson/licfetch/hero"
import { LicserverHero } from "@/components/lesson/licserver/hero"
import { SeclevelHero } from "@/components/lesson/seclevel/hero"
import { DrmsysHero } from "@/components/lesson/drmsys/hero"
import { FwmarkHero } from "@/components/lesson/fwmark/hero"
import { DrmlimitHero } from "@/components/lesson/drmlimit/hero"
import { ProtectHero } from "@/components/lesson/protect/hero"

export type { LessonDef }

export const lessonRegistry: Record<string, LessonDef> = {
  "computer-science/cryptography/symmetric/aes-rounds": {
    dir: "content/lessons/computer-science/cryptography/symmetric/aes-rounds",
    meta: aesMeta,
    Hero: Nutshell,
    load: () => import("@/content/lessons/computer-science/cryptography/symmetric/aes-rounds/lesson.mdx"),
  },
  "computer-science/cryptography/symmetric/block-modes": {
    dir: "content/lessons/computer-science/cryptography/symmetric/block-modes",
    meta: modesMeta,
    Hero: ModesHero,
    load: () => import("@/content/lessons/computer-science/cryptography/symmetric/block-modes/lesson.mdx"),
  },
  "computer-science/cryptography/symmetric/chacha20": {
    dir: "content/lessons/computer-science/cryptography/symmetric/chacha20",
    meta: chachaMeta,
    Hero: ChachaHero,
    load: () => import("@/content/lessons/computer-science/cryptography/symmetric/chacha20/lesson.mdx"),
  },
  "computer-science/cryptography/hashing/sha256-steps": {
    dir: "content/lessons/computer-science/cryptography/hashing/sha256-steps",
    meta: sha256Meta,
    Hero: Sha256Hero,
    load: () => import("@/content/lessons/computer-science/cryptography/hashing/sha256-steps/lesson.mdx"),
  },
  "computer-science/cryptography/hashing/password-hashing": {
    dir: "content/lessons/computer-science/cryptography/hashing/password-hashing",
    meta: passwordMeta,
    Hero: PasswordHero,
    load: () => import("@/content/lessons/computer-science/cryptography/hashing/password-hashing/lesson.mdx"),
  },
  "computer-science/cryptography/message-auth/hmac": {
    dir: "content/lessons/computer-science/cryptography/message-auth/hmac",
    meta: hmacMeta,
    Hero: HmacHero,
    load: () => import("@/content/lessons/computer-science/cryptography/message-auth/hmac/lesson.mdx"),
  },
  "computer-science/cryptography/public-key/rsa-by-hand": {
    dir: "content/lessons/computer-science/cryptography/public-key/rsa-by-hand",
    meta: rsaMeta,
    Hero: RsaHero,
    load: () => import("@/content/lessons/computer-science/cryptography/public-key/rsa-by-hand/lesson.mdx"),
  },
  "computer-science/cryptography/public-key/diffie-hellman": {
    dir: "content/lessons/computer-science/cryptography/public-key/diffie-hellman",
    meta: dhMeta,
    Hero: DhHero,
    load: () => import("@/content/lessons/computer-science/cryptography/public-key/diffie-hellman/lesson.mdx"),
  },
  "computer-science/cryptography/public-key/elliptic-curves": {
    dir: "content/lessons/computer-science/cryptography/public-key/elliptic-curves",
    meta: eccMeta,
    Hero: EccHero,
    load: () => import("@/content/lessons/computer-science/cryptography/public-key/elliptic-curves/lesson.mdx"),
  },
  "computer-science/cryptography/signatures/digital-signatures": {
    dir: "content/lessons/computer-science/cryptography/signatures/digital-signatures",
    meta: signaturesMeta,
    Hero: SignaturesHero,
    load: () => import("@/content/lessons/computer-science/cryptography/signatures/digital-signatures/lesson.mdx"),
  },
  "computer-science/cryptography/signatures/certificates": {
    dir: "content/lessons/computer-science/cryptography/signatures/certificates",
    meta: certsMeta,
    Hero: CertsHero,
    load: () => import("@/content/lessons/computer-science/cryptography/signatures/certificates/lesson.mdx"),
  },
  "computer-science/cryptography/keys/secure-random": {
    dir: "content/lessons/computer-science/cryptography/keys/secure-random",
    meta: randomMeta,
    Hero: RandomHero,
    load: () => import("@/content/lessons/computer-science/cryptography/keys/secure-random/lesson.mdx"),
  },
  "computer-science/cryptography/keys/key-derivation": {
    dir: "content/lessons/computer-science/cryptography/keys/key-derivation",
    meta: kdfMeta,
    Hero: KdfHero,
    load: () => import("@/content/lessons/computer-science/cryptography/keys/key-derivation/lesson.mdx"),
  },
  "computer-science/cryptography/post-quantum/lattice-keys": {
    dir: "content/lessons/computer-science/cryptography/post-quantum/lattice-keys",
    meta: latticeMeta,
    Hero: LatticeHero,
    load: () => import("@/content/lessons/computer-science/cryptography/post-quantum/lattice-keys/lesson.mdx"),
  },
  "computer-science/cryptography/foundations/encode-hash-encrypt": {
    dir: "content/lessons/computer-science/cryptography/foundations/encode-hash-encrypt",
    meta: basicsMeta,
    Hero: BasicsHero,
    load: () => import("@/content/lessons/computer-science/cryptography/foundations/encode-hash-encrypt/lesson.mdx"),
  },
  "computer-science/cryptography/foundations/classical-ciphers": {
    dir: "content/lessons/computer-science/cryptography/foundations/classical-ciphers",
    meta: classicalMeta,
    Hero: ClassicalHero,
    load: () => import("@/content/lessons/computer-science/cryptography/foundations/classical-ciphers/lesson.mdx"),
  },
  "computer-science/cryptography/foundations/one-time-pad": {
    dir: "content/lessons/computer-science/cryptography/foundations/one-time-pad",
    meta: otpMeta,
    Hero: OtpHero,
    load: () => import("@/content/lessons/computer-science/cryptography/foundations/one-time-pad/lesson.mdx"),
  },
  "computer-science/cryptography/hashing/salting": {
    dir: "content/lessons/computer-science/cryptography/hashing/salting",
    meta: saltMeta,
    Hero: SaltHero,
    load: () => import("@/content/lessons/computer-science/cryptography/hashing/salting/lesson.mdx"),
  },
  "computer-science/cryptography/hashing/sha3-sponge": {
    dir: "content/lessons/computer-science/cryptography/hashing/sha3-sponge",
    meta: sha3Meta,
    Hero: Sha3Hero,
    load: () => import("@/content/lessons/computer-science/cryptography/hashing/sha3-sponge/lesson.mdx"),
  },
  "computer-science/cryptography/hashing/merkle-trees": {
    dir: "content/lessons/computer-science/cryptography/hashing/merkle-trees",
    meta: merkleMeta,
    Hero: MerkleHero,
    load: () => import("@/content/lessons/computer-science/cryptography/hashing/merkle-trees/lesson.mdx"),
  },
  "computer-science/cryptography/message-auth/authenticated-encryption": {
    dir: "content/lessons/computer-science/cryptography/message-auth/authenticated-encryption",
    meta: aeadMeta,
    Hero: AeadHero,
    load: () => import("@/content/lessons/computer-science/cryptography/message-auth/authenticated-encryption/lesson.mdx"),
  },
  "computer-science/cryptography/public-key/hybrid-encryption": {
    dir: "content/lessons/computer-science/cryptography/public-key/hybrid-encryption",
    meta: hybridMeta,
    Hero: HybridHero,
    load: () => import("@/content/lessons/computer-science/cryptography/public-key/hybrid-encryption/lesson.mdx"),
  },
  "computer-science/cryptography/keys/key-management": {
    dir: "content/lessons/computer-science/cryptography/keys/key-management",
    meta: keymgmtMeta,
    Hero: KeymgmtHero,
    load: () => import("@/content/lessons/computer-science/cryptography/keys/key-management/lesson.mdx"),
  },
  "computer-science/cryptography/protocols/tokens-and-jwt": {
    dir: "content/lessons/computer-science/cryptography/protocols/tokens-and-jwt",
    meta: jwtMeta,
    Hero: JwtHero,
    load: () => import("@/content/lessons/computer-science/cryptography/protocols/tokens-and-jwt/lesson.mdx"),
  },
  "computer-science/cryptography/protocols/passkeys": {
    dir: "content/lessons/computer-science/cryptography/protocols/passkeys",
    meta: passkeysMeta,
    Hero: PasskeysHero,
    load: () => import("@/content/lessons/computer-science/cryptography/protocols/passkeys/lesson.mdx"),
  },
  "computer-science/cryptography/protocols/double-ratchet": {
    dir: "content/lessons/computer-science/cryptography/protocols/double-ratchet",
    meta: ratchetMeta,
    Hero: RatchetHero,
    load: () => import("@/content/lessons/computer-science/cryptography/protocols/double-ratchet/lesson.mdx"),
  },
  "computer-science/cryptography/foundations/enigma": {
    dir: "content/lessons/computer-science/cryptography/foundations/enigma",
    meta: enigmaMeta,
    Hero: EnigmaHero,
    load: () => import("@/content/lessons/computer-science/cryptography/foundations/enigma/lesson.mdx"),
  },
  "computer-science/cryptography/protocols/tls13": {
    dir: "content/lessons/computer-science/cryptography/protocols/tls13",
    meta: tlsMeta,
    Hero: TlsHero,
    load: () => import("@/content/lessons/computer-science/cryptography/protocols/tls13/lesson.mdx"),
  },
  "computer-science/cryptography/protocols/blockchain": {
    dir: "content/lessons/computer-science/cryptography/protocols/blockchain",
    meta: chainMeta,
    Hero: ChainHero,
    load: () => import("@/content/lessons/computer-science/cryptography/protocols/blockchain/lesson.mdx"),
  },
  "computer-science/cryptography/post-quantum/quantum-key-distribution": {
    dir: "content/lessons/computer-science/cryptography/post-quantum/quantum-key-distribution",
    meta: qkdMeta,
    Hero: QkdHero,
    load: () => import("@/content/lessons/computer-science/cryptography/post-quantum/quantum-key-distribution/lesson.mdx"),
  },
  "computer-science/cryptography/attacks/padding-oracle": {
    dir: "content/lessons/computer-science/cryptography/attacks/padding-oracle",
    meta: oracleMeta,
    Hero: OracleHero,
    load: () => import("@/content/lessons/computer-science/cryptography/attacks/padding-oracle/lesson.mdx"),
  },
  "computer-science/cryptography/attacks/timing-attacks": {
    dir: "content/lessons/computer-science/cryptography/attacks/timing-attacks",
    meta: timingMeta,
    Hero: TimingHero,
    load: () => import("@/content/lessons/computer-science/cryptography/attacks/timing-attacks/lesson.mdx"),
  },
  "computer-science/cryptography/advanced/secret-sharing": {
    dir: "content/lessons/computer-science/cryptography/advanced/secret-sharing",
    meta: shamirMeta,
    Hero: ShamirHero,
    load: () => import("@/content/lessons/computer-science/cryptography/advanced/secret-sharing/lesson.mdx"),
  },
  "computer-science/cryptography/advanced/zero-knowledge": {
    dir: "content/lessons/computer-science/cryptography/advanced/zero-knowledge",
    meta: zkMeta,
    Hero: ZkHero,
    load: () => import("@/content/lessons/computer-science/cryptography/advanced/zero-knowledge/lesson.mdx"),
  },
  "computer-science/cryptography/advanced/homomorphic-encryption": {
    dir: "content/lessons/computer-science/cryptography/advanced/homomorphic-encryption",
    meta: homoMeta,
    Hero: HomoHero,
    load: () => import("@/content/lessons/computer-science/cryptography/advanced/homomorphic-encryption/lesson.mdx"),
  },
  "computer-science/cryptography/post-quantum/hash-signatures": {
    dir: "content/lessons/computer-science/cryptography/post-quantum/hash-signatures",
    meta: hashsigMeta,
    Hero: HashsigHero,
    load: () => import("@/content/lessons/computer-science/cryptography/post-quantum/hash-signatures/lesson.mdx"),
  },
  "computer-science/cryptography/hidden/steganography": {
    dir: "content/lessons/computer-science/cryptography/hidden/steganography",
    meta: stegoMeta,
    Hero: StegoHero,
    load: () => import("@/content/lessons/computer-science/cryptography/hidden/steganography/lesson.mdx"),
  },
  "computer-science/cryptography/hidden/steganalysis": {
    dir: "content/lessons/computer-science/cryptography/hidden/steganalysis",
    meta: detectMeta,
    Hero: DetectHero,
    load: () => import("@/content/lessons/computer-science/cryptography/hidden/steganalysis/lesson.mdx"),
  },
  "computer-science/cryptography/hidden/watermarks": {
    dir: "content/lessons/computer-science/cryptography/hidden/watermarks",
    meta: watermarkMeta,
    Hero: WatermarkHero,
    load: () => import("@/content/lessons/computer-science/cryptography/hidden/watermarks/lesson.mdx"),
  },
  "computer-science/authentication/auth-basics/what-is-authentication": {
    dir: "content/lessons/computer-science/authentication/auth-basics/what-is-authentication",
    meta: authnMeta,
    Hero: AuthnHero,
    load: () => import("@/content/lessons/computer-science/authentication/auth-basics/what-is-authentication/lesson.mdx"),
  },
  "computer-science/authentication/passwords/password-login": {
    dir: "content/lessons/computer-science/authentication/passwords/password-login",
    meta: loginMeta,
    Hero: LoginHero,
    load: () => import("@/content/lessons/computer-science/authentication/passwords/password-login/lesson.mdx"),
  },
  "computer-science/authentication/sessions/sessions-and-cookies": {
    dir: "content/lessons/computer-science/authentication/sessions/sessions-and-cookies",
    meta: sessionMeta,
    Hero: SessionHero,
    load: () => import("@/content/lessons/computer-science/authentication/sessions/sessions-and-cookies/lesson.mdx"),
  },
  "computer-science/authentication/multi-factor/totp": {
    dir: "content/lessons/computer-science/authentication/multi-factor/totp",
    meta: totpMeta,
    Hero: TotpHero,
    load: () => import("@/content/lessons/computer-science/authentication/multi-factor/totp/lesson.mdx"),
  },
  "computer-science/authentication/passwords/breached-passwords": {
    dir: "content/lessons/computer-science/authentication/passwords/breached-passwords",
    meta: breachMeta,
    Hero: BreachHero,
    load: () => import("@/content/lessons/computer-science/authentication/passwords/breached-passwords/lesson.mdx"),
  },
  "computer-science/authentication/sessions/csrf": {
    dir: "content/lessons/computer-science/authentication/sessions/csrf",
    meta: csrfMeta,
    Hero: CsrfHero,
    load: () => import("@/content/lessons/computer-science/authentication/sessions/csrf/lesson.mdx"),
  },
  "computer-science/authentication/sessions/remember-me": {
    dir: "content/lessons/computer-science/authentication/sessions/remember-me",
    meta: rememberMeta,
    Hero: RememberHero,
    load: () => import("@/content/lessons/computer-science/authentication/sessions/remember-me/lesson.mdx"),
  },
  "computer-science/authentication/multi-factor/sms-and-push": {
    dir: "content/lessons/computer-science/authentication/multi-factor/sms-and-push",
    meta: pushMeta,
    Hero: PushHero,
    load: () => import("@/content/lessons/computer-science/authentication/multi-factor/sms-and-push/lesson.mdx"),
  },
  "computer-science/authentication/tokens/bearer-tokens": {
    dir: "content/lessons/computer-science/authentication/tokens/bearer-tokens",
    meta: bearerMeta,
    Hero: BearerHero,
    load: () => import("@/content/lessons/computer-science/authentication/tokens/bearer-tokens/lesson.mdx"),
  },
  "computer-science/authentication/tokens/api-keys": {
    dir: "content/lessons/computer-science/authentication/tokens/api-keys",
    meta: apikeyMeta,
    Hero: ApikeyHero,
    load: () => import("@/content/lessons/computer-science/authentication/tokens/api-keys/lesson.mdx"),
  },
  "computer-science/authentication/delegated/oauth2": {
    dir: "content/lessons/computer-science/authentication/delegated/oauth2",
    meta: oauthMeta,
    Hero: OauthHero,
    load: () => import("@/content/lessons/computer-science/authentication/delegated/oauth2/lesson.mdx"),
  },
  "computer-science/authentication/delegated/openid-connect": {
    dir: "content/lessons/computer-science/authentication/delegated/openid-connect",
    meta: oidcMeta,
    Hero: OidcHero,
    load: () => import("@/content/lessons/computer-science/authentication/delegated/openid-connect/lesson.mdx"),
  },
  "computer-science/authentication/end-to-end/auth-design": {
    dir: "content/lessons/computer-science/authentication/end-to-end/auth-design",
    meta: authplanMeta,
    Hero: AuthplanHero,
    load: () => import("@/content/lessons/computer-science/authentication/end-to-end/auth-design/lesson.mdx"),
  },
  "computer-science/authentication/end-to-end/auth-build": {
    dir: "content/lessons/computer-science/authentication/end-to-end/auth-build",
    meta: authbuildMeta,
    Hero: AuthbuildHero,
    load: () => import("@/content/lessons/computer-science/authentication/end-to-end/auth-build/lesson.mdx"),
  },
  "computer-science/authentication/end-to-end/auth-production": {
    dir: "content/lessons/computer-science/authentication/end-to-end/auth-production",
    meta: authprodMeta,
    Hero: AuthprodHero,
    load: () => import("@/content/lessons/computer-science/authentication/end-to-end/auth-production/lesson.mdx"),
  },
  "computer-science/authentication/auth-basics/http-auth": {
    dir: "content/lessons/computer-science/authentication/auth-basics/http-auth",
    meta: httpauthMeta,
    Hero: HttpauthHero,
    load: () => import("@/content/lessons/computer-science/authentication/auth-basics/http-auth/lesson.mdx"),
  },
  "computer-science/authentication/passwordless/magic-links": {
    dir: "content/lessons/computer-science/authentication/passwordless/magic-links",
    meta: magicMeta,
    Hero: MagicHero,
    load: () => import("@/content/lessons/computer-science/authentication/passwordless/magic-links/lesson.mdx"),
  },
  "computer-science/authentication/passwordless/passkeys-in-practice": {
    dir: "content/lessons/computer-science/authentication/passwordless/passkeys-in-practice",
    meta: passkeyappMeta,
    Hero: PasskeyappHero,
    load: () => import("@/content/lessons/computer-science/authentication/passwordless/passkeys-in-practice/lesson.mdx"),
  },
  "computer-science/authentication/sso/saml": {
    dir: "content/lessons/computer-science/authentication/sso/saml",
    meta: samlMeta,
    Hero: SamlHero,
    load: () => import("@/content/lessons/computer-science/authentication/sso/saml/lesson.mdx"),
  },
  "computer-science/drm/drm-basics/what-is-drm": {
    dir: "content/lessons/computer-science/drm/drm-basics/what-is-drm",
    meta: drmintroMeta,
    Hero: DrmintroHero,
    load: () => import("@/content/lessons/computer-science/drm/drm-basics/what-is-drm/lesson.mdx"),
  },
  "computer-science/drm/adaptive-streaming/fragmented-mp4": {
    dir: "content/lessons/computer-science/drm/adaptive-streaming/fragmented-mp4",
    meta: fmp4Meta,
    Hero: Fmp4Hero,
    load: () => import("@/content/lessons/computer-science/drm/adaptive-streaming/fragmented-mp4/lesson.mdx"),
  },
  "computer-science/drm/adaptive-streaming/manifests": {
    dir: "content/lessons/computer-science/drm/adaptive-streaming/manifests",
    meta: manifestMeta,
    Hero: ManifestHero,
    load: () => import("@/content/lessons/computer-science/drm/adaptive-streaming/manifests/lesson.mdx"),
  },
  "computer-science/drm/cenc/cenc-boxes": {
    dir: "content/lessons/computer-science/drm/cenc/cenc-boxes",
    meta: cencboxMeta,
    Hero: CencboxHero,
    load: () => import("@/content/lessons/computer-science/drm/cenc/cenc-boxes/lesson.mdx"),
  },
  "computer-science/drm/cenc/cbcs-vs-cenc": {
    dir: "content/lessons/computer-science/drm/cenc/cbcs-vs-cenc",
    meta: cbcsMeta,
    Hero: CbcsHero,
    load: () => import("@/content/lessons/computer-science/drm/cenc/cbcs-vs-cenc/lesson.mdx"),
  },
  "computer-science/drm/license-flow/eme-api": {
    dir: "content/lessons/computer-science/drm/license-flow/eme-api",
    meta: emeapiMeta,
    Hero: EmeapiHero,
    load: () => import("@/content/lessons/computer-science/drm/license-flow/eme-api/lesson.mdx"),
  },
  "computer-science/drm/license-flow/widevine-license": {
    dir: "content/lessons/computer-science/drm/license-flow/widevine-license",
    meta: licfetchMeta,
    Hero: LicfetchHero,
    load: () => import("@/content/lessons/computer-science/drm/license-flow/widevine-license/lesson.mdx"),
  },
  "computer-science/drm/license-flow/license-servers": {
    dir: "content/lessons/computer-science/drm/license-flow/license-servers",
    meta: licserverMeta,
    Hero: LicserverHero,
    load: () => import("@/content/lessons/computer-science/drm/license-flow/license-servers/lesson.mdx"),
  },
  "computer-science/drm/device-trust/security-levels": {
    dir: "content/lessons/computer-science/drm/device-trust/security-levels",
    meta: seclevelMeta,
    Hero: SeclevelHero,
    load: () => import("@/content/lessons/computer-science/drm/device-trust/security-levels/lesson.mdx"),
  },
  "computer-science/drm/device-trust/drm-systems": {
    dir: "content/lessons/computer-science/drm/device-trust/drm-systems",
    meta: drmsysMeta,
    Hero: DrmsysHero,
    load: () => import("@/content/lessons/computer-science/drm/device-trust/drm-systems/lesson.mdx"),
  },
  "computer-science/drm/beyond-encryption/forensic-watermarking": {
    dir: "content/lessons/computer-science/drm/beyond-encryption/forensic-watermarking",
    meta: fwmarkMeta,
    Hero: FwmarkHero,
    load: () => import("@/content/lessons/computer-science/drm/beyond-encryption/forensic-watermarking/lesson.mdx"),
  },
  "computer-science/drm/beyond-encryption/drm-limits": {
    dir: "content/lessons/computer-science/drm/beyond-encryption/drm-limits",
    meta: drmlimitMeta,
    Hero: DrmlimitHero,
    load: () => import("@/content/lessons/computer-science/drm/beyond-encryption/drm-limits/lesson.mdx"),
  },
  "computer-science/drm/drm-pipeline/protect-a-video": {
    dir: "content/lessons/computer-science/drm/drm-pipeline/protect-a-video",
    meta: protectMeta,
    Hero: ProtectHero,
    load: () => import("@/content/lessons/computer-science/drm/drm-pipeline/protect-a-video/lesson.mdx"),
  },
}

/** Whether a registered lesson has content yet. A stub has neither levels nor code. */
export const writtenLesson = (id: string) => { const m = lessonRegistry[id]?.meta; return !!m && ((m.levels?.length ?? 0) > 0 || m.code.length > 0) }
