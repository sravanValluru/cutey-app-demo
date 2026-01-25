import { NextResponse } from 'next/server'

export const runtime = 'nodejs'

/**
 * POST /api/auth/logout
 * Clears the auth session cookie and redirects to login
 */
export async function POST() {
  const response = NextResponse.json({ success: true })
  
  // Clear the auth cookie
  response.cookies.set('auth_session', '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 0, // Expire immediately
    path: '/',
  })
  
  console.log('[Auth] Logout successful')
  return response
}

/**
 * GET /api/auth/logout
 * Alternative logout via GET (redirects to login page)
 */
export async function GET() {
  const response = NextResponse.redirect(new URL('/login', process.env.NEXT_PUBLIC_URL || 'http://localhost:3000'))
  
  // Clear the auth cookie
  response.cookies.set('auth_session', '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 0,
    path: '/',
  })
  
  console.log('[Auth] Logout via GET successful')
  return response
}
