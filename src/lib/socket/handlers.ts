import type { TypedSocketIOServer, TypedSocket, CueUpdate, ModeType } from './types'
import { createHumeConnection, HumeConnection } from '@/lib/hume/connection'
import type { ProsodyPrediction } from '@/lib/hume/types'
import { cleanupSession as cleanupEngineSession, setSessionMode } from '@/lib/empathy/engine'

// Get max session time from env (default 5 minutes)
const MAX_SESSION_TIME_MIN = parseInt(process.env.NEXT_PUBLIC_MAX_SESSION_TIME_MIN || '5', 10)
const MAX_SESSION_TIME_MS = MAX_SESSION_TIME_MIN * 60 * 1000

// Store per-session state
interface SessionState {
  humeConnection: HumeConnection | null
  isListening: boolean
  audioChunksReceived: number
  startedAt: number | null
  timeoutAt: number | null
  timeoutTimer: NodeJS.Timeout | null
  elapsedActiveMs: number
  isMuted: boolean
  mode: ModeType
}

const sessions = new Map<string, SessionState>()

/**
 * Set up socket.io event handlers.
 */
export function setupHandlers(io: TypedSocketIOServer): void {
  io.on('connection', (socket: TypedSocket) => {
    const sessionId = generateSessionId()
    socket.data.sessionId = sessionId

    // Initialize session state
    sessions.set(sessionId, {
      humeConnection: null,
      isListening: false,
      audioChunksReceived: 0,
      startedAt: null,
      timeoutAt: null,
      timeoutTimer: null,
      elapsedActiveMs: 0,
      isMuted: false,
      mode: 'demo',
    })

    console.log(`[handlers] ✅ Client connected: ${socket.id}, session: ${sessionId}`)

    // Send initial connection status
    socket.emit('connection-status', {
      connected: true,
      humeConnected: false,
    })

    // Send initial neutral cue
    const initialCue: CueUpdate = {
      cue: 'NEUTRAL',
      cooldown_remaining_sec: 0,
    }
    socket.emit('cue-update', initialCue)

    const getRemainingMs = (session: SessionState) => {
      const activeElapsed = session.startedAt ? Date.now() - session.startedAt : 0
      return Math.max(0, MAX_SESSION_TIME_MS - session.elapsedActiveMs - activeElapsed)
    }

    const clearSessionTimer = (session: SessionState) => {
      if (session.timeoutTimer) {
        clearTimeout(session.timeoutTimer)
        session.timeoutTimer = null
      }
      session.timeoutAt = null
    }

    const startSessionTimer = (session: SessionState) => {
      const remainingMs = getRemainingMs(session)
      if (remainingMs <= 0) {
        return 0
      }
      session.timeoutAt = Date.now() + remainingMs
      session.timeoutTimer = setTimeout(() => {
        console.log(`[handlers] ⏰ Session ${sessionId} timed out after ${MAX_SESSION_TIME_MIN} minutes`)

        // Emit timeout event to client
        socket.emit('session-timeout')

        // Stop the session
        session.isListening = false
        session.startedAt = null
        session.elapsedActiveMs = 0
        session.isMuted = false
        clearSessionTimer(session)

        // Disconnect Hume
        if (session.humeConnection) {
          console.log(`[handlers] 🔌 Disconnecting Hume for timed out session ${sessionId}`)
          session.humeConnection.disconnect()
          session.humeConnection = null
        }

        // Reset engine state
        cleanupEngineSession(sessionId)

        socket.emit('connection-status', {
          connected: true,
          humeConnected: false,
        })

        // Reset to neutral cue
        socket.emit('cue-update', {
          cue: 'NEUTRAL',
          cooldown_remaining_sec: 0,
        })
      }, remainingMs)

      return remainingMs
    }

    // Handle start listening
    socket.on('start-listening', () => {
      console.log(`[handlers] ▶️ start-listening received for session: ${sessionId}`)
      
      const session = sessions.get(sessionId)
      if (!session) {
        console.error(`[handlers] ❌ Session ${sessionId} not found`)
        return
      }

      if (session.isListening) {
        console.log(`[handlers] ⚠️ Session ${sessionId} already listening`)
        return
      }

      session.isListening = true
      session.audioChunksReceived = 0
      session.startedAt = Date.now()
      session.elapsedActiveMs = 0
      session.isMuted = false

      // Initialize engine state and mode
      setSessionMode(sessionId, session.mode)

      const remainingMs = startSessionTimer(session)

      // Emit session-started with timing info
      if (session.timeoutAt) {
        socket.emit('session-started', {
          timeoutAt: session.timeoutAt,
          maxDurationMs: MAX_SESSION_TIME_MS,
        })
      }

      console.log(`[handlers] 🎯 Session ${sessionId} marked as listening (max ${MAX_SESSION_TIME_MIN} min, remaining ${Math.ceil(remainingMs / 1000)}s)`)

      // Create Hume connection
      console.log(`[handlers] 🔗 Creating Hume connection for session: ${sessionId}`)
      const humeConnection = createHumeConnection(
        // onProsodyResult
        (predictions: ProsodyPrediction[]) => {
          console.log(`[handlers] 📊 Received prosody result for session ${sessionId}, predictions: ${predictions.length}`)
          handleProsodyResult(socket, sessionId, predictions)
        },
        // onError
        (error: string) => {
          console.error(`[handlers] ❌ Hume error for session ${sessionId}: ${error}`)
          socket.emit('error', { message: error })
        },
        // onConnectionChange
        (connected: boolean) => {
          console.log(`[handlers] 🔌 Hume connection status for session ${sessionId}: ${connected ? 'connected' : 'disconnected'}`)
          socket.emit('connection-status', {
            connected: true,
            humeConnected: connected,
          })
        }
      )

      if (humeConnection) {
        session.humeConnection = humeConnection
        console.log(`[handlers] 🚀 Connecting to Hume.ai...`)
        humeConnection.connect()
      } else {
        console.error(`[handlers] ❌ Failed to create Hume connection - check HUME_API_KEY`)
        socket.emit('error', { message: 'Failed to create Hume.ai connection - API key may be missing' })
      }
    })

    // Handle mode switching
    socket.on('set-mode', (data: { mode?: ModeType }) => {
      const session = sessions.get(sessionId)
      if (!session) {
        console.error(`[handlers] ❌ Session ${sessionId} not found for set-mode`)
        socket.emit('mode-error', { message: 'Session not found' })
        return
      }

      const mode = data?.mode
      if (mode !== 'demo' && mode !== 'normal') {
        console.warn(`[handlers] ⚠️ Invalid mode requested for session ${sessionId}: ${String(mode)}`)
        socket.emit('mode-error', { message: 'Invalid mode' })
        return
      }

      session.mode = mode
      setSessionMode(sessionId, mode)
      socket.emit('mode-set', { mode })
    })

    // Handle mute - pause session timer
    socket.on('mute-session', () => {
      const session = sessions.get(sessionId)
      if (!session) {
        console.error(`[handlers] ❌ Session ${sessionId} not found for mute`)
        return
      }
      if (!session.isListening || session.isMuted) {
        return
      }

      if (session.startedAt) {
        session.elapsedActiveMs += Date.now() - session.startedAt
        session.startedAt = null
      }
      session.isMuted = true
      clearSessionTimer(session)

      const remainingMs = getRemainingMs(session)
      socket.emit('session-remaining', { remainingMs })
      console.log(`[handlers] 🔇 Session ${sessionId} muted, remaining ${Math.ceil(remainingMs / 1000)}s`)
    })

    // Handle unmute - resume session timer
    socket.on('unmute-session', () => {
      const session = sessions.get(sessionId)
      if (!session) {
        console.error(`[handlers] ❌ Session ${sessionId} not found for unmute`)
        return
      }
      if (!session.isListening || !session.isMuted) {
        return
      }

      session.startedAt = Date.now()
      session.isMuted = false

      const remainingMs = startSessionTimer(session)
      if (session.timeoutAt) {
        socket.emit('session-started', {
          timeoutAt: session.timeoutAt,
          maxDurationMs: MAX_SESSION_TIME_MS,
        })
      } else {
        socket.emit('session-remaining', { remainingMs })
      }
      console.log(`[handlers] 🔊 Session ${sessionId} unmuted, remaining ${Math.ceil(remainingMs / 1000)}s`)
    })

    // Handle stop listening
    socket.on('stop-listening', () => {
      console.log(`[handlers] ⏹️ stop-listening received for session: ${sessionId}`)
      
      const session = sessions.get(sessionId)
      if (!session) {
        console.error(`[handlers] ❌ Session ${sessionId} not found`)
        return
      }

      console.log(`[handlers] 📊 Session ${sessionId} stats: ${session.audioChunksReceived} audio chunks received`)
      session.isListening = false
      session.startedAt = null
      session.elapsedActiveMs = 0
      session.isMuted = false

      // Clear timeout timer
      clearSessionTimer(session)
      console.log(`[handlers] ⏰ Cleared timeout timer for session ${sessionId}`)

      // Disconnect Hume
      if (session.humeConnection) {
        console.log(`[handlers] 🔌 Disconnecting Hume for session ${sessionId}`)
        session.humeConnection.disconnect()
        session.humeConnection = null
      }

      // Reset engine state for this session
      cleanupEngineSession(sessionId)

      socket.emit('connection-status', {
        connected: true,
        humeConnected: false,
      })

      // Reset to neutral cue
      socket.emit('cue-update', {
        cue: 'NEUTRAL',
        cooldown_remaining_sec: 0,
      })
      
      console.log(`[handlers] ✅ Session ${sessionId} stopped listening`)
    })

    // Handle audio chunks
    socket.on('audio-chunk', (data: string) => {
      const session = sessions.get(sessionId)
      if (!session) {
        console.error(`[handlers] ❌ Session ${sessionId} not found for audio chunk`)
        return
      }
      
      if (!session.isListening) {
        console.warn(`[handlers] ⚠️ Received audio chunk but session ${sessionId} is not listening`)
        return
      }

      if (session.isMuted) {
        console.warn(`[handlers] ⚠️ Received audio chunk but session ${sessionId} is muted`)
        return
      }
      
      if (!session.humeConnection) {
        console.warn(`[handlers] ⚠️ Received audio chunk but no Hume connection for session ${sessionId}`)
        return
      }
      
      // Check if session has exceeded time limit (extra safety check)
      const activeElapsed = session.startedAt ? Date.now() - session.startedAt : 0
      if (session.elapsedActiveMs + activeElapsed >= MAX_SESSION_TIME_MS) {
        console.warn(`[handlers] ⚠️ Rejecting audio chunk - session ${sessionId} has exceeded time limit`)
        return
      }

      session.audioChunksReceived++
      
      // Log every 10th chunk
      if (session.audioChunksReceived % 10 === 1) {
        const isHumeConnected = session.humeConnection.isConnected()
        console.log(`[handlers] 🎤 Audio chunk #${session.audioChunksReceived} for session ${sessionId}, size: ${data.length}, Hume connected: ${isHumeConnected}`)
      }

      // Forward to Hume.ai
      session.humeConnection.sendAudio(data)
    })

    // Handle disconnect
    socket.on('disconnect', (reason) => {
      console.log(`[handlers] ❌ Client disconnected: ${socket.id}, reason: ${reason}`)
      
      const session = sessions.get(sessionId)
      if (session) {
        console.log(`[handlers] 📊 Final session ${sessionId} stats: ${session.audioChunksReceived} audio chunks received`)
        clearSessionTimer(session)
        session.startedAt = null
        session.elapsedActiveMs = 0
        session.isMuted = false
        if (session.humeConnection) {
          session.humeConnection.disconnect()
        }
        sessions.delete(sessionId)
      }
      
      cleanupEngineSession(sessionId)
    })

    // Handle errors
    socket.on('error', (error) => {
      console.error(`[handlers] ❌ Socket error for ${socket.id}:`, error)
    })
  })

  console.log('[handlers] ✅ Event handlers configured')
}

