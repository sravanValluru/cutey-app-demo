'use client'

import { useCallback, useEffect, useState, useRef } from 'react'
import { useSocket } from '@/hooks/useSocket'
import { useMicrophone } from '@/hooks/useMicrophone'
import { CueDisplay } from '@/components/CueDisplay'
import { MicButton } from '@/components/MicButton'
import { ConnectionStatus } from '@/components/ConnectionStatus'

/**
 * Voice-Empathy Companion - Main Page
 * 
 * A therapist-facing support tool that displays calm, minimal cues
 * based on client voice patterns.
 */
export default function Home() {
  const [isActive, setIsActive] = useState(false)
  const isTogglingRef = useRef(false)
  
  // Socket connection for real-time communication
  const {
    isConnected,
    isHumeConnected,
    currentCue,
    cooldownRemaining,
    error: socketError,
    startListening,
    stopListening,
    sendAudioChunk,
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
      toggleMute()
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
  }, [isActive, toggleMute, startListening, startRecording])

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
          {/* Cue Display - Central Visual with integrated mic */}
          <CueDisplay
            cue={currentCue}
            isListening={isActive && isRecording}
            isMuted={isMuted}
            cooldownRemaining={cooldownRemaining}
            onToggle={handleMicCircleClick}
            isConnected={isConnected}
            isPermissionGranted={isPermissionGranted}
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
    </main>
  )
}
