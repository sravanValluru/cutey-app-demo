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
    isPermissionGranted,
    permissionError,
    startRecording,
    stopRecording,
  } = useMicrophone({
    onAudioChunk: sendAudioChunk,
  })

  // Combined error state
  const error = socketError || permissionError

  // Handle toggle listening with debounce protection
  const handleToggle = useCallback(async () => {
    // Prevent rapid toggling
    if (isTogglingRef.current) {
      console.log('[Page] Toggle in progress, ignoring')
      return
    }
    
    isTogglingRef.current = true
    
    try {
      if (isActive) {
        // Stop
        console.log('[Page] Stopping...')
        stopListening()
        stopRecording()
        setIsActive(false)
      } else {
        // Start
        console.log('[Page] Starting...')
        setIsActive(true)
        startListening()
        await startRecording()
      }
    } finally {
      // Add a small delay before allowing next toggle
      setTimeout(() => {
        isTogglingRef.current = false
      }, 500)
    }
  }, [isActive, startListening, stopListening, startRecording, stopRecording])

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
    <main className="min-h-screen bg-gradient-to-b from-slate-50 to-slate-100">
      {/* Header */}
      <header className="pt-8 pb-4 text-center">
        <h1 className="text-xl font-medium text-slate-600 tracking-wide">
          Voice-Empathy Companion
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Therapist Support Tool
        </p>
      </header>

      {/* Main Content */}
      <div className="flex flex-col items-center justify-center px-6 py-12">
        {/* Cue Display - Central Visual */}
        <div className="mb-12">
          <CueDisplay
            cue={currentCue}
            isListening={isActive && isRecording}
            cooldownRemaining={cooldownRemaining}
          />
        </div>

        {/* Microphone Button */}
        <div className="mb-8">
          <MicButton
            isRecording={isActive && isRecording}
            isConnected={isConnected}
            isPermissionGranted={isPermissionGranted}
            onToggle={handleToggle}
          />
        </div>

        {/* Status Information */}
        <ConnectionStatus
          isConnected={isConnected}
          isHumeConnected={isHumeConnected}
          isActive={isActive}
          error={error}
        />

        {/* Instructions */}
        {!isActive && isConnected && (
          <p className="mt-8 text-sm text-slate-400 text-center max-w-xs">
            Click the microphone button to start listening to the session
          </p>
        )}
      </div>

      {/* Footer */}
      <footer className="fixed bottom-0 left-0 right-0 py-4 text-center">
        <p className="text-xs text-slate-300">
          Designed for therapeutic presence
        </p>
      </footer>
    </main>
  )
}
