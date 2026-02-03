'use client'

import { colors, shadows } from '@/lib/theme'

interface ToastProps {
  message: string
  variant?: 'success' | 'warning'
}

export function Toast({ message, variant = 'success' }: ToastProps) {
  const borderColor = variant === 'success' ? `${colors.sage}66` : `${colors.amber}66`
  const textColor = variant === 'success' ? colors.charcoal : colors.charcoal
  const bgColor = variant === 'success' ? 'rgba(255, 255, 255, 0.8)' : 'rgba(255, 255, 255, 0.85)'

  return (
    <div
      className="fixed bottom-6 right-6 z-50 glass rounded-2xl px-4 py-3 text-sm font-light animate-fade-in"
      style={{
        borderColor,
        color: textColor,
        background: bgColor,
        boxShadow: shadows.soft,
      }}
      role="status"
      aria-live="polite"
    >
      {message}
    </div>
  )
}
