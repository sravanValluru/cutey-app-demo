'use client'

import { useCallback, useEffect, useState, useRef } from 'react'
import { useSocket } from '@/hooks/useSocket'
import { useMicrophone } from '@/hooks/useMicrophone'
import { useSessionTimer } from '@/hooks/useSessionTimer'
import { CueDisplay } from '@/components/CueDisplay'
import { MicButton } from '@/components/MicButton'
import { ConnectionStatus } from '@/components/ConnectionStatus'
import { SessionEndedModal } from '@/components/SessionEndedModal'
import { ModeToggle } from '@/components/ModeToggle'
import { Toast } from '@/components/Toast'
import type { ModeType } from '@/lib/socket/types'

/**
 * Voice-Empathy Companion - Main Page
 * 
 * A therapist-facing support tool that displays calm, minimal cues
 * based on client voice patterns.
 */
export default function Home() {
  const [isActive, setIsActive] = useState(false)
  const isTogglingRef = useRef(false)
  const [toast, setToast] = useState<{ message: string; variant?: 'success' | 'warning' } | null>(null)
  const [modeLoading, setModeLoading] = useState(false)
  const [lastRequestedMode, setLastRequestedMode] = useState<ModeType | null>(null)
  const toastTimerRef = useRef<NodeJS.Timeout | null>(null)
  const initialModeSetRef = useRef(false)
  
  // Socket connection for real-time communication
  const {
    isConnected,
    isHumeConnected,
    currentCue,
    mode,
    pendingMode,
    cooldownRemaining,
    error: socketError,
    sessionTimeoutAt,
    sessionRemainingMs,
    hasSessionTimedOut,
    startListening,
    stopListening,
    notifyMuted,
    notifyUnmuted,
    sendAudioChunk,
    resetSessionTimeout,
    setMode,
  } = useSocket()

  // Microphone capture
  const {
    isRecording,
    isMuted,
    isPermissionGranted,
    permissionError,
    startRecording,
    stopRecording,
    toggleMute,
  } = useMicrophone({
    onAudioChunk: sendAudioChunk,
  })

  // Combined error state
  const error = socketError || permissionError

  const showToast = useCallback((message: string, variant: 'success' | 'warning' = 'success') => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current)
    }
    setToast({ message, variant })
    toastTimerRef.current = setTimeout(() => {
      setToast(null)
    }, 2000)
  }, [])

  // Session timer for countdown display
  const { isWarning, formattedTime } = useSessionTimer(
    sessionTimeoutAt,
    sessionRemainingMs,
    isActive && isRecording,
    isMuted
  )

  // Handle server-side timeout - stop recording when server times out
  useEffect(() => {
    if (hasSessionTimedOut && isActive) {
      console.log('[Page] Session timed out by server, stopping recording...')
      stopRecording()
      setIsActive(false)
    }
  }, [hasSessionTimedOut, isActive, stopRecording])

  // Set initial mode to demo when connected
  useEffect(() => {
    if (!isConnected || initialModeSetRef.current) return
    initialModeSetRef.current = true
    setMode('demo')
  }, [isConnected, setMode])

  // Cleanup toast timer on unmount
  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current)
      }
    }
  }, [])

  // Determine background state class based on current state
  const getBackgroundStateClass = () => {
    if (!isActive || !isRecording) return 'bg-state-default'
    // When muted, use default background (session still active but paused)
    if (isMuted) return 'bg-state-default'
    if (currentCue === 'GROUND') return 'bg-state-ground'
    if (currentCue === 'VALIDATE') return 'bg-state-validate'
    if (currentCue === 'REFRAME') return 'bg-state-reframe'
    return 'bg-state-listening'
  }

  // Handle mic circle click - start session or toggle mute
  const handleMicCircleClick = useCallback(async () => {
    // Prevent rapid toggling
    if (isTogglingRef.current) {
      console.log('[Page] Toggle in progress, ignoring')
      return
    }
    
    if (isActive) {
      // Session is active - toggle mute
      console.log('[Page] Toggling mute...')
      const willMute = !isMuted
      toggleMute()
      if (willMute) {
        notifyMuted()
      } else {
        notifyUnmuted()
      }
    } else {
      // Session not active - start it
      isTogglingRef.current = true
      
      try {
        console.log('[Page] Starting session...')
        setIsActive(true)
        startListening()
        await startRecording()
      } finally {
        setTimeout(() => {
          isTogglingRef.current = false
        }, 500)
      }
    }
  }, [isActive, isMuted, toggleMute, notifyMuted, notifyUnmuted, startListening, startRecording])

  // Handle stop button click - fully stop the session
  const handleStopClick = useCallback(() => {
    // Prevent rapid toggling
    if (isTogglingRef.current) {
      console.log('[Page] Toggle in progress, ignoring')
      return
    }
    
    isTogglingRef.current = true
    
    console.log('[Page] Stopping session...')
    stopListening()
    stopRecording()
    setIsActive(false)
    
    setTimeout(() => {
      isTogglingRef.current = false
    }, 500)
  }, [stopListening, stopRecording])

  // Handle starting a new session after timeout
  const handleStartNewSession = useCallback(() => {
    console.log('[Page] Starting new session after timeout...')
    resetSessionTimeout()
  }, [resetSessionTimeout])

  // Handle mode switching with confirmation
  const handleModeChange = useCallback(async (nextMode: ModeType) => {
    if (modeLoading || pendingMode || nextMode === mode) return

    setLastRequestedMode(nextMode)
    const start = Date.now()
    setModeLoading(true)

    const ok = await setMode(nextMode)

    const elapsed = Date.now() - start
    const remaining = Math.max(0, 200 - elapsed)
    setTimeout(() => {
      setModeLoading(false)
      if (ok) {
        showToast(`Mode: ${nextMode === 'demo' ? 'Demo' : 'Normal'}`)
      } else {
        showToast('Unable to switch mode - try reconnecting', 'warning')
      }
    }, remaining)
  }, [modeLoading, pendingMode, mode, setMode, showToast])

  // Cleanup on unmount only
  useEffect(() => {
    return () => {
      // Only cleanup if we were actually active
      if (isActive) {
        stopListening()
        stopRecording()
      }
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <main 
      className={`
        min-h-screen ambient-bg
        flex items-center justify-center
        transition-all duration-[2500ms] ease-smooth
        ${getBackgroundStateClass()}
      `}
    >
      <div className="relative z-10 w-[90%] max-w-[480px] animate-fade-in">
        {/* Main Content */}
        <div className="flex flex-col items-center justify-center py-12">
          {/* Mode Toggle */}
          <div className="mb-6">
            <ModeToggle
              mode={mode}
              pendingMode={pendingMode || (modeLoading ? lastRequestedMode : null)}
              onChange={handleModeChange}
            />
          </div>

          {/* Cue Display - Central Visual with integrated mic */}
          <CueDisplay
            cue={currentCue}
            isListening={isActive && isRecording}
            isMuted={isMuted}
            cooldownRemaining={cooldownRemaining}
            onToggle={handleMicCircleClick}
            isConnected={isConnected}
            isPermissionGranted={isPermissionGranted}
            remainingTime={formattedTime}
            isTimeWarning={isWarning}
          />

          {/* Stop Button - Only visible when recording */}
          <div className="mt-8">
            <MicButton
              isRecording={isActive && isRecording}
              isConnected={isConnected}
              isPermissionGranted={isPermissionGranted}
              onToggle={handleStopClick}
            />
          </div>

          {/* Connection Status - Subtle display */}
          <div className="mt-6">
            <ConnectionStatus
              isConnected={isConnected}
              isHumeConnected={isHumeConnected}
              isActive={isActive}
              error={error}
            />
          </div>
        </div>
      </div>

      {toast && <Toast message={toast.message} variant={toast.variant} />}

      {/* Session Ended Modal */}
      <SessionEndedModal
        isOpen={hasSessionTimedOut}
        onStartNew={handleStartNewSession}
      />
    </main>
  )
}
