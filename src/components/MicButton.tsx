'use client'

import { colors } from '@/lib/theme'

interface MicButtonProps {
  isRecording: boolean
  isConnected: boolean
  isPermissionGranted: boolean | null
  onToggle: () => void
  disabled?: boolean
}

/**
 * StopButton - Pill-shaped button to stop the listening session
 * 
 * This component is now used as a stop button that appears when recording.
 * The main mic button functionality is integrated into CueDisplay.
 */
export function MicButton({
  isRecording,
  isConnected,
  isPermissionGranted,
  onToggle,
  disabled = false,
}: MicButtonProps) {
  const isDisabled = disabled || !isConnected || isPermissionGranted === false

  // Only show when recording
  if (!isRecording) {
    return null
  }

  return (
    <button
      onClick={onToggle}
      disabled={isDisabled}
      className="py-[0.9rem] px-10 rounded-full text-[0.95rem] font-medium tracking-wide transition-all duration-300 hover:-translate-y-0.5 active:translate-y-0 focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0"
      style={{
        background: 'rgba(255, 255, 255, 0.7)',
        backdropFilter: 'blur(10px)',
        WebkitBackdropFilter: 'blur(10px)',
        border: `2px solid ${colors.sand}`,
        color: colors.charcoal,
        boxShadow: '0 2px 20px rgba(45, 52, 54, 0.06)',
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.borderColor = colors.sage
        e.currentTarget.style.boxShadow = '0 8px 40px rgba(45, 52, 54, 0.12)'
        e.currentTarget.style.background = 'rgba(255, 255, 255, 0.9)'
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.borderColor = colors.sand
        e.currentTarget.style.boxShadow = '0 2px 20px rgba(45, 52, 54, 0.06)'
        e.currentTarget.style.background = 'rgba(255, 255, 255, 0.7)'
      }}
      aria-label="Stop listening"
    >
      Stop Listening
    </button>
  )
}
