/**
 * Empathy Timing Engine
 * 
 * This is the ONLY location for empathy/cue decision logic.
 * This module is server-side only.
 */

import type { ProsodyPrediction, EmotionScore } from '@/lib/hume/types'
import type { CueType, CueUpdate } from '@/lib/socket/types'

// ============================================================================
// CONFIGURATION - POC Defaults (lowered for testing)
// ============================================================================

const CONFIG = {
  // Processing tick interval (ms)
  TICK_INTERVAL_MS: 1000,
  
  // Smoothing window (seconds)
  SMOOTHING_WINDOW_SEC: 4,
  
  // Anti-spike clamp threshold
  SPIKE_CLAMP_THRESHOLD: 0.35,
  
  // Minimum audio duration to process (ms)
  MIN_AUDIO_DURATION_MS: 1000,
  
  // ON thresholds - LOWERED FOR POC TESTING
  GROUND_ON: 0.35,      // Was 0.68
  VALIDATE_ON: 0.30,    // Was 0.62
  REFRAME_ON: 0.25,     // Was 0.60
  
  // OFF thresholds (hysteresis)
  GROUND_OFF: 0.25,     // Was 0.55
  VALIDATE_OFF: 0.20,   // Was 0.50
  REFRAME_OFF: 0.18,    // Was 0.48
  
  // Persistence requirements (seconds) - LOWERED FOR POC
  GROUND_PERSIST: 2,    // Was 3
  VALIDATE_PERSIST: 1,  // Was 2
  REFRAME_PERSIST: 2,   // Was 5
  
  // Cooldown after showing any cue (seconds) - LOWERED FOR POC
  COOLDOWN_SEC: 10,     // Was 30
  
  // Emergency override threshold
  EMERGENCY_TENSION_THRESHOLD: 0.50,  // Was 0.82
  EMERGENCY_DURATION_SEC: 1,          // Was 2
} as const

// ============================================================================
// EMOTION MAPPINGS
// ============================================================================

// Emotions for TensionIndex
const TENSION_MAX_EMOTIONS = ['Anxiety', 'Fear', 'Distress', 'Pain', 'Anger', 'Horror', 'Excitement']
const TENSION_MEAN_EMOTIONS = ['Anxiety', 'Fear', 'Distress', 'Pain']

// Emotions for DistressIndex - expanded for better detection
const DISTRESS_MAX_EMOTIONS = ['Distress', 'Sadness', 'Pain', 'Disappointment', 'Embarrassment', 'Empathic Pain']
const DISTRESS_MEAN_EMOTIONS = ['Distress', 'Sadness', 'Pain', 'Disappointment']

// Emotions for RegulationIndex - expanded
const REGULATION_MAX_EMOTIONS = ['Calmness', 'Relief', 'Contentment', 'Joy', 'Satisfaction', 'Serenity']
const REGULATION_MEAN_EMOTIONS = ['Calmness', 'Relief', 'Contentment']

// ============================================================================
// SESSION STATE
// ============================================================================

interface IndexHistory {
  tension: number[]
  distress: number[]
  regulation: number[]
}

interface PersistenceState {
  groundAboveThreshold: number
  validateAboveThreshold: number
  reframeAboveThreshold: number
  groundBelowThreshold: number
  validateBelowThreshold: number
  reframeBelowThreshold: number
}

interface EngineState {
  currentCue: CueType
  indexHistory: IndexHistory
  smoothedIndices: {
    tension: number
    distress: number
    regulation: number
  }
  persistence: PersistenceState
  cooldownEndTime: number | null
  emergencyTensionDuration: number
  lastTickTime: number
  lastAudioTime: number
  processCount: number
}

const sessionStates = new Map<string, EngineState>()

// ============================================================================
// INITIALIZATION
// ============================================================================

