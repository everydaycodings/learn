// Return the day as 4 bytes in hex (8 characters), most significant byte first: this is how the license stores its last day.
function policyBytes(day: number): string {
  return day.toString(16).padStart(8, "0")
}
