import { Server as SocketIOServer } from 'socket.io'
import type { Server as HTTPServer } from 'http'
import { setupHandlers } from './handlers'
import type { TypedSocketIOServer } from './types'

// Extended server type with io property
interface ServerWithIO extends HTTPServer {
  io?: TypedSocketIOServer
}

/**
 * Initialize socket.io server as a globalThis singleton.
 * This ensures only one instance exists per Next.js process.
 */
export function initSocketIO(httpServer: HTTPServer): TypedSocketIOServer {
  const serverWithIO = httpServer as ServerWithIO
  
  // Check both globalThis and server for existing instance
  if (globalThis.io) {
    console.log('[socket.io] Already initialized (globalThis), returning existing instance')
    return globalThis.io
  }
  
  if (serverWithIO.io) {
    console.log('[socket.io] Already initialized (server), restoring to globalThis')
    globalThis.io = serverWithIO.io
    return serverWithIO.io
  }

  console.log('[socket.io] Initializing new server instance')

  const io = new SocketIOServer(httpServer, {
    path: '/my_socket_io',
    addTrailingSlash: false,
    cors: {
      origin: '*',
      methods: ['GET', 'POST'],
    },
    // Transports: prefer websocket, fallback to polling
    transports: ['websocket', 'polling'],
  }) as TypedSocketIOServer

  // Set up event handlers
  setupHandlers(io)

  // Store in both globalThis and server
  globalThis.io = io
  serverWithIO.io = io

  console.log('[socket.io] Server initialized successfully')
  return io
}

/**
 * Get the existing socket.io instance.
 * Throws if not initialized.
 */
export function getIO(): TypedSocketIOServer {
  if (!globalThis.io) {
    throw new Error('[socket.io] Not initialized - call /api/socket first')
  }
  return globalThis.io
}

/**
 * Check if socket.io is initialized.
 */
export function isSocketIOInitialized(): boolean {
  return !!globalThis.io
}
