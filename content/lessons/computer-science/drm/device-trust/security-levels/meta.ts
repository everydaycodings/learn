import type { GlossaryEntry, LangId, LessonMeta, LevelMeta, Reference } from "@/lib/lesson-types"

const langs: LangId[] = ["python", "c", "rust", "go", "ts"]

const glossary: Record<string, GlossaryEntry> = {
  cdm: { term: "CDM", definition: "Content Decryption Module: the part of the device that holds the content key, decrypts the video and enforces the license's rules. The player and the page never see the key." },
  tee: { term: "Trusted execution environment (TEE)", definition: "A part of the processor and its software that runs apart from the normal operating system. The normal system can start it and talk to it, but cannot read its memory." },
  trustzone: { term: "TrustZone", definition: "Arm's design for a TEE. The chip keeps a secure world and a non-secure world apart in hardware, covering memory, devices and interrupts, and a secure monitor switches between them." },
  secureboot: { term: "Secure boot", definition: "A start-up where each stage checks the signature of the next stage before running it, beginning with code fixed in the chip. If a stage was changed, it does not run." },
  level: { term: "Security level", definition: "A label for how well a device protects keys and pictures. Widevine calls its levels L1, L2 and L3. PlayReady calls its levels SL150, SL2000 and SL3000." },
  securepath: { term: "Secure video path", definition: "The route decrypted video takes from the CDM to the screen when it never sits in memory the normal operating system can read." },
  hdcp: { term: "HDCP", definition: "High-bandwidth Digital Content Protection: a link protection for the cable between a device and a screen. The sender checks that the device at the other end of the cable is a legitimate display before it sends video. Versions are written 1.4, 2.2, 2.3." },
  robustness: { term: "Robustness string", definition: "Text a web page gives the browser's EME call to say how well the CDM must protect keys and video, such as HW_SECURE_ALL. The W3C does not define the values; each DRM vendor does." },
  certificate: { term: "Device certificate", definition: "A small signed record stored in a device at manufacture: its model, its ID, its level and its public key, signed by the DRM vendor. A server checks the signature to learn who is asking." },
  revocation: { term: "Revocation", definition: "Putting a device model, a company or a single device on a list the license server checks, so the server refuses new licenses to it. A license already issued keeps working until it ends." },
  oemcrypto: { term: "OEMCrypto", definition: "The library a chip maker supplies so that Widevine's CDM can use the chip's secure hardware. Google's access page says a Widevine L1 integration needs it from the chipset vendor." },
  opl: { term: "Output protection level", definition: "PlayReady's number for how well a screen output must be protected before the video may go there. Higher numbers need more." },
}

const references: Reference[] = [
  { title: "Microsoft Learn: Security Level (PlayReady)", href: "https://learn.microsoft.com/en-us/playready/overview/security-level", note: "Defines SL150, SL2000 and SL3000, says SL3000 uses a trusted execution environment, says the level is a property of the client certificate that the license server can check, and describes the MinimumSecurityLevel in every license." },
  { title: "Microsoft Learn: PlayReady Revocation", href: "https://learn.microsoft.com/en-us/playready/overview/revocation", note: "A revoked client is refused new licenses; servers download the revocation list; entries are certificate hashes of a revoked model or company; the DRM component also checks the list." },
  { title: "Android Developers: MediaDrm", href: "https://developer.android.com/reference/android/media/MediaDrm", note: "Names the five security levels (SW_SECURE_CRYPTO to HW_SECURE_ALL) and the HDCP levels the device can report, and says how a hardware-backed trusted execution environment is used." },
  { title: "Chrome for Developers: Media updates in Chrome 62", href: "https://developer.chrome.com/blog/media-updates-in-chrome-62/", note: "Says Widevine L1 does all content processing, cryptography and control inside the TEE, that all Android devices must support L3, and maps the robustness strings HW_SECURE_ALL to L1 and SW_SECURE_DECODE to L3." },
  { title: "Arm: TrustZone for Cortex-A", href: "https://www.arm.com/technologies/trustzone-for-cortex-a", note: "Describes hardware-separated secure and non-secure worlds, a secure monitor that switches between them, trusted boot and trusted OS forming a TEE, and DRM as a use." },
]