function getOrCreateState(sessionId: string): EngineState {
  let state = sessionStates.get(sessionId)
  
  if (!state) {
    state = {
      currentCue: 'NEUTRAL',
      indexHistory: {
        tension: [],
        distress: [],
        regulation: [],
      },
      smoothedIndices: {
        tension: 0,
        distress: 0,
        regulation: 0,
      },
      persistence: {
        groundAboveThreshold: 0,
        validateAboveThreshold: 0,
        reframeAboveThreshold: 0,
        groundBelowThreshold: 0,
        validateBelowThreshold: 0,
        reframeBelowThreshold: 0,
      },
      cooldownEndTime: null,
      emergencyTensionDuration: 0,
      lastTickTime: Date.now(),
      lastAudioTime: 0,
      processCount: 0,
    }
    sessionStates.set(sessionId, state)
    console.log(`[Engine] 🆕 Created new state for session ${sessionId}`)
  }
  
  return state
}

export function cleanupSession(sessionId: string): void {
  sessionStates.delete(sessionId)
  console.log(`[Engine] 🧹 Cleaned up session ${sessionId}`)
}

// ============================================================================
// INDEX CALCULATIONS
// ============================================================================

function getScore(emotions: EmotionScore[], name: string): number {
  const emotion = emotions.find(e => e.name === name)
  return emotion?.score ?? 0
}

function maxScore(emotions: EmotionScore[], names: string[]): number {
  return Math.max(0, ...names.map(name => getScore(emotions, name)))
}

function meanScore(emotions: EmotionScore[], names: string[]): number {
  const scores = names.map(name => getScore(emotions, name))
  const nonZeroScores = scores.filter(s => s > 0)
  if (nonZeroScores.length === 0) return 0
  return nonZeroScores.reduce((sum, s) => sum + s, 0) / nonZeroScores.length
}

function calculateTensionIndex(emotions: EmotionScore[]): number {
  const maxPart = maxScore(emotions, TENSION_MAX_EMOTIONS)
  const meanPart = meanScore(emotions, TENSION_MEAN_EMOTIONS)
  return 0.6 * maxPart + 0.4 * meanPart
}

function calculateDistressIndex(emotions: EmotionScore[]): number {
  const maxPart = maxScore(emotions, DISTRESS_MAX_EMOTIONS)
  const meanPart = meanScore(emotions, DISTRESS_MEAN_EMOTIONS)
  return 0.6 * maxPart + 0.4 * meanPart
}

function calculateRegulationIndex(emotions: EmotionScore[]): number {
  const maxPart = maxScore(emotions, REGULATION_MAX_EMOTIONS)
  const meanPart = meanScore(emotions, REGULATION_MEAN_EMOTIONS)
  return 0.6 * maxPart + 0.4 * meanPart
}

// ============================================================================
// SMOOTHING
// ============================================================================

function smoothValue(
  history: number[],
  rawValue: number,
  currentSmoothed: number
): { smoothed: number; history: number[] } {
  let value = rawValue
  const delta = Math.abs(rawValue - currentSmoothed)
  
  if (delta > CONFIG.SPIKE_CLAMP_THRESHOLD && history.length > 0) {
    value = currentSmoothed + (rawValue - currentSmoothed) * 0.5
  }
  
  const newHistory = [...history, value]
  
  while (newHistory.length > CONFIG.SMOOTHING_WINDOW_SEC) {
    newHistory.shift()
  }
  
  const smoothed = newHistory.reduce((sum, v) => sum + v, 0) / newHistory.length
  
  return { smoothed, history: newHistory }
}

// ============================================================================
// CUE DECISION LOGIC
// ============================================================================

function updatePersistence(state: EngineState, tickDeltaSec: number): void {
  const { smoothedIndices, persistence } = state
  const T = smoothedIndices.tension
  const D = smoothedIndices.distress
  const R = smoothedIndices.regulation
  
  // GROUND persistence
  if (T >= CONFIG.GROUND_ON) {
    persistence.groundAboveThreshold += tickDeltaSec
    persistence.groundBelowThreshold = 0
  } else if (T < CONFIG.GROUND_OFF) {
    persistence.groundBelowThreshold += tickDeltaSec
    persistence.groundAboveThreshold = 0
  }
  
  // VALIDATE persistence
  if (D >= CONFIG.VALIDATE_ON) {
    persistence.validateAboveThreshold += tickDeltaSec
    persistence.validateBelowThreshold = 0
  } else if (D < CONFIG.VALIDATE_OFF) {
    persistence.validateBelowThreshold += tickDeltaSec
    persistence.validateAboveThreshold = 0
  }
  
  // REFRAME persistence
  if (R >= CONFIG.REFRAME_ON && T < CONFIG.GROUND_OFF && D < CONFIG.VALIDATE_OFF) {
    persistence.reframeAboveThreshold += tickDeltaSec
    persistence.reframeBelowThreshold = 0
  } else if (R < CONFIG.REFRAME_OFF) {
    persistence.reframeBelowThreshold += tickDeltaSec
    persistence.reframeAboveThreshold = 0
  }
}

