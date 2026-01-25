import WebSocket from 'ws'
import type { HumeStreamResponse, ProsodyPrediction } from './types'

/**
 * Hume.ai WebSocket connection manager.
 */

const HUME_STREAM_URL = 'wss://api.hume.ai/v0/stream/models'

export interface HumeConnectionConfig {
  apiKey: string
  onProsodyResult: (predictions: ProsodyPrediction[]) => void
  onError: (error: string) => void
  onConnectionChange: (connected: boolean) => void
}

export class HumeConnection {
  private ws: WebSocket | null = null
  private config: HumeConnectionConfig
  private reconnectAttempts = 0
  private maxReconnectAttempts = 5
  private reconnectDelay = 1000
  private isConnecting = false
  private shouldReconnect = true
  private pingInterval: NodeJS.Timeout | null = null
  private lastActivityTime = Date.now()
  private audioChunksSent = 0
  private responsesReceived = 0

  constructor(config: HumeConnectionConfig) {
    this.config = config
    console.log('[Hume] 🔧 HumeConnection instance created')
  }

  /**
   * Connect to Hume.ai WebSocket API.
   */
  async connect(): Promise<void> {
    if (this.ws?.readyState === WebSocket.OPEN) {
      console.log('[Hume] ⚠️ Already connected')
      return
    }
    
    if (this.isConnecting) {
      console.log('[Hume] ⚠️ Connection in progress')
      return
    }

    this.isConnecting = true
    this.shouldReconnect = true
    this.audioChunksSent = 0
    this.responsesReceived = 0

    console.log('[Hume] 🔗 Connecting to Hume.ai streaming API...')
    console.log('[Hume] 📍 URL:', HUME_STREAM_URL)

    try {
      const url = new URL(HUME_STREAM_URL)
      url.searchParams.set('apiKey', this.config.apiKey)
      
      // Log masked API key for debugging
      const maskedKey = this.config.apiKey.substring(0, 8) + '...' + this.config.apiKey.substring(this.config.apiKey.length - 4)
      console.log('[Hume] 🔑 Using API key:', maskedKey)

      this.ws = new WebSocket(url.toString())

      this.ws.on('open', () => {
        console.log('[Hume] ✅ Connected to streaming API')
        this.isConnecting = false
        this.reconnectAttempts = 0
        this.config.onConnectionChange(true)
        this.lastActivityTime = Date.now()
        this.startPingInterval()
      })

      this.ws.on('message', (data: Buffer) => {
        this.lastActivityTime = Date.now()
        this.responsesReceived++
        console.log(`[Hume] 📥 Message received #${this.responsesReceived}, size: ${data.length} bytes`)
        this.handleMessage(data)
      })

      this.ws.on('close', (code, reason) => {
        console.log(`[Hume] 🔌 Connection closed: code=${code}, reason=${reason.toString() || 'none'}`)
        console.log(`[Hume] 📊 Stats: ${this.audioChunksSent} chunks sent, ${this.responsesReceived} responses received`)
        this.cleanup()
        this.config.onConnectionChange(false)
        
        if (this.shouldReconnect) {
          this.scheduleReconnect()
        }
      })

      this.ws.on('error', (error) => {
        console.error('[Hume] ❌ WebSocket error:', error.message)
        this.config.onError(`Hume.ai connection error: ${error.message}`)
      })

    } catch (error) {
      this.isConnecting = false
      const message = error instanceof Error ? error.message : 'Unknown error'
      console.error('[Hume] ❌ Failed to connect:', message)
      this.config.onError(`Failed to connect to Hume.ai: ${message}`)
      this.scheduleReconnect()
    }
  }

  /**
   * Send audio data to Hume.ai for analysis.
   */
  sendAudio(base64Audio: string): void {
    if (this.ws?.readyState !== WebSocket.OPEN) {
      if (this.audioChunksSent === 0) {
        console.warn('[Hume] ⚠️ Cannot send audio - WebSocket not open, state:', this.ws?.readyState)
      }
      return
    }

    this.audioChunksSent++
    
    // Log every 10th chunk
    if (this.audioChunksSent % 10 === 1) {
      console.log(`[Hume] 📤 Sending audio chunk #${this.audioChunksSent}, size: ${base64Audio.length} chars`)
    }

    const message = JSON.stringify({
      models: {
        prosody: {},
      },
      data: base64Audio,
    })

    this.ws.send(message)
    this.lastActivityTime = Date.now()
  }

