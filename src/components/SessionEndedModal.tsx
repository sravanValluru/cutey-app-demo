'use client'

import { colors } from '@/lib/theme'

interface SessionEndedModalProps {
  isOpen: boolean
  onStartNew: () => void
}

/**
 * SessionEndedModal - Shown when session times out
 * Glassmorphism modal with option to start a new session
 */
export function SessionEndedModal({ isOpen, onStartNew }: SessionEndedModalProps) {
  if (!isOpen) return null

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(45, 52, 54, 0.4)' }}
    >
      {/* Modal Card */}
      <div 
        className="w-full max-w-[400px] rounded-3xl p-8 text-center animate-fade-in"
        style={{
          background: 'rgba(255, 255, 255, 0.85)',
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
          border: '1px solid rgba(255, 255, 255, 0.9)',
          boxShadow: '0 8px 40px rgba(45, 52, 54, 0.15)',
        }}
      >
        {/* Clock Icon */}
        <div 
          className="w-16 h-16 mx-auto mb-6 rounded-full flex items-center justify-center"
          style={{ 
            background: `linear-gradient(135deg, ${colors.amber} 0%, ${colors.sage} 100%)`,
          }}
        >
          <svg 
            className="w-8 h-8"
            viewBox="0 0 24 24"
            fill="none"
            stroke={colors.cream}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="12" cy="12" r="10" />
            <polyline points="12 6 12 12 16 14" />
          </svg>
        </div>

        {/* Title */}
        <h2 
          className="font-spectral text-2xl font-normal mb-2"
          style={{ color: colors.charcoal }}
        >
          Session Complete
        </h2>

        {/* Subtitle */}
        <p 
          className="text-[0.95rem] font-light mb-8"
          style={{ color: colors.charcoalLight }}
        >
          Your session has reached its time limit
        </p>

        {/* Start New Button */}
        <button
          onClick={onStartNew}
          className="w-full py-4 px-6 rounded-xl font-medium tracking-wide hover:-translate-y-0.5 active:translate-y-0 transition-all duration-300 focus:outline-none"
          style={{
            background: `linear-gradient(135deg, ${colors.sage} 0%, ${colors.sageDark} 100%)`,
            color: colors.cream,
            boxShadow: '0 4px 20px rgba(139, 157, 131, 0.3)',
          }}
        >
          Start New Session
        </button>
      </div>
    </div>
  )
}
