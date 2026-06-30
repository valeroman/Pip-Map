import type { Metadata } from "next"
import { Share_Tech_Mono, VT323 } from "next/font/google"
import "./globals.css"

const shareTechMono = Share_Tech_Mono({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-pip-mono",
  display: "swap",
})

const vt323 = VT323({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-pip-vt323",
  display: "swap",
})

export const metadata: Metadata = {
  title: "Pip-Boy UI",
  description: "Vault-Tec Component Library",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="es" className={`${shareTechMono.variable} ${vt323.variable}`}>
      <body>
        {children}
        <div className="crt-overlay" aria-hidden="true" />
      </body>
    </html>
  )
}
