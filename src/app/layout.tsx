import type { Metadata } from 'next'
import './globals.css'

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
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
