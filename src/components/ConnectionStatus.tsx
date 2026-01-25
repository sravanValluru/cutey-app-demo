'use client'

interface ConnectionStatusProps {
  isConnected: boolean
  isHumeConnected: boolean
  isActive: boolean
  error: string | null
}

/**
 * ConnectionStatus - Shows connection and error states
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
      <div className="flex items-center gap-4 text-sm">
        {/* Server Connection */}
        <div className="flex items-center gap-2">
          <span className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-slate-300'}`} />
          <span className={isConnected ? 'text-slate-600' : 'text-slate-400'}>
            {isConnected ? 'Connected' : 'Connecting...'}
          </span>
        </div>

        {/* Hume.ai Connection (only show when active) */}
        {isActive && (
          <>
            <span className="text-slate-300">|</span>
            <div className="flex items-center gap-2">
              <span className={`w-2 h-2 rounded-full ${isHumeConnected ? 'bg-green-500' : 'bg-amber-400'}`} />
              <span className={isHumeConnected ? 'text-slate-600' : 'text-slate-400'}>
                {isHumeConnected ? 'Audio Analysis Active' : 'Initializing...'}
              </span>
            </div>
          </>
        )}
      </div>

      {/* Error Message */}
      {error && (
        <div className="mt-2 px-4 py-2 bg-red-50 border border-red-200 rounded-lg">
          <p className="text-sm text-red-600">{error}</p>
        </div>
      )}
    </div>
  )
}
