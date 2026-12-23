// Return the tracks a device gets as text such as "sd,hd": sd for all, hd for L1 with HDCP 1.4 or newer, uhd for L1 with HDCP 2.2 or newer.
function tracksFor(level: string, hdcp: number): string {
  const tracks = ["sd"]
  if (level === "L1" && hdcp >= 1) tracks.push("hd")
  if (level === "L1" && hdcp >= 2) tracks.push("uhd")
  return tracks.join(",")
}
