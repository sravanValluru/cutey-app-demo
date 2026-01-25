/**
 * Hume.ai Expression Measurement API types.
 * 
 * These types represent the prosody analysis response from Hume.ai.
 * We only use prosody (speech patterns) - no face or language analysis.
 */

/**
 * Single emotion score from Hume.ai.
 * Scores range from 0 to 1.
 */
export interface EmotionScore {
  name: string
  score: number
}

/**
 * Prosody prediction for a segment of speech.
 */
export interface ProsodyPrediction {
  time: {
    begin: number
    end: number
  }
  emotions: EmotionScore[]
}

/**
 * Prosody analysis result from Hume.ai.
 */
export interface ProsodyResult {
  predictions: ProsodyPrediction[]
}

/**
 * Full response from Hume.ai streaming API.
 */
export interface HumeStreamResponse {
  prosody?: ProsodyResult
  error?: string
}

/**
 * Emotion names we use for composite indices.
 * These must match exactly what Hume.ai returns.
 */
export const TENSION_EMOTIONS = [
  'Anxiety',
  'Fear', 
  'Distress',
  'Pain',
  'Anger',
  'Horror',
  'Excitement',
] as const

export const DISTRESS_EMOTIONS = [
  'Distress',
  'Sadness',
  'Pain',
  'Disappointment',
  'Embarrassment',
] as const

export const REGULATION_EMOTIONS = [
  'Calmness',
  'Relief',
  'Contentment',
  'Joy',
] as const

/**
 * Extract a specific emotion score from predictions.
 * Returns 0 if the emotion is not found (as per spec).
 */
export function getEmotionScore(emotions: EmotionScore[], emotionName: string): number {
  const emotion = emotions.find(e => e.name === emotionName)
  return emotion?.score ?? 0
}

/**
 * Extract all emotion scores as a map for easier access.
 */
export function emotionsToMap(emotions: EmotionScore[]): Map<string, number> {
  return new Map(emotions.map(e => [e.name, e.score]))
}
