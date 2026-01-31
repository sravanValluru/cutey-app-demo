# Changelog v0.4.0

**Release Date:** 2026-01-31

## UI Redesign & Theme Centralization

Complete redesign of login and app pages to match the empathy companion HTML template, with centralized theme constants for maintainability.

### Features

#### Visual Redesign
- Glassmorphism effects with frosted-glass backgrounds and blur
- Ambient animated backgrounds with floating gradient shapes
- State-based color transitions (NEUTRAL, LISTENING, GROUND, VALIDATE, REFRAME)
- Custom pulse ring animations for the listening state
- Updated typography with Spectral (headings) and Work Sans (body) fonts

#### Login Page
- Redesigned lock icon with sage gradient and ripple animation
- Glassmorphism form card with proper padding and shadows
- Sage-colored focus states on input fields
- Gradient "Continue" button with hover effects

#### App Page (Listening Interface)
- Large 200px microphone circle as primary interaction target
- Dynamic gradients based on current cue state
- Pulse ring animations during active listening
- Redesigned "Stop Listening" pill button
- Cue labels with state-specific colors and borders

#### Theme System
- Centralized color constants in `src/lib/theme/colors.ts`
- Barrel export for clean imports: `import { colors } from '@/lib/theme'`
- Shadow constants for consistent elevation
- TypeScript types for color keys

### Changes

#### Tailwind Configuration
- Extended color palette: sage, cream, sand, charcoal, ocean, mint, amber, blush, gold
- Custom font families: spectral, work-sans
- Custom animations: float, icon-pulse, ripple, fade-in, pulse-ring
- Custom shadows: soft, medium

#### Font Loading
- Migrated from CSS @import to next/font/google for optimized loading
- Spectral: weights 300, 400, 600
- Work Sans: weights 300, 400, 500, 600

### Files Created

| File | Description |
|------|-------------|
| `src/lib/theme/colors.ts` | Centralized color and shadow constants |
| `src/lib/theme/index.ts` | Barrel export for theme |

### Files Modified

| File | Change |
|------|--------|
| `src/app/globals.css` | Added @theme directive, animations, glassmorphism utilities, state backgrounds |
| `src/app/layout.tsx` | Configured next/font/google for Spectral and Work Sans |
| `src/app/login/page.tsx` | Complete redesign with new styles, imports colors from theme |
| `src/app/page.tsx` | State-based background classes, simplified layout |
| `src/components/CueDisplay.tsx` | Mic circle with pulse rings, dynamic cue colors |
| `src/components/MicButton.tsx` | Redesigned as "Stop Listening" pill button |
| `src/components/ConnectionStatus.tsx` | Updated to use theme colors |
| `tailwind.config.ts` | Extended theme with colors, fonts, animations |
| `package.json` | Version bump to 0.4.0 |
