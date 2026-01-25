/**
 * Audio encoding utilities for converting PCM audio to WAV format.
 * 
 * Hume.ai requires properly formatted audio files (WAV, MP3, etc.)
 * We use WAV format with proper headers for streaming.
 */

/**
 * Audio configuration constants.
 * These match Hume.ai's expected format.
 */
export const AUDIO_CONFIG = {
  // Sample rate in Hz (16kHz is standard for speech)
  SAMPLE_RATE: 16000,
  
  // Chunk duration in milliseconds
  CHUNK_DURATION_MS: 500,
  
  // Number of samples per chunk
  get SAMPLES_PER_CHUNK() {
    return (this.SAMPLE_RATE * this.CHUNK_DURATION_MS) / 1000
  },
  
  // Minimum audio duration to process (1.5s to filter therapist speech)
  MIN_DURATION_MS: 1500,
  
  // Audio channels (mono)
  CHANNELS: 1,
  
  // Bits per sample
  BITS_PER_SAMPLE: 16,
} as const

/**
 * Convert Float32Array audio samples to base64 encoded WAV.
 * 
 * @param samples - Float32Array of audio samples (-1.0 to 1.0)
 * @param sampleRate - Sample rate of the audio
 * @returns Base64 encoded WAV file
 */
export function float32ToBase64(samples: Float32Array, sampleRate: number = AUDIO_CONFIG.SAMPLE_RATE): string {
  // Convert float32 (-1.0 to 1.0) to int16 (-32768 to 32767)
  const int16Array = new Int16Array(samples.length)
  
  for (let i = 0; i < samples.length; i++) {
    // Clamp to valid range and convert
    const clamped = Math.max(-1, Math.min(1, samples[i]))
    int16Array[i] = clamped < 0 
      ? Math.floor(clamped * 0x8000) 
      : Math.floor(clamped * 0x7FFF)
  }

  // Create WAV file with headers
  const wavBuffer = createWavBuffer(int16Array, sampleRate)
  
  // Convert to base64
  return arrayBufferToBase64(wavBuffer)
}

/**
 * Create a WAV file buffer from PCM int16 samples.
 */
function createWavBuffer(samples: Int16Array, sampleRate: number): ArrayBuffer {
  const numChannels = AUDIO_CONFIG.CHANNELS
  const bitsPerSample = AUDIO_CONFIG.BITS_PER_SAMPLE
  const bytesPerSample = bitsPerSample / 8
  const blockAlign = numChannels * bytesPerSample
  const byteRate = sampleRate * blockAlign
  const dataSize = samples.length * bytesPerSample
  const headerSize = 44
  const totalSize = headerSize + dataSize
  
  const buffer = new ArrayBuffer(totalSize)
  const view = new DataView(buffer)
  
  // RIFF header
  writeString(view, 0, 'RIFF')
  view.setUint32(4, totalSize - 8, true) // File size - 8
  writeString(view, 8, 'WAVE')
  
  // fmt chunk
  writeString(view, 12, 'fmt ')
  view.setUint32(16, 16, true) // Subchunk1Size (16 for PCM)
  view.setUint16(20, 1, true) // AudioFormat (1 for PCM)
  view.setUint16(22, numChannels, true) // NumChannels
  view.setUint32(24, sampleRate, true) // SampleRate
  view.setUint32(28, byteRate, true) // ByteRate
  view.setUint16(32, blockAlign, true) // BlockAlign
  view.setUint16(34, bitsPerSample, true) // BitsPerSample
  
  // data chunk
  writeString(view, 36, 'data')
  view.setUint32(40, dataSize, true) // Subchunk2Size
  
  // Write PCM samples
  const offset = 44
  for (let i = 0; i < samples.length; i++) {
    view.setInt16(offset + i * 2, samples[i], true)
  }
  
  return buffer
}

/**
 * Write a string to a DataView.
 */
function writeString(view: DataView, offset: number, string: string): void {
  for (let i = 0; i < string.length; i++) {
    view.setUint8(offset + i, string.charCodeAt(i))
  }
}

/**
 * Convert ArrayBuffer to base64 string.
 */
function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer)
  let binary = ''
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i])
  }
  return btoa(binary)
}

/**
 * Calculate the duration of audio samples in milliseconds.
 */
export function calculateDurationMs(sampleCount: number, sampleRate: number = AUDIO_CONFIG.SAMPLE_RATE): number {
  return (sampleCount / sampleRate) * 1000
}