/**
 * Handle prosody results from Hume.ai.
 */
function handleProsodyResult(
  socket: TypedSocket,
  sessionId: string,
  predictions: ProsodyPrediction[]
): void {
  console.log(`\n${'='.repeat(80)}`)
  console.log(`[handlers] 🧠 HUME RESPONSE for session ${sessionId.slice(-8)}`)
  console.log(`${'='.repeat(80)}`)
  
  if (predictions.length === 0) {
    console.log(`[handlers] ⚠️ No predictions in result`)
    return
  }
  
  // Log prediction details
  const prediction = predictions[predictions.length - 1] // Use last prediction like engine does
  console.log(`[handlers] 📊 Prediction count: ${predictions.length}`)
  console.log(`[handlers] 📊 Time range: ${prediction.time.begin.toFixed(3)}s - ${prediction.time.end.toFixed(3)}s (duration: ${((prediction.time.end - prediction.time.begin) * 1000).toFixed(0)}ms)`)
  console.log(`[handlers] 📊 Total emotions: ${prediction.emotions.length}`)
  
  // Log ALL emotions sorted by score (for debugging)
  const sortedEmotions = [...prediction.emotions].sort((a, b) => b.score - a.score)
  console.log(`[handlers] 🎭 TOP 10 EMOTIONS:`)
  sortedEmotions.slice(0, 10).forEach((e, i) => {
    console.log(`[handlers]    ${i + 1}. ${e.name.padEnd(20)} ${e.score.toFixed(4)} ${'█'.repeat(Math.round(e.score * 20))}`)
  })
  
  // Log specific emotions used by the engine
  const tensionEmotions = ['Anxiety', 'Fear', 'Distress', 'Pain', 'Anger', 'Horror', 'Excitement']
  const distressEmotions = ['Distress', 'Sadness', 'Pain', 'Disappointment', 'Embarrassment', 'Empathic Pain']
  const regulationEmotions = ['Calmness', 'Relief', 'Contentment', 'Joy', 'Satisfaction', 'Serenity']
  
  console.log(`[handlers] 🔥 TENSION-RELATED SCORES:`)
  tensionEmotions.forEach(name => {
    const emotion = prediction.emotions.find(e => e.name === name)
    const score = emotion?.score ?? 0
    console.log(`[handlers]    ${name.padEnd(15)} ${score.toFixed(4)} ${'█'.repeat(Math.round(score * 20))}`)
  })
  
  console.log(`[handlers] 💔 DISTRESS-RELATED SCORES:`)
  distressEmotions.forEach(name => {
    const emotion = prediction.emotions.find(e => e.name === name)
    const score = emotion?.score ?? 0
    console.log(`[handlers]    ${name.padEnd(15)} ${score.toFixed(4)} ${'█'.repeat(Math.round(score * 20))}`)
  })
  
  console.log(`[handlers] 🧘 REGULATION-RELATED SCORES:`)
  regulationEmotions.forEach(name => {
    const emotion = prediction.emotions.find(e => e.name === name)
    const score = emotion?.score ?? 0
    console.log(`[handlers]    ${name.padEnd(15)} ${score.toFixed(4)} ${'█'.repeat(Math.round(score * 20))}`)
  })

  try {
    const { processHumeResult } = require('@/lib/empathy/engine')
    const cueUpdate = processHumeResult(sessionId, predictions)
    
    if (cueUpdate) {
      console.log(`[handlers] 🎯 FINAL CUE: ${cueUpdate.cue}, cooldown: ${cueUpdate.cooldown_remaining_sec}s`)
      socket.emit('cue-update', cueUpdate)
    }
  } catch (err) {
    console.error(`[handlers] ❌ Error processing with empathy engine:`, err)
  }
  console.log(`${'='.repeat(80)}\n`)
}

/**
 * Generate a unique session ID.
 */
function generateSessionId(): string {
  return `session_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`
}

/**
 * Get session state for a given session ID.
 */
export function getSessionState(sessionId: string): SessionState | undefined {
  return sessions.get(sessionId)
}

/**
 * Emit a cue update to a specific socket.
 */
export function emitCueUpdate(socket: TypedSocket, cue: CueUpdate): void {
  socket.emit('cue-update', cue)
  console.log(`[handlers] 🎯 Emitted cue: ${cue.cue} to session ${socket.data.sessionId}`)
}
