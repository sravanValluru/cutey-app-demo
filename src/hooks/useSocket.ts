'use client'

import { useEffect, useState, useCallback, useRef } from 'react'
import { io, Socket } from 'socket.io-client'
import type { CueUpdate, CueType, ServerToClientEvents, ClientToServerEvents } from '@/lib/socket/types'

type TypedClientSocket = Socket<ServerToClientEvents, ClientToServerEvents>

interface UseSocketReturn {
  isConnected: boolean
  isHumeConnected: boolean
  currentCue: CueType
  cooldownRemaining: number
  error: string | null
  startListening: () => void
  stopListening: () => void
  sendAudioChunk: (base64Audio: string) => void
}

/**
 * Custom hook for socket.io connection management.
 */
export function useSocket(): UseSocketReturn {
  const [isConnected, setIsConnected] = useState(false)
  const [isHumeConnected, setIsHumeConnected] = useState(false)
  const [currentCue, setCurrentCue] = useState<CueType>('NEUTRAL')
  const [cooldownRemaining, setCooldownRemaining] = useState(0)
  const [error, setError] = useState<string | null>(null)
  
  const socketRef = useRef<TypedClientSocket | null>(null)
  const initializingRef = useRef(false)
  const audioChunkCountRef = useRef(0)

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
    cooldownRemaining,
    error,
    startListening,
    stopListening,
    sendAudioChunk,
  }
}
