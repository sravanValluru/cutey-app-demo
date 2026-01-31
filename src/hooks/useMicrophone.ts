'use client'

import { useEffect, useState, useCallback, useRef } from 'react'
import { float32ToBase64, AUDIO_CONFIG } from '@/lib/audio/encoder'

interface UseMicrophoneOptions {
  onAudioChunk?: (base64Audio: string) => void
  sampleRate?: number
  chunkDurationMs?: number
}

interface UseMicrophoneReturn {
  isRecording: boolean
  isMuted: boolean
  isPermissionGranted: boolean | null
  permissionError: string | null
  startRecording: () => Promise<void>
  stopRecording: () => void
  toggleMute: () => void
}

/**
 * Custom hook for microphone access and audio streaming.
 */
export function useMicrophone(options: UseMicrophoneOptions = {}): UseMicrophoneReturn {
  const {
    onAudioChunk,
    sampleRate = AUDIO_CONFIG.SAMPLE_RATE,
    chunkDurationMs = AUDIO_CONFIG.CHUNK_DURATION_MS,
  } = options

  const [isRecording, setIsRecording] = useState(false)
  const [isMuted, setIsMuted] = useState(false)
  const [isPermissionGranted, setIsPermissionGranted] = useState<boolean | null>(null)
  const [permissionError, setPermissionError] = useState<string | null>(null)

  // Refs for audio processing
  const audioContextRef = useRef<AudioContext | null>(null)
  const mediaStreamRef = useRef<MediaStream | null>(null)
  const processorRef = useRef<ScriptProcessorNode | null>(null)
  const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null)
  const audioBufferRef = useRef<Float32Array[]>([])
  const chunkIntervalRef = useRef<NodeJS.Timeout | null>(null)
  const chunkCountRef = useRef(0)
  const actualSampleRateRef = useRef<number>(sampleRate)
  const isMutedRef = useRef(false)

  // Toggle mute - pauses audio processing without stopping the session
  const toggleMute = useCallback(() => {
    setIsMuted(prev => {
      const newValue = !prev
      isMutedRef.current = newValue
      console.log(`[useMicrophone] ${newValue ? '🔇 Muted' : '🔊 Unmuted'}`)
      return newValue
    })
  }, [])

  // Cleanup function
  const cleanup = useCallback(() => {
    console.log('[useMicrophone] 🧹 Cleaning up audio resources')
    
    if (chunkIntervalRef.current) {
      clearInterval(chunkIntervalRef.current)
      chunkIntervalRef.current = null
    }
    if (processorRef.current) {
      processorRef.current.disconnect()
      processorRef.current = null
    }
    if (sourceNodeRef.current) {
      sourceNodeRef.current.disconnect()
      sourceNodeRef.current = null
    }
    if (audioContextRef.current?.state !== 'closed') {
      audioContextRef.current?.close()
      audioContextRef.current = null
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach(track => track.stop())
      mediaStreamRef.current = null
    }
    audioBufferRef.current = []
  }, [])

  // Process accumulated audio buffer
  const processAudioBuffer = useCallback(() => {
    // Skip processing when muted - just discard the buffered audio
    if (isMutedRef.current) {
      audioBufferRef.current = []
      return
    }

    if (audioBufferRef.current.length === 0 || !onAudioChunk) {
      return
    }

    // Combine all chunks into one buffer
    const totalLength = audioBufferRef.current.reduce((sum, chunk) => sum + chunk.length, 0)
    const combined = new Float32Array(totalLength)
    let offset = 0
    for (const chunk of audioBufferRef.current) {
      combined.set(chunk, offset)
      offset += chunk.length
    }

    // Clear buffer
    audioBufferRef.current = []

    // Convert to base64 WAV with the actual sample rate
    const base64Audio = float32ToBase64(combined, actualSampleRateRef.current)
    chunkCountRef.current++
    
    // Log every chunk processing
    if (chunkCountRef.current % 5 === 1) {
      console.log(`[useMicrophone] 🔊 Processing chunk #${chunkCountRef.current}, samples: ${totalLength}, sampleRate: ${actualSampleRateRef.current}, WAV size: ${base64Audio.length}`)
    }
    
    onAudioChunk(base64Audio)
  }, [onAudioChunk])

  // Start recording
  const startRecording = useCallback(async () => {
    console.log('[useMicrophone] ▶️ startRecording called')
    
    if (isRecording) {
      console.log('[useMicrophone] ⚠️ Already recording, skipping')
      return
    }

    try {
      setPermissionError(null)
      chunkCountRef.current = 0

      // Check for browser support
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Microphone access is not supported in this browser')
      }

      console.log('[useMicrophone] 🎤 Requesting microphone permission...')
      
      // Request microphone permission
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: AUDIO_CONFIG.CHANNELS,
          sampleRate: { ideal: sampleRate },
          echoCancellation: true,
          noiseSuppression: true,
        },
      })

      console.log('[useMicrophone] ✅ Microphone permission granted')
      mediaStreamRef.current = stream

      // Log audio track settings
      const audioTrack = stream.getAudioTracks()[0]
      const settings = audioTrack.getSettings()
      console.log('[useMicrophone] 🔧 Audio track settings:', settings)

      setIsPermissionGranted(true)

      // Create audio context - let browser choose optimal sample rate
      const audioContext = new AudioContext()
      audioContextRef.current = audioContext
      actualSampleRateRef.current = audioContext.sampleRate
      console.log(`[useMicrophone] 🔧 AudioContext created, actual sampleRate: ${audioContext.sampleRate}`)

      // Create source from microphone stream
      const source = audioContext.createMediaStreamSource(stream)
      sourceNodeRef.current = source

      // Calculate buffer size for chunk duration (must be power of 2 between 256 and 16384)
      const idealBufferSize = Math.pow(2, Math.ceil(Math.log2(
        (audioContext.sampleRate * chunkDurationMs) / 1000
      )))
      // Cap buffer size to valid range for ScriptProcessorNode
      const bufferSize = Math.min(16384, Math.max(256, idealBufferSize))
      console.log(`[useMicrophone] 🔧 Buffer size: ${bufferSize} (ideal: ${idealBufferSize}), chunk duration: ${chunkDurationMs}ms`)

      // Use ScriptProcessorNode for audio processing
      const processor = audioContext.createScriptProcessor(bufferSize, 1, 1)
      processorRef.current = processor

      processor.onaudioprocess = (event) => {
        const inputData = event.inputBuffer.getChannelData(0)
        // Create a copy of the data (the buffer gets reused)
        audioBufferRef.current.push(new Float32Array(inputData))
      }

      // Connect nodes
      source.connect(processor)
      processor.connect(audioContext.destination)

      // Set up chunk interval
      chunkIntervalRef.current = setInterval(processAudioBuffer, chunkDurationMs)

      setIsRecording(true)
      console.log('[useMicrophone] ✅ Recording started successfully')

    } catch (error) {
      console.error('[useMicrophone] ❌ Error starting recording:', error)
      
      let errorMessage = 'Failed to access microphone'
      if (error instanceof Error) {
        if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') {
          errorMessage = 'Microphone permission denied. Please allow microphone access.'
          setIsPermissionGranted(false)
        } else if (error.name === 'NotFoundError') {
          errorMessage = 'No microphone found. Please connect a microphone.'
        } else {
          errorMessage = error.message
        }
      }
      
      setPermissionError(errorMessage)
      cleanup()
    }
  }, [isRecording, sampleRate, chunkDurationMs, processAudioBuffer, cleanup])

  // Stop recording
  const stopRecording = useCallback(() => {
    console.log('[useMicrophone] ⏹️ stopRecording called')
    
    if (!isRecording) {
      console.log('[useMicrophone] ⚠️ Not recording, skipping')
      return
    }

    // Process any remaining audio (only if not muted)
    processAudioBuffer()

    console.log(`[useMicrophone] 📊 Total chunks processed: ${chunkCountRef.current}`)
    
    setIsRecording(false)
    // Reset mute state when stopping
    setIsMuted(false)
    isMutedRef.current = false
    cleanup()
    console.log('[useMicrophone] ✅ Recording stopped')
  }, [isRecording, processAudioBuffer, cleanup])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      cleanup()
    }
  }, [cleanup])

  return {
    isRecording,
    isMuted,
    isPermissionGranted,
    permissionError,
    startRecording,
    stopRecording,
    toggleMute,
  }
}