const levels: LevelMeta[] = [
  {
    id: "idea",
    title: "The idea",
    promise: "Say why where the CDM runs decides how much a service will trust a device.",
    minutes: 11,
    learned: [
      "A CDM in ordinary software shares memory with the owner's tools, so it can only slow a determined owner down.",
      "A trusted execution environment is a part of the chip the normal system cannot read, and a CDM inside it can hold keys and frames out of reach.",
      "Services give more keys to devices that prove they have it, and fewer to the rest.",
    ],
    review: [
      { id: "i1", question: "On a phone with a Widevine L1 CDM, where does the content key live while Lighthouse plays?", options: ["In the player's memory, where the app can read it.", "In the secure world of the chip, which the normal operating system cannot read.", "On the license server, which sends each frame."], answer: 1, why: "L1 means the key handling, decryption and decoding happen inside the TEE. The normal system passes encrypted bytes in and gets status out." },
      { id: "i2", question: "In the lab, a software laptop (L3) reports HDCP 2.3. Which tracks does it get?", options: ["sd only", "sd and hd", "sd, hd and uhd"], answer: 0, why: "In this toy service, hd and uhd need L1. Software cannot be trusted to report the cable, so a good cable report does not help an L3 device." },
      { id: "i3", question: "What does a software CDM (L3) rest on, compared with L1?", options: ["Hardware that the normal system cannot read.", "Making the code hard to read and tamper with, in memory the owner's tools can reach.", "A second key held by the screen."], answer: 1, why: "L3 has no TEE. It is protected by obscurity and checks inside ordinary memory, which raises the effort but gives no hardware wall." },
    ],
  },
  {
    id: "how",
    title: "How it works",
    promise: "Follow a frame from the license to the screen, and say where a server learns the level.",
    minutes: 13,
    learned: [
      "TrustZone keeps a secure world and a normal world apart in hardware, and secure boot checks each stage before it runs.",
      "Widevine has L1, L2 and L3. PlayReady has SL150, SL2000 and SL3000. SL3000 and L1 need a TEE.",
      "Decrypted frames in an L1 device stay in secure memory, and HDCP protects the last cable.",
      "The server reads the level from the vendor-signed certificate, never from a field the page sets, and can revoke a model or one device.",
    ],
    review: [
      { id: "h1", question: "What does secure boot guarantee about the secure world?", options: ["Each stage checks the signature of the next stage before running it, starting with code fixed in the chip.", "The secure world is encrypted with the viewer's password.", "The normal operating system starts first and then starts the secure world."], answer: 0, why: "The chain starts at a root of trust that cannot be changed. A stage that was altered fails its check and is not run, so the TEE's code is the code that was signed." },
      { id: "h2", question: "Where does the license server read a device's level from?", options: ["A level field in the request that the page sets.", "The device certificate, after checking the vendor's signature.", "The browser's user-agent text."], answer: 1, why: "Anything the page sets can be set by the owner of the device. The certificate was signed by the vendor, so the server can trust what it says." },
      { id: "h3", question: "How do PlayReady SL2000 and SL3000 differ, according to Microsoft?", options: ["SL2000 protects secrets through software or hardware means. SL3000 uses a TEE of the processor and is for devices only.", "SL2000 is for test devices only and SL3000 is for apps.", "They differ only in the video codec."], answer: 0, why: "Microsoft lists SL150 as for development and test, SL2000 as software or hardware means, and SL3000 as hardware means using a TEE of the processor." },
      { id: "h4", question: "Why can a license server not rely on a software CDM's report of the HDCP version for 4K?", options: ["Because HDCP does not exist in software.", "Because the owner controls the software and could make it report anything.", "Because software cannot read the cable."], answer: 1, why: "A report is only as honest as the code that makes it. Inside a TEE, the report comes from code the owner cannot change, which is why the toy asks for L1 first." },
    ],
  },
  {
    id: "build",
    title: "Build it",
    promise: "Write the server that reads a level from a signed certificate and decides per key and per cable.",
    minutes: 14,
    learned: [
      "A certificate holds model, device ID, level and public key under the vendor's signature, 113 bytes in all.",
      "A signed request carries a key ID, the cable the CDM reports and the certificate, 194 bytes in all.",
      "The server checks the vendor signature, then the device signature, then revocation, then every value, then decides.",
    ],
    review: [
      { id: "b1", question: "In the listing, one character of a laptop's certificate is changed from 3 to 1. What does the server answer?", options: ["It grants uhd, since the level now says L1.", "refused: certificate not signed by the vendor", "It grants sd, ignoring the change."], answer: 1, why: "The level character is part of the 49 bytes the vendor signed. Changing it makes the vendor's signature fail, and the server stops at that check." },
      { id: "b2", question: "bobtv-02 is revoked by device ID. Bob's other TV, bobtv-01, has the same model. What happens to it?", options: ["It is refused too, since the model is the same.", "It still gets keys: only the one device is on the list.", "It gets sd only."], answer: 1, why: "A device entry refuses one device. To refuse every device of a model, the model goes on the model list." },
      { id: "b3", question: "The server function takes a second argument, the page's claim such as level=L1. What does it do with it?", options: ["It reads it first, as a hint.", "It compares it with the certificate.", "It never reads it."], answer: 2, why: "Reading it at all invites a mistake. The level comes only from the certificate that passed the vendor check." },
      { id: "b4", question: "A device signs a request that says HDCP value 9. What happens?", options: ["The server treats 9 as the highest version.", "refused: unknown HDCP value", "The server treats 9 as none."], answer: 1, why: "Signed does not mean sensible. Values outside 0 to 3 are refused, so a bug or a hostile device cannot walk into a branch the server never planned." },
    ],
  },
  {
    id: "expert",
    title: "Use it and break it",
    promise: "Explain what real services ask of a device, and where levels stop helping.",
    minutes: 12,
    learned: [
      "A web page asks for a level through EME's robustness field, but the server decides from the signed certificate.",
      "Revoking a model stops new licenses to it and does not undo licenses already issued.",
      "Levels raise the cost of copying; they do not stop a camera pointed at a screen, and software levels have been broken in public.",
    ],
    review: [
      { id: "e1", question: "A model is revoked today. What happens to a license it was issued yesterday?", options: ["It stops at once, because the server calls the device.", "It keeps working until it ends, because the device holds it and the server is not asked again.", "It is deleted by the license server."], answer: 1, why: "Revocation acts on new requests. The CDM enforces an issued license's rules itself, so it runs until it ends or is renewed. That is why licenses are kept short." },
      { id: "e2", question: "Does an L1 device with HDCP 2.2 stop someone filming the screen with a camera?", options: ["Yes, HDCP covers the screen.", "Yes, the secure video path covers it.", "No. Both protect digital routes, and a camera records the light from the screen."], answer: 2, why: "This is the analog hole again. Levels and HDCP protect the digital path up to the display." },
      { id: "e3", question: "A page asks for HW_SECURE_ALL in its EME call. What does that settle?", options: ["That the server will grant 4K.", "That the browser must use a CDM at that robustness, or the call fails. The server still checks the certificate.", "That the key is stored in the page."], answer: 1, why: "The robustness string is the page asking the browser for capability. The server decides by what the signed certificate says and what its policy allows." },
    ],
  },
]

export const meta: LessonMeta = {
  langs,
  code: ["level-policy"],
  exercises: ["tracks-for", "read-level", "min-level-ok", "revocation", "grant"],
  levels,
  glossary,
  references,
}
