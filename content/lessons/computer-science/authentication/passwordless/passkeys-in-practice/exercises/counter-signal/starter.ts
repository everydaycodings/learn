// The stored counter and the one just received: "keeps none" (both 0), "advanced" (received is higher) or "went back" (anything else).
function counterSignal(stored: number, got: number): string {
  return got > stored ? "advanced" : "went back" // not finished: what do many synced passkeys send every time?
}
