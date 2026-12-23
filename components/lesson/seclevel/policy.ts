// The toy service's rule, with no crypto, so a figure in the browser and the Node library share one copy.
// Level is "L1" (hardware-backed) or "L3" (software only). Hdcp is 0 none, 1 = HDCP 1.4, 2 = HDCP 2.2, 3 = HDCP 2.3.
export const HDCP_NAME = ["none", "1.4", "2.2", "2.3"]
export const TRACKS = ["sd", "hd", "uhd"] as const
export type Track = (typeof TRACKS)[number]

// The service's own choice, not a standard: sd for every level, hd for L1 with HDCP 1.4 or newer, uhd for L1 with HDCP 2.2 or newer.
export function tracksFor(level: "L1" | "L3", hdcp: number): Track[] {
  const out: Track[] = ["sd"]
  if (level === "L1" && hdcp >= 1) out.push("hd")
  if (level === "L1" && hdcp >= 2) out.push("uhd")
  return out
}
