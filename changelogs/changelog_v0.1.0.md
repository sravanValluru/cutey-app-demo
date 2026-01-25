# Changelog v0.1.0

**Release Date:** 2026-01-24

## Initial Release

This is the initial proof-of-concept implementation of the Voice-Empathy Companion.

### Features

#### Core Application
- Next.js 15 App Router with TypeScript
- Real-time WebSocket communication via Socket.IO
- Hume AI integration for prosody analysis
- Docker containerization for deployment

#### UI Components
- `CueDisplay` - Visual indicator showing current empathy cue
- `MicButton` - One-click microphone control
- `ConnectionStatus` - Server and Hume connection status

#### Empathy Timing Engine (v1)
- Three composite indices: Tension, Distress, Regulation
- Basic smoothing with 4-second window
- Persistence-based cue triggering
- Cooldown system to prevent rapid cue changes
- Emergency override for extreme tension

#### Audio Processing
- Web Audio API microphone capture
- Float32 to WAV encoding
- Base64 streaming to server

### Known Issues
- VALIDATE cue blocked when Tension is high (fixed in v0.2.0)
- Persistence accumulation too slow with rapid Hume responses (fixed in v0.2.0)

### Technical Notes
- Socket.IO initialized via Pages Router API route
- Hume WebSocket connection managed server-side
- All empathy logic isolated in `src/lib/empathy/engine.ts`
