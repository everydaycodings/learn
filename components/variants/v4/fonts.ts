import { Gloock, Atkinson_Hyperlegible } from "next/font/google"

export const gloock = Gloock({ subsets: ["latin"], weight: "400", variable: "--font-fg-display" })
export const atkinson = Atkinson_Hyperlegible({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-fg-body" })
