'use client'

import { useEffect, useState, useCallback, useRef } from 'react'

// Warning threshold - show warning when 30 seconds or less remaining
const WARNING_THRESHOLD_SECONDS = 30

interface UseSessionTimerReturn {
  remainingSeconds: number | null
  isWarning: boolean
  formattedTime: string | null
}

/**
 * Custom hook for session countdown timer.
 * Calculates remaining time based on server-provided timeout timestamp.
 */
export function useSessionTimer(
  sessionTimeoutAt: number | null,
  sessionRemainingMs: number | null,
  isActive: boolean,
  isMuted: boolean
): UseSessionTimerReturn {
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null)
  const [isWarning, setIsWarning] = useState(false)
  const intervalRef = useRef<NodeJS.Timeout | null>(null)

  // Calculate remaining time
  const calculateRemaining = useCallback(() => {
    if (!isActive) {
      return null
    }
    if (sessionRemainingMs !== null) {
      return Math.max(0, Math.floor(sessionRemainingMs / 1000))
    }
    if (!sessionTimeoutAt) {
      return null
    }
    const remaining = Math.max(0, Math.floor((sessionTimeoutAt - Date.now()) / 1000))
    return remaining
  }, [sessionTimeoutAt, sessionRemainingMs, isActive])

  // Format seconds as M:SS
  const formatTime = useCallback((seconds: number | null): string | null => {
    if (seconds === null) return null
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }, [])

  // Update remaining time every second
  useEffect(() => {
    // Clear any existing interval
    if (intervalRef.current) {
      clearInterval(intervalRef.current)
      intervalRef.current = null
    }

    // If not active or no timeout, reset state
    if (!isActive || (!sessionTimeoutAt && sessionRemainingMs === null)) {
      setRemainingSeconds(null)
      setIsWarning(false)
      return
    }

    // If muted, capture remaining time once and pause updates
    if (isMuted) {
      const remaining = calculateRemaining()
      setRemainingSeconds(remaining)
      setIsWarning(remaining !== null && remaining <= WARNING_THRESHOLD_SECONDS)
      return
    }

    // Calculate initial remaining time
    const initial = calculateRemaining()
    setRemainingSeconds(initial)
    setIsWarning(initial !== null && initial <= WARNING_THRESHOLD_SECONDS)

    // Set up interval to update every second
    intervalRef.current = setInterval(() => {
      const remaining = calculateRemaining()
      setRemainingSeconds(remaining)
      setIsWarning(remaining !== null && remaining <= WARNING_THRESHOLD_SECONDS)
    }, 1000)

    // Cleanup on unmount or when deps change
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current)
        intervalRef.current = null
      }
    }
  }, [sessionTimeoutAt, sessionRemainingMs, isActive, isMuted, calculateRemaining])

  return {
    remainingSeconds,
    isWarning,
    formattedTime: formatTime(remainingSeconds),
  }
}