  /**
   * Reset the stream context.
   */
  resetStream(): void {
    if (this.ws?.readyState !== WebSocket.OPEN) {
      return
    }

    console.log('[Hume] 🔄 Resetting stream')
    const message = JSON.stringify({
      reset_stream: true,
    })

    this.ws.send(message)
  }

  /**
   * Disconnect from Hume.ai.
   */
  disconnect(): void {
    console.log('[Hume] 🔌 Disconnecting...')
    console.log(`[Hume] 📊 Final stats: ${this.audioChunksSent} chunks sent, ${this.responsesReceived} responses received`)
    
    this.shouldReconnect = false
    this.cleanup()
    
    if (this.ws) {
      this.ws.close()
      this.ws = null
    }
    
    this.config.onConnectionChange(false)
    console.log('[Hume] ✅ Disconnected')
  }

  /**
   * Check if connected to Hume.ai.
   */
  isConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN
  }

  /**
   * Handle incoming message from Hume.ai.
   */
  private handleMessage(data: Buffer): void {
    try {
      const response: HumeStreamResponse = JSON.parse(data.toString())

      if (response.error) {
        console.error('[Hume] ❌ API error:', response.error)
        this.config.onError(response.error)
        return
      }

      if (response.prosody?.predictions) {
        const predictions = response.prosody.predictions
        console.log(`[Hume] 📊 Prosody result: ${predictions.length} predictions`)
        
        if (predictions.length > 0) {
          const firstPred = predictions[0]
          console.log(`[Hume] 📊 Time: ${firstPred.time.begin.toFixed(2)}s - ${firstPred.time.end.toFixed(2)}s`)
          
          // Log top 3 emotions
          const sortedEmotions = [...firstPred.emotions].sort((a, b) => b.score - a.score)
          const top3 = sortedEmotions.slice(0, 3).map(e => `${e.name}:${e.score.toFixed(2)}`).join(', ')
          console.log(`[Hume] 🎭 Top emotions: ${top3}`)
        }
        
        this.config.onProsodyResult(predictions)
      } else {
        console.log('[Hume] ⚠️ Response had no prosody predictions:', JSON.stringify(response).substring(0, 200))
      }
    } catch (error) {
      console.error('[Hume] ❌ Failed to parse response:', error)
      console.error('[Hume] 📄 Raw data:', data.toString().substring(0, 200))
    }
  }

  /**
   * Start ping interval to keep connection alive.
   */
  private startPingInterval(): void {
    this.stopPingInterval()
    
    this.pingInterval = setInterval(() => {
      const inactiveTime = Date.now() - this.lastActivityTime
      
      if (inactiveTime > 45000 && this.ws?.readyState === WebSocket.OPEN) {
        console.log('[Hume] 💓 Sending ping to keep connection alive')
        this.ws.ping()
      }
    }, 30000)
  }

  /**
   * Stop ping interval.
   */
  private stopPingInterval(): void {
    if (this.pingInterval) {
      clearInterval(this.pingInterval)
      this.pingInterval = null
    }
  }

  /**
   * Schedule reconnection attempt.
   */
  private scheduleReconnect(): void {
    if (!this.shouldReconnect || this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.log('[Hume] ❌ Max reconnection attempts reached')
      this.config.onError('Failed to reconnect to Hume.ai after multiple attempts')
      return
    }

    this.reconnectAttempts++
    const delay = this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1)
    
    console.log(`[Hume] 🔄 Reconnecting in ${delay}ms (attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts})`)
    
    setTimeout(() => {
      if (this.shouldReconnect) {
        this.connect()
      }
    }, delay)
  }

  /**
   * Cleanup internal state.
   */
  private cleanup(): void {
    this.isConnecting = false
    this.stopPingInterval()
  }
}

/**
 * Create a Hume connection with the API key from environment.
 */
export function createHumeConnection(
  onProsodyResult: (predictions: ProsodyPrediction[]) => void,
  onError: (error: string) => void,
  onConnectionChange: (connected: boolean) => void
): HumeConnection | null {
  const apiKey = process.env.HUME_API_KEY

  console.log('[Hume] 🔧 createHumeConnection called')
  console.log('[Hume] 🔑 HUME_API_KEY exists:', !!apiKey)
  
  if (apiKey) {
    console.log('[Hume] 🔑 API key length:', apiKey.length)
  }

  if (!apiKey) {
    console.error('[Hume] ❌ HUME_API_KEY environment variable is not set')
    onError('Hume.ai API key not configured')
    return null
  }

  return new HumeConnection({
    apiKey,
    onProsodyResult,
    onError,
    onConnectionChange,
  })
}
