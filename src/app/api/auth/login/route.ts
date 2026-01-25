import { NextRequest, NextResponse } from 'next/server'
import { timingSafeEqual } from 'crypto'

export const runtime = 'nodejs'

/**
 * Timing-safe string comparison to prevent timing attacks
 */
function safeCompare(a: string, b: string): boolean {
  if (a.length !== b.length) {
    // Still do a comparison to maintain consistent timing
    const dummy = Buffer.from(a)
    timingSafeEqual(dummy, dummy)
    return false
  }
  
  const bufA = Buffer.from(a)
  const bufB = Buffer.from(b)
  return timingSafeEqual(bufA, bufB)
}

/**
 * POST /api/auth/login
 * Validates password and sets auth session cookie
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { password } = body
    
    if (!password || typeof password !== 'string') {
      return NextResponse.json(
        { success: false, error: 'Password is required' },
        { status: 400 }
      )
    }
    
    const correctPassword = process.env.LOGIN_PASS
    
    if (!correctPassword) {
      console.error('[Auth] LOGIN_PASS environment variable is not set')
      return NextResponse.json(
        { success: false, error: 'Server configuration error' },
        { status: 500 }
      )
    }
    
    // Use timing-safe comparison
    const isValid = safeCompare(password, correctPassword)
    
    if (!isValid) {
      return NextResponse.json(
        { success: false, error: 'Invalid password' },
        { status: 401 }
      )
    }
    
    // Create response with success
    const response = NextResponse.json({ success: true })
    
    // Set HTTP-only cookie (24 hour expiry)
    const isProduction = process.env.NODE_ENV === 'production'
    response.cookies.set('auth_session', 'authenticated', {
      httpOnly: true,
      secure: isProduction,
      sameSite: 'strict',
      maxAge: 60 * 60 * 24, // 24 hours
      path: '/',
    })
    
    console.log('[Auth] Login successful')
    return response
    
  } catch (error) {
    console.error('[Auth] Login error:', error)
    return NextResponse.json(
      { success: false, error: 'Invalid request' },
      { status: 400 }
    )
  }
}
