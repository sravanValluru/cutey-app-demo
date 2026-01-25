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
- Empathy Timing Engine lives only in src/lib/empathy/engine.ts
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

---

## VERSION MANAGEMENT (IMPORTANT)

When the user requests a commit or asks to save changes:

### 1. Determine Version Bump
- **PATCH** (0.0.X): Bug fixes, small tweaks, documentation updates
- **MINOR** (0.X.0): New features, significant improvements, non-breaking changes
- **MAJOR** (X.0.0): Breaking changes, major rewrites, API changes

### 2. Update package.json
Update the `"version"` field in `package.json` to the new version.

### 3. Create Changelog
Create a new file: `changelogs/changelog_v{VERSION}.md`

Changelog format:
```markdown
# Changelog v{VERSION}

**Release Date:** {YYYY-MM-DD}

## Summary
Brief description of this release.

### Features
- New feature 1
- New feature 2

### Bug Fixes
- Fixed issue 1
- Fixed issue 2

### Changes
- Changed behavior 1
- Updated configuration 2

### Files Changed
- `path/to/file1.ts` - Description
- `path/to/file2.ts` - Description
```

### 4. Commit Message Format
```
v{VERSION}: Brief summary of changes

- Bullet point 1
- Bullet point 2
```

### Current Version
Check `package.json` for current version before bumping.

### Example Workflow
1. User: "Commit these changes"
2. Read current version from package.json (e.g., 0.2.0)
3. Determine bump type (e.g., PATCH for bug fix → 0.2.1)
4. Update package.json version to 0.2.1
5. Create changelogs/changelog_v0.2.1.md
6. Commit with message: "v0.2.1: Description of changes"
