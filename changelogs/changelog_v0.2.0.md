# Changelog v0.2.0

**Release Date:** 2026-01-25

## Empathy Timing Engine v2

Major overhaul of the empathy engine to fix critical bugs and improve cue accuracy.

### Bug Fixes

#### VALIDATE Blocking Issue (Critical)
- **Problem:** VALIDATE was blocked whenever `T >= GROUND_ON`, causing it to never fire during high-distress moments (where distress often co-occurs with tension)
- **Fix:** Removed the `T < GROUND_ON` gate from VALIDATE condition
- **Impact:** VALIDATE now correctly fires when distress is high and sustained, regardless of tension level

#### Persistence Accumulation Bug
- **Problem:** `tickDelta` was based on real-time between process calls (~1-10ms), not audio segment duration (1-5s), causing persistence to never accumulate enough
- **Fix:** Changed to use Hume audio segment duration for persistence accumulation
- **Impact:** A 4-second audio segment now adds ~4 seconds to persistence (previously ~0.001 seconds)

#### Smoothing Window Semantics
- **Problem:** `SMOOTHING_WINDOW_SEC` was misleadingly named and used as sample count
- **Fix:** Renamed to `SMOOTHING_WINDOW_SAMPLES` and set to 2 for faster response

### New Features

#### Dominance Logic for GROUND
- Added `dominance = T - D` calculation
- GROUND now requires `dominance >= 0.10` (tension must exceed distress by 10%)
- Prevents GROUND from firing when distress is actually the dominant emotion

#### Enhanced Logging
- Added dominance values to all debug logs
- Clearer threshold comparison output
- Better cue decision reasoning in logs

### Configuration Changes

| Setting | v0.1.0 | v0.2.0 |
|---------|--------|--------|
| `SMOOTHING_WINDOW` | 4 (seconds) | 2 (samples) |
| `GROUND_ON` | 0.35 | 0.70 |
| `VALIDATE_ON` | 0.30 | 0.60 |
| `REFRAME_ON` | 0.25 | 0.60 |
| `GROUND_OFF` | 0.25 | 0.55 |
| `VALIDATE_OFF` | 0.20 | 0.45 |
| `REFRAME_OFF` | 0.18 | 0.48 |
| `REFRAME_PERSIST` | 2s | 5s |
| `COOLDOWN_SEC` | 10s | 20s |
| `EMERGENCY_THRESHOLD` | 0.50 | 0.82 |

### Emotion Mapping Changes

#### Tension Index
- **Removed:** `Excitement` (not always negative)

#### Distress Index
- **Added:** `Shame`, `Guilt` (vulnerability cluster expansion)

#### Regulation Index
- **Mean emotions changed:** `Calmness, Relief, Serenity` (was: `Calmness, Relief, Contentment`)

### Documentation
- Added comprehensive README.md
- Created changelog system under `/changelogs/`
- Added version management rules to `.cursor/rules.md`

### Files Changed
- `src/lib/empathy/engine.ts` - Complete rewrite of cue decision logic
- `README.md` - New comprehensive documentation
- `.cursor/rules.md` - Added version management rules
- `changelogs/` - New directory for version history
