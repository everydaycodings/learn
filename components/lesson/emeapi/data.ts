// Values shown by the figures: all of them come from lib/emeapi.ts and the demo clip, never typed by hand.
import { FLOW, KID_HEX, KID_B64, KEY_B64, requestBody, makeLicense, b64urlEncode, hexToBytes } from "@/lib/emeapi"
import { CLIP_B64 } from "./clip/clip-data"

export const REQUEST = requestBody([KID_HEX], "temporary")
const lic = makeLicense(REQUEST)
export const LICENSE = lic.ok ? lic.body : ""
export const MIME = 'video/mp4; codecs="vp09.00.10.08"'
export const CONFIGS = [{ initDataTypes: ["cenc", "keyids"], videoCapabilities: [{ contentType: MIME }] }]
export const CONFIG_TEXT = JSON.stringify(CONFIGS, null, 2)

const raw = atob(CLIP_B64)
const at = raw.indexOf("pssh") - 4
const psshBytes = Array.from(raw.slice(at, at + 52), (c) => c.charCodeAt(0))
export const PSSH_HEX = psshBytes.map((b) => b.toString(16).padStart(2, "0")).join("")
export const KEYIDS_DATA = JSON.stringify({ kids: [b64urlEncode(hexToBytes(KID_HEX))] })
export const CLIP_BYTES = raw.length
export const REQUEST_BYTES = new TextEncoder().encode(REQUEST).length
export const LICENSE_BYTES = new TextEncoder().encode(LICENSE).length

// What each call or event carries, in the order of FLOW.
export const PAYLOAD: Record<string, { title: string; body: string }> = {
  access: { title: "The configurations the page offers (the second argument)", body: CONFIG_TEXT },
  keys: { title: "What comes back", body: "A MediaKeys object. It holds no key yet: it is the place keys will live inside the CDM." },
  attach: { title: "What changes", body: "The video element now sends everything encrypted that it finds in the media to this MediaKeys. Without this the video cannot play the film." },
  encrypted: { title: `initDataType "cenc", initData is a pssh box of ${psshBytes.length} bytes`, body: PSSH_HEX },
  session: { title: "What comes back", body: 'A MediaKeySession of type "temporary". Its license and keys are not kept once it closes.' },
  request: { title: "The two arguments", body: `initDataType: "cenc"\ninitData: the ${psshBytes.length} bytes above, unchanged` },
  message: { title: `messageType "license-request", message is ${REQUEST_BYTES} bytes of UTF-8 text`, body: REQUEST },
  server: { title: `The answer, ${LICENSE_BYTES} bytes of UTF-8 text`, body: LICENSE },
  update: { title: "The argument", body: `The ${LICENSE_BYTES} bytes the server sent, unchanged. The page does not read them.` },
  status: { title: "session.keyStatuses", body: `${KID_B64}  ->  usable` },
}
export { FLOW, KID_B64, KEY_B64 }

export type Line = { call: string; result: string; bad?: boolean }
export const RECORDED_NOTE = "Recorded by a script that drove headless Chromium 148 on 2026-12-23 and clicked the button above, so it is what the same code printed there. Your browser may print a different session ID."
// Printed by the LiveDemo on this page in headless Chromium 148 (Playwright), 2026-12-23.
export const RECORDED: Line[] = [
  {"call": "navigator.requestMediaKeySystemAccess(\"org.w3.clearkey\", configs)", "result": "access.keySystem = org.w3.clearkey; granted initDataTypes: cenc, keyids; persistentState: not-allowed; sessionTypes: temporary"},
  {"call": "access.createMediaKeys()", "result": "a MediaKeys object"},
  {"call": "video.setMediaKeys(mediaKeys)", "result": "resolved"},
  {"call": "mediaSource.addSourceBuffer('video/mp4; codecs=\"vp09.00.10.08\"')", "result": "a SourceBuffer, the page can now append segments"},
  {"call": "sourceBuffer.appendBuffer(segmentBytes)", "result": "9004 bytes of locked video handed to the browser"},
  {"call": "event: encrypted", "result": "initDataType = \"cenc\", initData = 52 bytes, starting 000000347073736801000000..."},
  {"call": "mediaKeys.createSession(\"temporary\")", "result": "a MediaKeySession"},
  {"call": "event: waitingforkey", "result": "playback is blocked until a key arrives"},
  {"call": "session.generateRequest(initDataType, initData)", "result": "resolved; session.sessionId = \"2D51BA6301000000\""},
  {"call": "event: message", "result": "messageType = \"license-request\", message = {\"kids\":[\"fHRcrFcc99dBKOJcg8moTg\"],\"type\":\"temporary\"}"},
  {"call": "license server answers", "result": "{\"keys\":[{\"kty\":\"oct\",\"k\":\"ii8qESyLK7MjUN8dxuk64Q\",\"kid\":\"fHRcrFcc99dBKOJcg8moTg\"}],\"type\":\"temporary\"}"},
  {"call": "session.update(license)", "result": "resolved"},
  {"call": "event: keystatuseschange", "result": "session.keyStatuses: 7c745cac571c... is usable"},
  {"call": "event: ended", "result": "the clip played to its end"},
]
