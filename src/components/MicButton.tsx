'use client'

interface MicButtonProps {
  isRecording: boolean
  isConnected: boolean
  isPermissionGranted: boolean | null
  onToggle: () => void
  disabled?: boolean
}

/**
 * MicButton - One-click microphone control
 * 
 * Large, accessible button for starting/stopping the listening session.
 */
export function MicButton({
  isRecording,
  isConnected,
  isPermissionGranted,
  onToggle,
  disabled = false,
}: MicButtonProps) {
  const isDisabled = disabled || !isConnected || isPermissionGranted === false

  return (
    <button
      onClick={onToggle}
      disabled={isDisabled}
      className={`
        relative w-20 h-20 rounded-full
        flex items-center justify-center
        transition-all duration-300 ease-out
        focus:outline-none focus:ring-4 focus:ring-offset-2
        ${isRecording 
          ? 'bg-red-500 hover:bg-red-600 text-white shadow-lg shadow-red-200 focus:ring-red-300' 
          : isDisabled
            ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
            : 'bg-slate-700 hover:bg-slate-800 text-white shadow-lg shadow-slate-300 focus:ring-slate-400'
        }
      `}
      aria-label={isRecording ? 'Stop listening' : 'Start listening'}
    >
      {/* Microphone Icon */}
      {!isRecording ? (
        <svg 
          className="w-8 h-8" 
          fill="none" 
          viewBox="0 0 24 24" 
          stroke="currentColor"
        >
          <path 
            strokeLinecap="round" 
            strokeLinejoin="round" 
            strokeWidth={2} 
            d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" 
          />
        </svg>
      ) : (
        /* Stop Icon */
        <svg 
          className="w-8 h-8" 
          fill="currentColor" 
          viewBox="0 0 24 24"
        >
          <rect x="6" y="6" width="12" height="12" rx="2" />
        </svg>
      )}

      {/* Recording Pulse */}
      {isRecording && (
        <span className="absolute inset-0 rounded-full bg-red-400 animate-ping opacity-30" />
      )}
    </button>
  )
}
