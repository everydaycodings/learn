// Given to you: parts("https://blog.example.com:8443") is ["https", "blog.example.com", ":8443"] (the port is "" when there is none).
// registrable("blog.example.com") is "example.com": the one name that can be registered, found with a small list of public suffixes.
const SUFFIXES = ["com", "org", "net", "example", "co.uk", "github.io"]
function parts(origin: string): string[] {
  const m = /^(https?):\/\/([a-z0-9.-]+)(:\d+)?$/.exec(origin)!
  return [m[1], m[2], m[3] ?? ""]
}
function registrable(host: string): string {
  const labels = host.split(".")
  let n = 1
  for (const s of SUFFIXES) if (host === s || host.endsWith("." + s)) n = Math.max(n, s.split(".").length)
  return labels.slice(Math.max(0, labels.length - n - 1)).join(".")
}
