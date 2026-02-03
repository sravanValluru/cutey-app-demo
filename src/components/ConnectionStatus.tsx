'use client'

import { colors } from '@/lib/theme'

interface ConnectionStatusProps {
  isConnected: boolean
  isHumeConnected: boolean
  isActive: boolean
  error: string | null
}

/**
 * ConnectionStatus - Shows connection and error states
 * Styled to match the calming therapeutic design
 */
export function ConnectionStatus({
  isConnected,
  isHumeConnected,
  isActive,
  error,
}: ConnectionStatusProps) {
  return (
    <div className="flex flex-col items-center gap-3">
      {/* Connection Indicators */}
      <div className="flex items-center gap-4 text-[0.85rem] font-light">
        {/* Server Connection */}
        <div className="flex items-center gap-2">
          <span 
            className="w-2 h-2 rounded-full transition-colors duration-400"
            style={{ backgroundColor: isConnected ? colors.sage : `${colors.charcoalLight}4d` }}
          />
          <span 
            className="transition-colors duration-400"
            style={{ color: isConnected ? colors.charcoalLight : `${colors.charcoalLight}80` }}
          >
            {isConnected ? 'Connected' : 'Connecting...'}
          </span>
        </div>

        {/* Hume.ai Connection (only show when active) */}
        {isActive && (
          <>
            <span style={{ color: `${colors.charcoalLight}4d` }}>|</span>
            <div className="flex items-center gap-2">
              <span 
                className="w-2 h-2 rounded-full transition-colors duration-400"
                style={{ backgroundColor: isHumeConnected ? colors.sage : colors.amber }}
              />
              <span 
                className="transition-colors duration-400"
                style={{ color: isHumeConnected ? colors.charcoalLight : `${colors.charcoalLight}80` }}
              >
                {isHumeConnected ? 'Audio Analysis Active' : 'Initializing...'}
              </span>
            </div>
          </>
        )}
      </div>

      {/* Error Message */}
      {error && (
        <div className="mt-2 px-5 py-3 glass rounded-xl border border-red-200/50">
          <p className="text-sm text-red-600 font-light">
            Something went wrong. Please try again or contact support.
          </p>
          <p className="text-sm text-red-600 font-light hidden">{error}</p>
        </div>
      )}
    </div>
  )
}
