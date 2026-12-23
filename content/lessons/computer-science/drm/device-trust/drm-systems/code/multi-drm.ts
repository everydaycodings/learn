// Decide which devices can play each packaging plan, and what each plan costs in stored video.
type Supported = Record<string, string[]>
const SYSTEMS: Record<string, string> = { widevine: "Widevine", playready: "PlayReady", fairplay: "FairPlay" }
const DEVICES: [string, Supported][] = [
  ["Alice's Android phone, Chrome", { widevine: ["cenc", "cbcs"] }],
  ["Alice's iPhone, Safari", { fairplay: ["cbcs"] }],
  ["Alice's laptop, Edge", { widevine: ["cenc", "cbcs"] }],
  ["Bob's older TV, PlayReady 3", { playready: ["cenc"] }],
]
const PLANS: [string, string[], string[]][] = [
  ["cbcs, Widevine and PlayReady", ["cbcs"], ["widevine", "playready"]],
  ["cbcs, all three systems", ["cbcs"], ["widevine", "playready", "fairplay"]],
  ["cenc, all three systems", ["cenc"], ["widevine", "playready", "fairplay"]],
  ["cbcs and cenc, all three systems", ["cbcs", "cenc"], ["widevine", "playready", "fairplay"]],
]
const SET_BYTES = (400000 + 800000 + 2800000 + 5000000 + 128000) * 6 // bits per second of every rung and the audio, times 6: 48 seconds, divided by 8 bits in a byte

// @step plays
function plays(supported: Supported, schemes: string[], systems: string[]): [boolean, string] {
  const has = systems.filter((s) => s in supported) // @note The plan's key lines the device can read at all. A system the device lacks is skipped, as a player skips a ContentProtection entry it does not know.
  if (has.length === 0) return [false, "the plan signals " + systems.map((s) => SYSTEMS[s]).join(", ") + "; this device has none of them"]
  for (const s of has) for (const scheme of schemes) {
    if (supported[s].includes(scheme)) return [true, `${SYSTEMS[s]} with ${scheme}`] // @note Having the system is not enough: the device must also decrypt the scheme the segments use.
  }
  const mine = has.map((s) => `${SYSTEMS[s]} only ${supported[s].join(" and ")}`).join(", ")
  return [false, `has ${mine}, the plan encrypts with ${schemes.join(" and ")}`]
}
// @end

// @step plan
function checkPlan(schemes: string[], systems: string[]): string | null {
  if (schemes.length === 0 || systems.length === 0) throw new Error("a plan needs at least one scheme and one system")
  for (const s of systems) if (!(s in SYSTEMS)) throw new Error(`unknown system ${s}`)
  for (const scheme of schemes) if (scheme !== "cenc" && scheme !== "cbcs") throw new Error(`unknown scheme ${scheme}`)
  if (systems.includes("fairplay") && schemes.length === 1 && schemes[0] === "cenc") return "FairPlay is cbcs only: Apple devices will not play this" // @note FairPlay for fragmented MP4 is cbcs only, so a cenc-only plan leaves every Apple device out. This is a warning, not an error.
  return null
}

function megabytes(sets: number): string {
  const tenths = Math.floor((SET_BYTES * sets + 50000) / 100000) // @note Each scheme is a separate full copy of every segment, so two schemes store twice as much.
  return `${Math.floor(tenths / 10)}.${tenths % 10}`
}
// @end

// @step show
for (const [name, schemes, systems] of PLANS) {
  console.log(`plan ${name}: ${schemes.length} set${schemes.length > 1 ? "s" : ""}, ${megabytes(schemes.length)} MB, ${systems.length} systems`)
  const warning = checkPlan(schemes, systems)
  if (warning) console.log("  warning:", warning)
  for (const [device, supported] of DEVICES) {
    const [ok, why] = plays(supported, schemes, systems)
    console.log(`  ${device}: ${ok ? "plays" : "fails"} (${why})`)
  }
}
for (const [name, schemes, systems] of [["no systems", ["cbcs"], []], ["unknown system", ["cbcs"], ["marlin"]], ["unknown scheme", ["cbc1"], ["widevine"]]] as [string, string[], string[]][]) {
  try { checkPlan(schemes, systems) } catch (e) { console.log(`${name}: refused: ${(e as Error).message}`) }
}
// @end
