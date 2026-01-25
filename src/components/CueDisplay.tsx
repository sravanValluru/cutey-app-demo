'use client'

import type { CueType } from '@/lib/socket/types'

interface CueDisplayProps {
  cue: CueType
  isListening: boolean
  cooldownRemaining?: number
}

/**
 * CueDisplay - Central visual indicator for therapist cues
 */
export function CueDisplay({ cue, isListening, cooldownRemaining = 0 }: CueDisplayProps) {
  const cueConfig: Record<CueType, { 
    bgColor: string
    borderColor: string
    textColor: string
    glowColor: string
    label: string
    description: string
    emoji: string
  }> = {
    GROUND: {
      bgColor: 'bg-amber-100',
      borderColor: 'border-amber-400',
      textColor: 'text-amber-800',
      glowColor: 'shadow-amber-300',
      label: 'GROUND',
      description: 'Consider grounding',
      emoji: '🌱',
    },
    VALIDATE: {
      bgColor: 'bg-blue-100',
      borderColor: 'border-blue-400',
      textColor: 'text-blue-800',
      glowColor: 'shadow-blue-300',
      label: 'VALIDATE',
      description: 'Consider validation',
      emoji: '💙',
    },
    REFRAME: {
      bgColor: 'bg-emerald-100',
      borderColor: 'border-emerald-400',
      textColor: 'text-emerald-800',
      glowColor: 'shadow-emerald-300',
      label: 'REFRAME',
      description: 'Consider reframing',
      emoji: '🔄',
    },
    NEUTRAL: {
      bgColor: 'bg-slate-100',
      borderColor: 'border-slate-300',
      textColor: 'text-slate-600',
      glowColor: 'shadow-slate-200',
      label: 'LISTENING',
      description: 'Analyzing...',
      emoji: '👂',
    },
  }

  const config = cueConfig[cue]
  const isActiveCue = cue !== 'NEUTRAL'
  const isInCooldown = cooldownRemaining > 0

  return (
    <div className="flex flex-col items-center">
      {/* Main Indicator Circle */}
      <div
        className={`
          relative w-56 h-56 rounded-full
          flex items-center justify-center
          border-4 transition-all duration-500 ease-out
          ${config.bgColor} ${config.borderColor}
          ${isActiveCue ? `shadow-2xl ${config.glowColor}` : 'shadow-lg shadow-slate-200'}
          ${!isListening ? 'opacity-50' : 'opacity-100'}
        `}
      >
        {/* Inner Content */}
        <div className="flex flex-col items-center justify-center text-center px-6">
          {/* Emoji */}
          <span className="text-5xl mb-3">{config.emoji}</span>
          
          {/* Label */}
          <span className={`text-2xl font-bold tracking-wide ${config.textColor}`}>
            {isListening ? config.label : 'READY'}
          </span>
          
          {/* Description */}
          {isListening && (
            <span className={`text-sm mt-2 ${config.textColor} opacity-80`}>
              {isActiveCue ? config.description : 'Processing audio...'}
            </span>
          )}
        </div>

        {/* Pulse Ring for Active Cues */}
        {isActiveCue && isListening && (
          <div 
            className={`
              absolute inset-0 rounded-full border-4 
              ${config.borderColor} opacity-40 animate-ping
            `}
            style={{ animationDuration: '2s' }}
          />
        )}
      </div>

      {/* Status Bar */}
      <div className="mt-8 text-center">
        {/* Session Status */}
        <div className={`
          inline-flex items-center gap-2 px-5 py-2.5 rounded-full
          ${isListening 
            ? isActiveCue 
              ? `${config.bgColor} ${config.textColor}` 
              : 'bg-green-100 text-green-700'
            : 'bg-slate-200 text-slate-600'
          }
          text-sm font-semibold
        `}>
          <span className={`w-2.5 h-2.5 rounded-full ${
            isListening 
              ? isActiveCue 
                ? 'bg-current animate-pulse' 
                : 'bg-green-500'
              : 'bg-slate-400'
          }`} />
          {isListening 
            ? isActiveCue 
              ? `${cue} Active`
              : 'Session Active'
            : 'Session Inactive'
          }
        </div>

        {/* Cooldown Indicator */}
        {isInCooldown && isListening && (
          <p className="mt-3 text-sm text-slate-500">
            Next cue in {cooldownRemaining}s
          </p>
        )}
      </div>
    </div>
  )
}
