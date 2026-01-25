import { NextResponse } from 'next/server'
import { isSocketIOInitialized } from '@/lib/socket/io'

// Force Node.js runtime (not Edge)
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * GET /api/health
 * 
 * Health check endpoint for Railway deployment.
 * Returns server status and socket.io initialization state.
 */
export async function GET() {
  return NextResponse.json({
    status: 'ok',
    timestamp: Date.now(),
    socketInitialized: isSocketIOInitialized(),
  })
}
