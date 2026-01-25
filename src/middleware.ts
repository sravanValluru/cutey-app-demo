import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

/**
 * Paths that don't require authentication
 */
const PUBLIC_PATHS = [
  '/login',
  '/api/auth/login',
  '/api/auth/logout',
  '/api/health',
]

/**
 * Check if a path is public (doesn't require auth)
 */
function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.some(path => pathname.startsWith(path))
}

/**
 * Check if the request is for a static asset
 */
function isStaticAsset(pathname: string): boolean {
  return (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/favicon') ||
    pathname.includes('.') // Files with extensions (images, etc.)
  )
}

/**
 * Middleware to protect routes with simple auth
 * 
 * - Checks for `auth_session` cookie
 * - Redirects to /login if not authenticated
 * - Allows public paths and static assets through
 */
export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Allow static assets and public paths
  if (isStaticAsset(pathname) || isPublicPath(pathname)) {
    return NextResponse.next()
  }

  // Check for auth cookie
  const authCookie = request.cookies.get('auth_session')
  const isAuthenticated = authCookie?.value === 'authenticated'

  if (!isAuthenticated) {
    // Redirect to login page
    const loginUrl = new URL('/login', request.url)
    
    // Store the original URL to redirect back after login (optional)
    if (pathname !== '/') {
      loginUrl.searchParams.set('from', pathname)
    }
    
    return NextResponse.redirect(loginUrl)
  }

  // User is authenticated, allow through
  return NextResponse.next()
}

/**
 * Configure which paths the middleware runs on
 */
export const config = {
  matcher: [
    /*
     * Match all paths except:
     * - _next/static (static files)
     * - _next/image (image optimization)
     * - favicon.ico (favicon)
     */
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
}
