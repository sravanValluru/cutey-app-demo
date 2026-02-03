'use client'

import type { CueType } from '@/lib/socket/types'
import { colors } from '@/lib/theme'

interface CueDisplayProps {
  cue: CueType
  isListening: boolean
  isMuted?: boolean
  cooldownRemaining?: number
  onToggle?: () => void
  isConnected?: boolean
  isPermissionGranted?: boolean | null
  remainingTime?: string | null
  isTimeWarning?: boolean
}

/**
 * CueDisplay - Central visual indicator with integrated mic button
 * Displays the microphone circle with pulse rings and cue-specific colors
 */
export function CueDisplay({ 
  cue, 
  isListening, 
  isMuted = false,
  cooldownRemaining = 0,
  onToggle,
  isConnected = true,
  isPermissionGranted = true,
  remainingTime = null,
  isTimeWarning = false,
}: CueDisplayProps) {
  const isActiveCue = cue !== 'NEUTRAL'
  const isInCooldown = cooldownRemaining > 0
  const isDisabled = !isConnected || isPermissionGranted === false
  const isActiveAndListening = isListening && !isMuted

  // Determine the mic circle style based on state
  const getMicCircleStyle = () => {
    // Idle state
    if (!isListening) {
      return {
        background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.9) 0%, rgba(255, 255, 255, 0.7) 100%)',
        boxShadow: '0 8px 40px rgba(45, 52, 54, 0.12)',
      }
    }
    // Muted state - dimmed appearance
    if (isMuted) {
      return {
        background: `linear-gradient(135deg, ${colors.charcoalLight}40 0%, ${colors.charcoalLight}60 100%)`,
        boxShadow: '0 8px 40px rgba(45, 52, 54, 0.15)',
      }
    }
    // Cue states
    if (cue === 'GROUND') {
      return {
        background: `linear-gradient(135deg, ${colors.gold} 0%, ${colors.goldDark} 100%)`,
        boxShadow: '0 8px 40px rgba(244, 197, 66, 0.4)',
      }
    }
    if (cue === 'VALIDATE') {
      return {
        background: `linear-gradient(135deg, ${colors.oceanLight} 0%, ${colors.ocean} 100%)`,
        boxShadow: '0 8px 40px rgba(74, 124, 137, 0.4)',
      }
    }
    if (cue === 'REFRAME') {
      return {
        background: `linear-gradient(135deg, ${colors.mint} 0%, ${colors.mintDark} 100%)`,
        boxShadow: '0 8px 40px rgba(155, 196, 188, 0.4)',
      }
    }
    // Default listening state
    return {
      background: `linear-gradient(135deg, ${colors.sageLight} 0%, ${colors.sage} 100%)`,
      boxShadow: '0 8px 40px rgba(139, 157, 131, 0.3)',
    }
  }

  // Determine cue label style
  const getCueLabelStyle = () => {
    switch (cue) {
      case 'GROUND':
        return { color: '#D4A043', borderColor: colors.gold }
      case 'VALIDATE':
        return { color: colors.ocean, borderColor: colors.oceanLight }
      case 'REFRAME':
        return { color: '#6B9D93', borderColor: colors.mint }
      default:
        return {}
    }
  }

  // Determine stroke color for mic icon
  const getMicStrokeColor = () => {
    if (isMuted) return colors.cream
    if (isListening || isActiveCue) return colors.cream
    return colors.charcoal
  }

  // Get aria-label based on current state
  const getAriaLabel = () => {
    if (!isListening) return 'Start listening'
    if (isMuted) return 'Unmute'
    return 'Mute'
  }

  // Get status text based on current state
  const getStatusText = () => {
    if (!isListening) return 'Tap to start listening'
    if (isMuted) return 'Muted'
    return 'Listening…'
  }

  // Get subtext based on current state
  const getSubtext = () => {
    if (!isListening) return 'The companion will quietly observe and provide gentle cues when helpful'
    return 'Observing vocal patterns for empathy timing'
  }

  return (
    <div className="flex flex-col items-center gap-8">
      {/* Mic Container */}
      <div 
        className={`
          relative w-[200px] h-[200px] cursor-pointer
          transition-all duration-400
          hover:scale-105
          ${isDisabled ? 'opacity-50 cursor-not-allowed hover:scale-100' : ''}
        `}
        onClick={!isDisabled ? onToggle : undefined}
        role="button"
        aria-label={getAriaLabel()}
        tabIndex={0}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && !isDisabled) {
            e.preventDefault()
            onToggle?.()
          }
        }}
      >
        {/* Pulse Rings - Only animate when actively listening (not muted) */}
        <div className={`pulse-ring ${isActiveAndListening ? 'active' : ''}`} />
        <div className={`pulse-ring ${isActiveAndListening ? 'active' : ''}`} />
        <div className={`pulse-ring ${isActiveAndListening ? 'active' : ''}`} />

        {/* Mic Circle */}
        <div 
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[200px] h-[200px] rounded-full backdrop-blur-xl flex items-center justify-center border-2 border-white/80 transition-all duration-400"
          style={getMicCircleStyle()}
        >
          {/* Microphone Icon - with slash when muted */}
          <svg 
            className="w-16 h-16 transition-all duration-400"
            viewBox="0 0 24 24"
            fill="none"
            stroke={getMicStrokeColor()}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
            <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
            <line x1="12" y1="19" x2="12" y2="23" />
            <line x1="8" y1="23" x2="16" y2="23" />
            {/* Diagonal slash line when muted */}
            {isMuted && <line x1="1" y1="1" x2="23" y2="23" strokeWidth="2.5" />}
          </svg>
        </div>
      </div>

      <div className='flex flex-col items-center gap-1'>
        {/* Status Text */}
        <div 
          className="font-spectral text-[1.75rem] font-light animate-fade-in-text"
          style={{ color: colors.charcoal }}
        >
          {getStatusText()}
        </div>

        {/* Mute/Unmute Hint - Only show when listening */}
        {isListening && (
          <div
            className="text-[0.8rem] font-medium text-center animate-fade-in-text-delay"
            style={{ color: colors.charcoalLight }}
          >
            {isMuted ? 'Tap mic to unmute' : 'Tap mic to mute'}
          </div>
        )}
      </div>

      {/* Status Subtext */}
      <div 
        className="text-[0.95rem] font-light max-w-[320px] text-center leading-relaxed animate-fade-in-text-delay"
        style={{ color: colors.charcoalLight }}
      >
        {getSubtext()}
      </div>

      {/* Session Timer - Only show when listening and has remaining time */}
      {isListening && remainingTime && (
        <div 
          className={`
            text-[0.9rem] font-medium py-2 px-4 rounded-full transition-all duration-300
            ${isTimeWarning ? 'animate-pulse' : ''}
          `}
          style={{
            color: isTimeWarning ? colors.amber : colors.charcoalLight,
            background: isTimeWarning ? 'rgba(212, 165, 116, 0.15)' : 'transparent',
          }}
        >
          {remainingTime} remaining
        </div>
      )}

      {/* Cue Label - Only show when active cue and not muted */}
      {isActiveCue && isActiveAndListening && (
        <div 
          className="text-[1.5rem] font-medium py-3 px-8 rounded-full tracking-widest uppercase border-2 transition-all duration-400"
          style={{
            background: 'rgba(255, 255, 255, 0.6)',
            backdropFilter: 'blur(10px)',
            WebkitBackdropFilter: 'blur(10px)',
            boxShadow: '0 2px 20px rgba(45, 52, 54, 0.06)',
            ...getCueLabelStyle(),
          }}
        >
          {cue}
        </div>
      )}

      {/* Cooldown Indicator - Only show when actively listening */}
      {isInCooldown && isActiveAndListening && (
        <p className="text-sm" style={{ color: colors.charcoalLight }}>
          Next cue in {cooldownRemaining}s
        </p>
      )}
    </div>
  )
}
