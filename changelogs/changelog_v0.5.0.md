# Changelog v0.5.0

**Release Date:** 2026-01-31

## Mute/Unmute Feature

Added the ability to mute and unmute during an active listening session without stopping the session, preserving session state.

### Features

#### Mute/Unmute Toggle
- Tap the mic circle during an active session to toggle mute/unmute
- Audio capture pauses while muted but session stays active
- Socket connection and microphone permissions preserved
- Instant resume when unmuting

#### Visual Feedback
- Muted state shows dimmed gray mic circle
- Mic icon displays diagonal slash when muted
- Pulse ring animations pause when muted
- Status text shows "Muted" with "Tap to resume listening" subtext
- Background returns to default color when muted

#### Separate Controls
- Mic circle: Start session (when inactive) or toggle mute (when active)
- "Stop Listening" button: Fully ends the session

### Changes

#### useMicrophone Hook
- Added `isMuted` state to track mute status
- Added `toggleMute()` function
- Audio buffer discarded when muted (not sent to server)
- Mute state resets when session stops

#### CueDisplay Component
- Added `isMuted` prop for visual state management
- Dynamic aria-labels based on mute state
- Cue labels hidden while muted

#### Main Page
- Separated handlers: `handleMicCircleClick` and `handleStopClick`
- Background state accounts for muted status

### Files Modified

| File | Change |
|------|--------|
| `src/hooks/useMicrophone.ts` | Added isMuted state, toggleMute function, skip processing when muted |
| `src/components/CueDisplay.tsx` | Added muted visual state, icon, text updates |
| `src/app/page.tsx` | Separate handlers for mic circle and stop button |
| `package.json` | Version bump to 0.5.0 |
