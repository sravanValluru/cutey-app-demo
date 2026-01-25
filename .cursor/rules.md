This project implements the "Voice-Assisted Empathy Companion" POC.

AUTHORITATIVE SPEC:
- docs/Ideology.md is the immutable source of truth.
- Backend logic must match the provided pseudocode, thresholds, timing, and priorities exactly.

HARD CONSTRAINTS:
- Do NOT label emotions.
- Do NOT diagnose.
- Do NOT infer client internal state.
- Do NOT transcribe or store audio.
- Do NOT add cues beyond: GROUND, VALIDATE, REFRAME, NEUTRAL.
- Do NOT modify threshold values unless explicitly instructed.

ARCHITECTURE:
- Empathy Timing Engine lives only in backend/empathyEngine.ts
- UI is display-only; no decision logic.
- Hume.ai is a signal provider, not a decision-maker.

UI:
- Single symbol only.
- No text explanations.
- No popups, sounds, or notifications.

GENERAL:
- Clarity > cleverness.
- Preserve therapist autonomy.
- Avoid refactors that change behavior.
