import type { Metadata, Viewport } from "next"
import { JetBrains_Mono, Onest } from "next/font/google"

import "./globals.css"
import { ThemeProvider } from "@/components/theme-provider"
import { cn } from "@/lib/utils"

const fontSans = Onest({ subsets: ["latin"], variable: "--font-sans", display: "swap" })
const fontMono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono", display: "swap" })

const SITE = "https://learn.everydaycodings.com"
const DESCRIPTION =
  "Short, animated lessons on encryption, streaming, networks and the maths underneath. Each one starts with the intuition and ends with code you can write yourself."

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: "learn.everydaycodings", template: "%s | learn.everydaycodings" },
  description: DESCRIPTION,
  openGraph: { type: "website", siteName: "learn.everydaycodings", url: SITE, description: DESCRIPTION },
  twitter: { card: "summary_large_image" },
}

// Dark is the default theme; the toggle switches to light.
export const viewport: Viewport = { themeColor: "#0e1217", colorScheme: "dark light" }

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning className={cn(fontSans.variable, fontMono.variable)}>
      <body suppressHydrationWarning>
        <ThemeProvider defaultTheme="dark">{children}</ThemeProvider>
      </body>
    </html>
  )
}
