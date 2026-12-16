import { Fragment_Mono, Schibsted_Grotesk } from "next/font/google"

export const nbSans = Schibsted_Grotesk({ subsets: ["latin"], variable: "--font-nb-sans", display: "swap" })
export const nbMono = Fragment_Mono({ subsets: ["latin"], weight: "400", variable: "--font-nb-mono", display: "swap" })
