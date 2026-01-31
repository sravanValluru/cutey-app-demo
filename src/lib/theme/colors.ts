/**
 * Centralized color constants for the Voice-Empathy Companion
 * 
 * These colors are used throughout the app for consistent theming.
 * Import from '@/lib/theme' or '@/lib/theme/colors'
 */

export const colors = {
  // Primary palette - Sage greens
  sage: '#8B9D83',
  sageLight: '#A8B9A0',
  sageDark: '#6B7D63',
  
  // Neutrals
  cream: '#F5F3EE',
  sand: '#E8E4DC',
  charcoal: '#2D3436',
  charcoalLight: '#636E72',
  
  // Accent colors
  ocean: '#4A7C89',
  oceanLight: '#6B9DAA',
  mint: '#9BC4BC',
  mintDark: '#7FB3AB',
  amber: '#D4A574',
  blush: '#E8B4B8',
  
  // Cue-specific colors
  gold: '#F4C542',
  goldDark: '#E8AC3D',
} as const

export type ColorKey = keyof typeof colors

/**
 * Shadow constants
 */
export const shadows = {
  soft: '0 2px 20px rgba(45, 52, 54, 0.06)',
  medium: '0 8px 40px rgba(45, 52, 54, 0.12)',
} as const

export type ShadowKey = keyof typeof shadows
