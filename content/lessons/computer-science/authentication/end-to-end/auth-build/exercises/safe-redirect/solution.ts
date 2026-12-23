// Return the target if it is a path on this site or starts with a trusted origin; otherwise return "/".
function safeRedirect(target: string, allowed: string[]): string {
  if (target.startsWith("/")) return target.startsWith("//") || target.startsWith("/\\") ? "/" : target
  return allowed.some((o) => target === o || ["/", "?", "#"].some((c) => target.startsWith(o + c))) ? target : "/"
}