function checkEmergencyOverride(state: EngineState, tickDeltaSec: number): boolean {
  if (state.smoothedIndices.tension >= CONFIG.EMERGENCY_TENSION_THRESHOLD) {
    state.emergencyTensionDuration += tickDeltaSec
    if (state.emergencyTensionDuration >= CONFIG.EMERGENCY_DURATION_SEC) {
      return true
    }
  } else {
    state.emergencyTensionDuration = 0
  }
  return false
}

function determineCue(state: EngineState): CueType {
  const { smoothedIndices, persistence, currentCue } = state
  const T = smoothedIndices.tension
  const D = smoothedIndices.distress
  const R = smoothedIndices.regulation
  
  // Check GROUND condition
  if (T >= CONFIG.GROUND_ON && persistence.groundAboveThreshold >= CONFIG.GROUND_PERSIST) {
    return 'GROUND'
  }
  
  // Check VALIDATE condition
  if (D >= CONFIG.VALIDATE_ON && 
      persistence.validateAboveThreshold >= CONFIG.VALIDATE_PERSIST &&
      T < CONFIG.GROUND_ON) {
    return 'VALIDATE'
  }
  
  // Check REFRAME condition
  if (R >= CONFIG.REFRAME_ON &&
      persistence.reframeAboveThreshold >= CONFIG.REFRAME_PERSIST &&
      T < CONFIG.GROUND_OFF &&
      D < CONFIG.VALIDATE_OFF) {
    return 'REFRAME'
  }
  
  // Decay to NEUTRAL
  if (currentCue === 'GROUND' && persistence.groundBelowThreshold >= CONFIG.GROUND_PERSIST) {
    return 'NEUTRAL'
  }
  if (currentCue === 'VALIDATE' && persistence.validateBelowThreshold >= CONFIG.VALIDATE_PERSIST) {
    return 'NEUTRAL'
  }
  if (currentCue === 'REFRAME' && persistence.reframeBelowThreshold >= CONFIG.REFRAME_PERSIST) {
    return 'NEUTRAL'
  }
  
  return currentCue
}

function isInCooldown(state: EngineState): boolean {
  if (!state.cooldownEndTime) return false
  return Date.now() < state.cooldownEndTime
}

function getCooldownRemaining(state: EngineState): number {
  if (!state.cooldownEndTime) return 0
  const remaining = Math.max(0, state.cooldownEndTime - Date.now()) / 1000
  return Math.round(remaining)
}

function startCooldown(state: EngineState): void {
  state.cooldownEndTime = Date.now() + CONFIG.COOLDOWN_SEC * 1000
}

// ============================================================================
// MAIN PROCESSING
// ============================================================================

