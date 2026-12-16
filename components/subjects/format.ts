export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`
export const duration = (min: number) => (min < 60 ? `${min} minutes` : `${Math.floor(min / 60)} h ${min % 60} min`)
