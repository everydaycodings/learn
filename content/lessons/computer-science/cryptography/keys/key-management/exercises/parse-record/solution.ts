function parseRecord(record: number[]): (number | number[])[] | null {
  if (record.length < 73) return null
  return [record[0], record.slice(1, 45), record.slice(45, 57), record.slice(57, -16), record.slice(-16)]
}
