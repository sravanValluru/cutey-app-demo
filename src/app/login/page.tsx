'use client'

import { useState, FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { colors } from '@/lib/theme'

/**
 * Login Page
 * Simple password-protected access to the Voice-Empathy Companion
 */
export default function LoginPage() {
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const router = useRouter()

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setIsLoading(true)

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ password }),
      })

      const data = await response.json()

      if (data.success) {
        // Redirect to main app
        router.push('/')
        router.refresh()
      } else {
        setError(data.error || 'Invalid password')
        setPassword('')
      }
    } catch (err) {
      console.error('Login error:', err)
      setError('An error occurred. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <main className="min-h-screen bg-state-default ambient-bg flex flex-col items-center justify-center px-4">
      <div className="relative z-10 w-[90%] max-w-[480px] animate-fade-in flex flex-col items-center gap-8">
        {/* Lock Icon */}
        <div 
          className="relative w-[84px] h-[84px] rounded-full flex items-center justify-center animate-icon-pulse"
          style={{ 
            background: `linear-gradient(135deg, ${colors.sage} 0%, ${colors.sageDark} 100%)`,
            boxShadow: '0 8px 40px rgba(45, 52, 54, 0.12)'
          }}
        >
          {/* Ripple effect */}
          <div 
            className="absolute inset-0 rounded-full opacity-0 animate-ripple" 
            style={{ background: `linear-gradient(135deg, ${colors.sageLight}, ${colors.sage})` }}
          />
          <svg
            className="w-8 h-8 relative z-10"
            viewBox="0 0 24 24"
            fill="none"
            stroke={colors.cream}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect x="5" y="11" width="14" height="10" rx="2" ry="2" />
            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </svg>
        </div>

        {/* App Title */}
        <div className="text-center">
          <h1 
            className="font-spectral text-[2rem] font-normal mb-2 tracking-tight"
            style={{ color: colors.charcoal }}
          >
            Voice-Empathy Companion
          </h1>
          <p 
            className="text-[0.95rem] font-light tracking-wide"
            style={{ color: colors.charcoalLight }}
          >
            Enter password to continue
          </p>
        </div>

        {/* Login Form */}
        <form
          onSubmit={handleSubmit}
          className="w-full rounded-3xl py-10 px-8 transition-all duration-400"
          style={{ 
            background: 'rgba(255, 255, 255, 0.6)',
            backdropFilter: 'blur(20px)',
            WebkitBackdropFilter: 'blur(20px)',
            border: '1px solid rgba(255, 255, 255, 0.8)',
            boxShadow: '0 2px 20px rgba(45, 52, 54, 0.06)',
          }}
        >
          <div className="mb-6">
            <label
              htmlFor="password"
              className="block text-[0.85rem] font-medium mb-2 tracking-widest uppercase"
              style={{ color: colors.charcoal }}
            >
              Password
            </label>
            <input
              type="password"
              id="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full py-4 px-5 rounded-xl border-2 border-transparent bg-white/90 text-base transition-all duration-400 outline-none focus:bg-white"
              style={{ 
                color: colors.charcoal,
                fontFamily: "'Work Sans', sans-serif",
              }}
              placeholder="••••••••••••"
              autoComplete="current-password"
              required
              autoFocus
              disabled={isLoading}
              onFocus={(e) => {
                e.target.style.borderColor = colors.sage
                e.target.style.boxShadow = `0 0 0 4px ${colors.sage}1a`
              }}
              onBlur={(e) => {
                e.target.style.borderColor = 'transparent'
                e.target.style.boxShadow = 'none'
              }}
            />
          </div>

          {/* Error Message */}
          {error && (
            <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200">
              <p className="text-sm text-red-600">{error}</p>
            </div>
          )}

          {/* Submit Button */}
          <button
            type="submit"
            disabled={isLoading || !password}
            className="w-full py-[1.1rem] px-4 rounded-xl font-medium tracking-wide hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0 transition-all duration-400 btn-ripple focus:outline-none"
            style={{ 
              background: `linear-gradient(135deg, ${colors.sage} 0%, ${colors.sageDark} 100%)`,
              color: colors.cream,
              boxShadow: '0 2px 20px rgba(45, 52, 54, 0.06)'
            }}
          >
            {isLoading ? (
              <span className="flex items-center justify-center gap-2 relative z-10">
                <svg
                  className="animate-spin h-5 w-5"
                  fill="none"
                  viewBox="0 0 24 24"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                  />
                </svg>
                Authenticating...
              </span>
            ) : (
              <span className="relative z-10">Continue</span>
            )}
          </button>

          {/* Subtitle */}
          <p 
            className="text-center text-[0.85rem] mt-4 font-light"
            style={{ color: colors.charcoalLight }}
          >
            Therapist Support Tool
          </p>
        </form>
      </div>
    </main>
  )
}
