import type { Metadata } from 'next'
import { Spectral, Work_Sans } from 'next/font/google'
import './globals.css'

const spectral = Spectral({
  weight: ['300', '400', '600'],
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-spectral',
})

const workSans = Work_Sans({
  weight: ['300', '400', '500', '600'],
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-work-sans',
})

export const metadata: Metadata = {
  title: 'Voice-Empathy Companion',
  description: 'A therapist-facing support tool for empathy timing',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className={`${spectral.variable} ${workSans.variable}`}>
      <body className={`${workSans.className} antialiased`}>{children}</body>
    </html>
  )
}
