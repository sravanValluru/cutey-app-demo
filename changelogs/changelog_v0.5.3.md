# Changelog v0.5.3

**Release Date:** 2026-01-31

## Summary
Fix session timer drift when muting by freezing the countdown and resuming from an authoritative server timestamp.

### Features
- None.

### Bug Fixes
- Prevent countdown time loss while muted by freezing the UI timer.
- Ensure server resumes timing correctly on unmute.

### Changes
- Added mute/unmute socket events and remaining-time sync for countdown accuracy.
- Session timer now pauses on mute and resumes with updated timeout.

### Files Changed
- `.env.example` - Added `NEXT_PUBLIC_MAX_SESSION_TIME_MIN` setting.
- `src/lib/socket/types.ts` - Added session timing events and mute/unmute events.
- `src/lib/socket/handlers.ts` - Pause/resume timer with remaining time sync.
- `src/hooks/useSocket.ts` - Track remaining time and expose mute/unmute notifications.
- `src/hooks/useSessionTimer.ts` - Freeze countdown during mute using remaining time.
- `src/app/page.tsx` - Wire remaining time into timer hook and mute notifications.
- `src/components/CueDisplay.tsx` - Show session countdown.
- `src/components/SessionEndedModal.tsx` - Session timeout UX modal.
