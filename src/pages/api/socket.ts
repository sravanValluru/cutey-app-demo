import type { NextApiRequest, NextApiResponse } from 'next'
import type { Server as HTTPServer } from 'http'
import type { Socket as NetSocket } from 'net'
import { initSocketIO, isSocketIOInitialized } from '@/lib/socket/io'

// Extend the response type to include the socket server
interface SocketServer extends HTTPServer {
  io?: ReturnType<typeof initSocketIO>
}

interface SocketWithIO extends NetSocket {
  server: SocketServer
}

interface NextApiResponseWithSocket extends NextApiResponse {
  socket: SocketWithIO | null
}

/**
 * Pages API route for socket.io initialization.
 * 
 * This uses the Pages Router because it provides access to the
 * underlying HTTP server via res.socket.server, which is required
 * for socket.io to attach itself.
 */
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponseWithSocket
) {
  console.log('[api/socketio] Received request:', req.method)
  
  // Allow GET and POST for socket.io polling
  if (req.method !== 'GET' && req.method !== 'POST') {
    console.log('[api/socketio] Method not allowed:', req.method)
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    // Check if already initialized
    if (isSocketIOInitialized()) {
      console.log('[api/socketio] Socket.io already initialized')
      return res.status(200).json({ initialized: true, message: 'Socket.io already running' })
    }

    // Check if socket is available
    if (!res.socket) {
      console.error('[api/socketio] res.socket is null')
      return res.status(500).json({ initialized: false, error: 'Socket not available' })
    }

    // Get the HTTP server from the response socket
    const httpServer = res.socket.server

    if (!httpServer) {
      console.error('[api/socketio] res.socket.server is null')
      return res.status(500).json({ initialized: false, error: 'HTTP server not available' })
    }

    console.log('[api/socketio] Initializing socket.io...')
    
    // Initialize socket.io
    initSocketIO(httpServer as HTTPServer)

    console.log('[api/socketio] Socket.io initialized successfully')
    return res.status(200).json({ initialized: true, message: 'Socket.io initialized' })
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error'
    console.error('[api/socketio] Error:', errorMessage, error)
    return res.status(500).json({ initialized: false, error: errorMessage })
  }
}

// Disable body parsing for this route
export const config = {
  api: {
    bodyParser: false,
  },
}
