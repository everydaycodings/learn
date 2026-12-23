// Return the tracks a device gets as text such as "sd,hd": sd for all, hd for L1 with HDCP 1.4 or newer, uhd for L1 with HDCP 2.2 or newer.
function tracksFor(level: string, hdcp: number): string {
  return "sd" // not finished: which level and cable add "hd" and "uhd"?
}
