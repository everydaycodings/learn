// Join a label and some data into one info value, so that no two different pairs give the same bytes.
// Given to you: utf8(text), the bytes of a piece of text. Write each part's length (one byte) in front of the part.
function joinInfo(label: string, data: string): number[] {
  return [...utf8(label), ...utf8(data)] // replace this
}
