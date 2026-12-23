// Given to you: addedBytes(n) is what saiz, saio and senc add to a segment of n samples.
const addedBytes = (n: number) => 17 + n + 20 + (16 + 8 * n)
