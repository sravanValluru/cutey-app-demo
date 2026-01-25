import type { Server as SocketIOServer } from 'socket.io'
import type { Socket as SocketIOSocket } from 'socket.io'

// Cue types - immutable as per spec
export type CueType = 'GROUND' | 'VALIDATE' | 'REFRAME' | 'NEUTRAL'

// Backend → Frontend contract
export interface CueUpdate {
  cue: CueType
  cooldown_remaining_sec: number
}

// Socket event types
export interface ServerToClientEvents {
  'cue-update': (data: CueUpdate) => void
  'connection-status': (data: { connected: boolean; humeConnected: boolean }) => void
  'error': (data: { message: string }) => void
}

export interface ClientToServerEvents {
  'start-listening': () => void
  'stop-listening': () => void
  'audio-chunk': (data: string) => void // base64 encoded audio
}

export interface InterServerEvents {
  ping: () => void
}

export interface SocketData {
  sessionId: string
}

// Typed socket.io server
export type TypedSocketIOServer = SocketIOServer<
  ClientToServerEvents,
  ServerToClientEvents,
  InterServerEvents,
  SocketData
>

// Typed socket
export type TypedSocket = SocketIOSocket<
  ClientToServerEvents,
  ServerToClientEvents,
  InterServerEvents,
  SocketData
>

// Extend globalThis for TypeScript
declare global {
  var io: TypedSocketIOServer | undefined
}
