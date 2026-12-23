// The server's decision after the signatures check out: refuse revoked or unknown values, else list the tracks.
function grant(model: string, id: string, level: string, hdcp: number): string {
  if (REVOKED_MODELS.includes(model)) return "refused: model revoked"
  if (REVOKED_DEVICES.includes(id)) return "refused: device revoked"
  if (level !== "1" && level !== "3") return "refused: unknown level"
  if (!(hdcp >= 0 && hdcp <= 3)) return "refused: unknown HDCP value"
  const tracks = ["sd"]
  if (level === "1" && hdcp >= 1) tracks.push("hd")
  if (level === "1" && hdcp >= 2) tracks.push("uhd")
  return `ok: level=L${level} hdcp=${HDCP_NAME[hdcp]} tracks=${tracks.join(",")}`
}