export function processHumeResult(
  sessionId: string,
  predictions: ProsodyPrediction[]
): CueUpdate | null {
  const state = getOrCreateState(sessionId)
  const now = Date.now()
  state.processCount++
  
  if (predictions.length === 0) {
    console.log(`[Engine] ⚠️ No predictions for session ${sessionId}`)
    return null
  }
  
  const prediction = predictions[predictions.length - 1]
  const durationMs = (prediction.time.end - prediction.time.begin) * 1000
  const durationSec = durationMs / 1000
  
  // Use AUDIO SEGMENT DURATION for persistence accumulation, not real-time
  // This is more accurate because Hume sends results based on audio chunks
  // Clamp to reasonable range (0.5s to 5s)
  const tickDeltaSec = Math.max(0.5, Math.min(durationSec, 5))
  state.lastTickTime = now
  
  if (durationMs < CONFIG.MIN_AUDIO_DURATION_MS) {
    console.log(`[Engine] ⏱️ Skipping short segment: ${durationMs.toFixed(0)}ms < ${CONFIG.MIN_AUDIO_DURATION_MS}ms`)
    return {
      cue: state.currentCue,
      cooldown_remaining_sec: getCooldownRemaining(state),
    }
  }
  
  state.lastAudioTime = now
  const emotions = prediction.emotions
  
  // Calculate raw indices with detailed breakdown
  const rawTension = calculateTensionIndex(emotions)
  const rawDistress = calculateDistressIndex(emotions)
  const rawRegulation = calculateRegulationIndex(emotions)
  
  // Apply smoothing
  const tensionResult = smoothValue(state.indexHistory.tension, rawTension, state.smoothedIndices.tension)
  const distressResult = smoothValue(state.indexHistory.distress, rawDistress, state.smoothedIndices.distress)
  const regulationResult = smoothValue(state.indexHistory.regulation, rawRegulation, state.smoothedIndices.regulation)
  
  // Update state
  state.indexHistory.tension = tensionResult.history
  state.indexHistory.distress = distressResult.history
  state.indexHistory.regulation = regulationResult.history
  state.smoothedIndices.tension = tensionResult.smoothed
  state.smoothedIndices.distress = distressResult.smoothed
  state.smoothedIndices.regulation = regulationResult.smoothed
  
  // ALWAYS LOG ALL ENGINE PARAMETERS FOR DEBUGGING
  console.log(`[Engine] ─────────────────────────────────────────────────────`)
  console.log(`[Engine] 🔢 PROCESS #${state.processCount} for session ${sessionId.slice(-8)}`)
  console.log(`[Engine] ⏱️ Audio segment: ${durationMs.toFixed(0)}ms → tickDelta=${tickDeltaSec.toFixed(2)}s`)
  console.log(`[Engine] ─────────────────────────────────────────────────────`)
  
  // Log index calculations
  console.log(`[Engine] 📊 INDEX CALCULATIONS:`)
  console.log(`[Engine]    TENSION   (T): raw=${rawTension.toFixed(4)} → smoothed=${tensionResult.smoothed.toFixed(4)}`)
  console.log(`[Engine]    DISTRESS  (D): raw=${rawDistress.toFixed(4)} → smoothed=${distressResult.smoothed.toFixed(4)}`)
  console.log(`[Engine]    REGULATION(R): raw=${rawRegulation.toFixed(4)} → smoothed=${regulationResult.smoothed.toFixed(4)}`)
  
  // Log thresholds comparison
  console.log(`[Engine] 🎚️ THRESHOLD COMPARISON:`)
  const tMeetsGround = tensionResult.smoothed >= CONFIG.GROUND_ON
  const dMeetsValidate = distressResult.smoothed >= CONFIG.VALIDATE_ON
  const rMeetsReframe = regulationResult.smoothed >= CONFIG.REFRAME_ON
  console.log(`[Engine]    GROUND:   T(${tensionResult.smoothed.toFixed(3)}) >= ${CONFIG.GROUND_ON}? ${tMeetsGround ? '✅ YES' : '❌ NO'}`)
  console.log(`[Engine]    VALIDATE: D(${distressResult.smoothed.toFixed(3)}) >= ${CONFIG.VALIDATE_ON}? ${dMeetsValidate ? '✅ YES' : '❌ NO'}`)
  console.log(`[Engine]    REFRAME:  R(${regulationResult.smoothed.toFixed(3)}) >= ${CONFIG.REFRAME_ON}? ${rMeetsReframe ? '✅ YES' : '❌ NO'}`)
  
  // Log persistence state BEFORE update
  console.log(`[Engine] ⏱️ PERSISTENCE (before update, will add +${tickDeltaSec.toFixed(2)}s if threshold met):`)
  console.log(`[Engine]    GROUND   above: ${state.persistence.groundAboveThreshold.toFixed(2)}s (need ${CONFIG.GROUND_PERSIST}s)`)
  console.log(`[Engine]    VALIDATE above: ${state.persistence.validateAboveThreshold.toFixed(2)}s (need ${CONFIG.VALIDATE_PERSIST}s)`)
  console.log(`[Engine]    REFRAME  above: ${state.persistence.reframeAboveThreshold.toFixed(2)}s (need ${CONFIG.REFRAME_PERSIST}s)`)
  
  // Update persistence counters
  updatePersistence(state, tickDeltaSec)
  
  // Log persistence state AFTER update
  console.log(`[Engine] ⏱️ PERSISTENCE (after update):`)
  console.log(`[Engine]    GROUND   above: ${state.persistence.groundAboveThreshold.toFixed(2)}s`)
  console.log(`[Engine]    VALIDATE above: ${state.persistence.validateAboveThreshold.toFixed(2)}s`)
  console.log(`[Engine]    REFRAME  above: ${state.persistence.reframeAboveThreshold.toFixed(2)}s`)
  
  // Check for emergency override
  const isEmergency = checkEmergencyOverride(state, tickDeltaSec)
  console.log(`[Engine] 🚨 EMERGENCY CHECK: T(${tensionResult.smoothed.toFixed(3)}) >= ${CONFIG.EMERGENCY_TENSION_THRESHOLD}? emergencyDuration=${state.emergencyTensionDuration.toFixed(2)}s, triggered=${isEmergency ? 'YES' : 'NO'}`)
  
  // Check cooldown
  const inCooldown = isInCooldown(state)
  const cooldownRemaining = getCooldownRemaining(state)
  console.log(`[Engine] ❄️ COOLDOWN: inCooldown=${inCooldown}, remaining=${cooldownRemaining}s`)
  
  // Determine new cue with reasoning
  let newCue: CueType
  let cueReason: string
  
  if (isEmergency) {
    newCue = 'GROUND'
    cueReason = 'EMERGENCY OVERRIDE'
  } else if (inCooldown) {
    newCue = state.currentCue
    cueReason = 'IN COOLDOWN - keeping current cue'
  } else {
    newCue = determineCue(state)
    // Explain why
    if (newCue === 'GROUND') {
      cueReason = `T(${tensionResult.smoothed.toFixed(3)})>=${CONFIG.GROUND_ON} AND persist(${state.persistence.groundAboveThreshold.toFixed(1)}s)>=${CONFIG.GROUND_PERSIST}s`
    } else if (newCue === 'VALIDATE') {
      cueReason = `D(${distressResult.smoothed.toFixed(3)})>=${CONFIG.VALIDATE_ON} AND persist(${state.persistence.validateAboveThreshold.toFixed(1)}s)>=${CONFIG.VALIDATE_PERSIST}s AND T<${CONFIG.GROUND_ON}`
    } else if (newCue === 'REFRAME') {
      cueReason = `R(${regulationResult.smoothed.toFixed(3)})>=${CONFIG.REFRAME_ON} AND persist(${state.persistence.reframeAboveThreshold.toFixed(1)}s)>=${CONFIG.REFRAME_PERSIST}s AND T<${CONFIG.GROUND_OFF} AND D<${CONFIG.VALIDATE_OFF}`
    } else {
      cueReason = 'No conditions met OR decay to NEUTRAL'
    }
  }
  
  // Check if cue changed
  const cueChanged = newCue !== state.currentCue
  const previousCue = state.currentCue
  state.currentCue = newCue
  
  // Start cooldown if cue changed to non-neutral
  if (cueChanged && newCue !== 'NEUTRAL' && previousCue !== newCue) {
    startCooldown(state)
  }
  
  // Get final cooldown (after potential startCooldown)
  const finalCooldown = getCooldownRemaining(state)
  
  // Final decision
  console.log(`[Engine] 🎯 CUE DECISION:`)
  console.log(`[Engine]    Previous: ${previousCue}`)
  console.log(`[Engine]    New:      ${newCue} ${cueChanged ? '⚡ CHANGED!' : '(unchanged)'}`)
  console.log(`[Engine]    Reason:   ${cueReason}`)
  console.log(`[Engine]    Cooldown: ${finalCooldown}s`)
  console.log(`[Engine] ─────────────────────────────────────────────────────`)
  
  return {
    cue: newCue,
    cooldown_remaining_sec: finalCooldown,
  }
}

export function getCurrentCue(sessionId: string): CueUpdate {
  const state = getOrCreateState(sessionId)
  return {
    cue: state.currentCue,
    cooldown_remaining_sec: getCooldownRemaining(state),
  }
}

export function resetSession(sessionId: string): void {
  sessionStates.delete(sessionId)
  console.log(`[Engine] 🔄 Reset session ${sessionId}`)
}
