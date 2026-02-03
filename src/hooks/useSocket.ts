'use client'

import { useEffect, useState, useCallback, useRef } from 'react'
import { io, Socket } from 'socket.io-client'
import type { CueUpdate, CueType, ModeType, ServerToClientEvents, ClientToServerEvents, SessionStartedData, SessionRemainingData } from '@/lib/socket/types'

type TypedClientSocket = Socket<ServerToClientEvents, ClientToServerEvents>

interface UseSocketReturn {
  isConnected: boolean
  isHumeConnected: boolean
  currentCue: CueType
  mode: ModeType
  pendingMode: ModeType | null
  cooldownRemaining: number
  error: string | null
  sessionTimeoutAt: number | null
  sessionRemainingMs: number | null
  hasSessionTimedOut: boolean
  startListening: () => void
  stopListening: () => void
  notifyMuted: () => void
  notifyUnmuted: () => void
  sendAudioChunk: (base64Audio: string) => void
  resetSessionTimeout: () => void
  setMode: (mode: ModeType) => Promise<boolean>
}

/**
 * Custom hook for socket.io connection management.
 */
export function useSocket(): UseSocketReturn {
  const [isConnected, setIsConnected] = useState(false)
  const [isHumeConnected, setIsHumeConnected] = useState(false)
  const [currentCue, setCurrentCue] = useState<CueType>('NEUTRAL')
  const [mode, setModeState] = useState<ModeType>('demo')
  const [pendingMode, setPendingMode] = useState<ModeType | null>(null)
  const [cooldownRemaining, setCooldownRemaining] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [sessionTimeoutAt, setSessionTimeoutAt] = useState<number | null>(null)
  const [sessionRemainingMs, setSessionRemainingMs] = useState<number | null>(null)
  const [hasSessionTimedOut, setHasSessionTimedOut] = useState(false)
  
  const socketRef = useRef<TypedClientSocket | null>(null)
  const initializingRef = useRef(false)
  const audioChunkCountRef = useRef(0)
  const modeRequestRef = useRef<{
    mode: ModeType
    resolve: (ok: boolean) => void
    timer: NodeJS.Timeout | null
  } | null>(null)

  // Initialize socket connection
  useEffect(() => {
    if (initializingRef.current) return
    initializingRef.current = true

    console.log('[useSocket] 🔌 Initializing socket connection...')

    const initSocket = async () => {
      try {
        // First, trigger socket.io initialization on the server
        console.log('[useSocket] 📡 Calling /api/socket to init server...')
        try {
          const initResponse = await fetch('/api/socket')
          const initData = await initResponse.json().catch(() => ({}))
          
          if (initResponse.ok) {
            console.log('[useSocket] ✅ Server init successful:', initData)
          } else {
            console.warn('[useSocket] ⚠️ Server init returned:', initResponse.status, initData)
          }
        } catch (initError) {
          console.warn('[useSocket] ⚠️ Init request failed:', initError)
        }

        // Create socket connection
        console.log('[useSocket] 🔗 Creating socket.io connection...')
        const socket: TypedClientSocket = io({
          path: '/my_socket_io',
          transports: ['websocket', 'polling'],
          reconnection: true,
          reconnectionAttempts: 10,
          reconnectionDelay: 1000,
          reconnectionDelayMax: 5000,
        })

        socketRef.current = socket

        // Connection events
        socket.on('connect', () => {
          console.log('[useSocket] ✅ Connected to server, socket id:', socket.id)
          setIsConnected(true)
          setError(null)
        })

        socket.on('disconnect', (reason) => {
          console.log('[useSocket] ❌ Disconnected:', reason)
          setIsConnected(false)
          setIsHumeConnected(false)
        })

        socket.on('connect_error', (err) => {
          console.error('[useSocket] ❌ Connection error:', err.message)
          setError(`Connection error: ${err.message}`)
        })

        // Custom events
        socket.on('cue-update', (data: CueUpdate) => {
          console.log('[useSocket] 🎯 Cue update received:', data)
          setCurrentCue(data.cue)
          setCooldownRemaining(data.cooldown_remaining_sec)
        })

        socket.on('connection-status', (data) => {
          console.log('[useSocket] 📊 Connection status:', data)
          setIsHumeConnected(data.humeConnected)
        })

        socket.on('error', (data) => {
          console.error('[useSocket] ❌ Server error:', data.message)
          setError(data.message)
        })

        // Mode switching events
        socket.on('mode-set', (data) => {
          console.log('[useSocket] 🎛️ Mode set:', data.mode)
          setModeState(data.mode)
          setPendingMode(null)
          if (modeRequestRef.current && modeRequestRef.current.mode === data.mode) {
            if (modeRequestRef.current.timer) {
              clearTimeout(modeRequestRef.current.timer)
            }
            modeRequestRef.current.resolve(true)
            modeRequestRef.current = null
          }
        })

        socket.on('mode-error', (data) => {
          console.warn('[useSocket] ⚠️ Mode error:', data.message)
          setPendingMode(null)
          if (modeRequestRef.current) {
            if (modeRequestRef.current.timer) {
              clearTimeout(modeRequestRef.current.timer)
            }
            modeRequestRef.current.resolve(false)
            modeRequestRef.current = null
          }
        })

        // Session timing events
        socket.on('session-started', (data: SessionStartedData) => {
          console.log('[useSocket] ⏱️ Session started, timeout at:', new Date(data.timeoutAt).toISOString())
          setSessionTimeoutAt(data.timeoutAt)
          setSessionRemainingMs(null)
          setHasSessionTimedOut(false)
        })

        socket.on('session-remaining', (data: SessionRemainingData) => {
          const remainingMs = Math.max(0, data.remainingMs)
          if (remainingMs === 0) {
            setSessionTimeoutAt(null)
            setSessionRemainingMs(0)
            return
          }
          setSessionTimeoutAt(null)
          setSessionRemainingMs(remainingMs)
          setHasSessionTimedOut(false)
        })

        socket.on('session-timeout', () => {
          console.log('[useSocket] ⏰ Session timed out by server')
          setSessionTimeoutAt(null)
          setHasSessionTimedOut(true)
          setIsHumeConnected(false)
        })

      } catch (err) {
        console.error('[useSocket] ❌ Initialization error:', err)
        setError(err instanceof Error ? err.message : 'Failed to connect')
      }
    }

    initSocket()

    // Cleanup on unmount
    return () => {
      console.log('[useSocket] 🧹 Cleaning up socket connection')
      if (socketRef.current) {
        socketRef.current.disconnect()
        socketRef.current = null
      }
      if (modeRequestRef.current?.timer) {
        clearTimeout(modeRequestRef.current.timer)
      }
    }
  }, [])

  // Start listening
  const startListening = useCallback(() => {
    console.log('[useSocket] ▶️ startListening called')
    if (socketRef.current?.connected) {
      console.log('[useSocket] 📤 Emitting start-listening event')
      socketRef.current.emit('start-listening')
      audioChunkCountRef.current = 0
    } else {
      console.error('[useSocket] ❌ Cannot start - not connected')
      setError('Not connected to server')
    }
  }, [])

  // Stop listening
  const stopListening = useCallback(() => {
    console.log('[useSocket] ⏹️ stopListening called')
    console.log('[useSocket] 📊 Total audio chunks sent this session:', audioChunkCountRef.current)
    if (socketRef.current?.connected) {
      console.log('[useSocket] 📤 Emitting stop-listening event')
      socketRef.current.emit('stop-listening')
    }
    // Reset session timing state
    setSessionTimeoutAt(null)
    setSessionRemainingMs(null)
  }, [])

  // Notify server that session is muted
  const notifyMuted = useCallback(() => {
    if (socketRef.current?.connected) {
      socketRef.current.emit('mute-session')
    }
  }, [])

  // Notify server that session is unmuted
  const notifyUnmuted = useCallback(() => {
    if (socketRef.current?.connected) {
      socketRef.current.emit('unmute-session')
    }
  }, [])

  // Reset session timeout state (for starting a new session after timeout)
  const resetSessionTimeout = useCallback(() => {
    console.log('[useSocket] 🔄 Resetting session timeout state')
    setHasSessionTimedOut(false)
    setSessionTimeoutAt(null)
    setSessionRemainingMs(null)
  }, [])

  // Request mode switch and wait for confirmation
  const setMode = useCallback((requestedMode: ModeType) => {
    return new Promise<boolean>((resolve) => {
      if (!socketRef.current?.connected) {
        console.error('[useSocket] ❌ Cannot set mode - not connected')
        resolve(false)
        return
      }

      if (modeRequestRef.current?.timer) {
        clearTimeout(modeRequestRef.current.timer)
      }

      setPendingMode(requestedMode)
      socketRef.current.emit('set-mode', { mode: requestedMode })

      const timer = setTimeout(() => {
        if (modeRequestRef.current?.mode === requestedMode) {
          console.warn('[useSocket] ⏱️ Mode set timed out')
          setPendingMode(null)
          modeRequestRef.current?.resolve(false)
          modeRequestRef.current = null
        }
      }, 2000)

      modeRequestRef.current = {
        mode: requestedMode,
        resolve,
        timer,
      }
    })
  }, [])

  // Send audio chunk
  const sendAudioChunk = useCallback((base64Audio: string) => {
    if (socketRef.current?.connected) {
      audioChunkCountRef.current++
      // Log every 10th chunk to avoid spam
      if (audioChunkCountRef.current % 10 === 1) {
        console.log(`[useSocket] 🎤 Sending audio chunk #${audioChunkCountRef.current}, size: ${base64Audio.length} chars`)
      }
      socketRef.current.emit('audio-chunk', base64Audio)
    }
  }, [])

  return {
    isConnected,
    isHumeConnected,
    currentCue,
    mode,
    pendingMode,
    cooldownRemaining,
    error,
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
  }
}
