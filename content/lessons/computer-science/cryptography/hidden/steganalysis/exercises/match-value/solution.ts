// The last bit of `value` must become `bit`. Do it by adding 1 (up is true) or subtracting 1 (up is false),
// but only when the last bit is wrong. A value may not leave 0..255: at 0 go up, at 255 go down.
function matchValue(value: number, bit: number, up: boolean): number {
  if ((value & 1) === bit) return value
  if (value === 0) return 1
  if (value === 255) return 254
  return up ? value + 1 : value - 1
}
