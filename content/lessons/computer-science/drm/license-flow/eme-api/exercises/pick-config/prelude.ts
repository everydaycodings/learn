// Given to you: what this toy key system lists as supported (a real browser decides this by asking the CDM), and the shape of a candidate configuration.
const INIT_TYPES = ["cenc", "keyids", "webm"]
const CONTENT_TYPES = ['video/mp4; codecs="vp09.00.10.08"', 'video/webm; codecs="vp9"']
type Capability = { contentType: string }
type Config = { initDataTypes?: string[]; audioCapabilities?: Capability[]; videoCapabilities?: Capability[] }
