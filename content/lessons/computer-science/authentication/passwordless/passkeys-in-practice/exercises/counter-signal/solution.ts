// The stored counter and the one just received: "keeps none" (both 0), "advanced" (received is higher) or "went back" (anything else).
function counterSignal(stored: number, got: number): string {
  if (stored === 0 && got === 0) return "keeps none"
  return got > stored ? "advanced" : "went back"
}
