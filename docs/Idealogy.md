
---

# 🧠 Voice-Assisted Empathy Companion

## POC README — In-Person Mic + Hume.ai (Prosody-Only)

---

## 0. POC Scope (Very Explicit)

This is a **1-week Proof of Concept**, not a production system.

**POC Goal**

> Demonstrate that a therapist can start listening with one click and receive **calm, minimal Therapist Support Cues** (Ground, Validate, Reframe) based on a client’s voice, using **Hume.ai**, without distraction, diagnosis, or emotional labeling.

---

## 1. Core Concept

### 1.1 What This App Is

From a therapist’s perspective:

> **A quiet, one-symbol assistant that listens in the background and gently signals when grounding, validation, or reframing may be helpful.**

The app:

* ❌ Does **not** diagnose emotions
* ❌ Does **not** label the client
* ❌ Does **not** interrupt the session

The app:

* ✅ Supports **empathy timing**
* ✅ Highlights **moments**, not meanings
* ✅ Preserves therapist judgment and presence

---

## 2. Critical Clarification (Must-Read)

> **Hume.ai outputs perceived emotional expression scores derived from voice prosody. These scores do not represent the client’s internal emotional state or diagnostic categories. The Empathy Timing Engine does not threshold or act on individual emotions. Instead, it aggregates and stabilizes multiple expression signals over time to identify moments where grounding, validation, or reframing may be therapeutically appropriate.**

This principle governs **all** design and implementation decisions.

---

## 3. The Heart of the App: Empathy Timing Engine

### 3.1 Definition

> **The Empathy Timing Engine is the decision layer that translates continuous voice-based expression signals into well-timed Therapist Support Cues, while minimizing distraction and preserving therapist presence.**

Everything else (mic, UI, Hume) supports this layer.

---

## 4. Therapist Support Cues (Approved)

These are **not stages** and do **not** follow a fixed order.

### 4.1 GROUND

**Intent:** Reduce activation, slow the moment
**Shown when:** Sustained vocal tension or arousal

Example therapist response:

> “Let’s pause for a second and take a breath together.”

---

### 4.2 VALIDATE

**Intent:** Emotional acknowledgement and safety
**Shown when:** Rising vocal distress or vulnerability

Example therapist response:

> “That sounds really heavy. It makes sense you feel this way.”

---

### 4.3 REFRAME

**Intent:** Perspective-taking when the client is ready
**Shown when:** Voice stabilizes after distress

Example therapist response:

> “Now that we’ve talked through this, how else might we look at it?”

---

### 4.4 NEUTRAL

**Intent:** No cue is needed; the app listens quietly
**Shown when:** None of the cue conditions are met, or after a cue decays below OFF thresholds for a sustained period
**UI behavior:** Show only the Listening / neutral mic symbol (no cue text)

---

## 5. UI Flow (Very Specific)

### 5.1 Initial State

Single large mic icon.

```
🎙️
Tap to start listening
```

---

### 5.2 Permission & Start

1. Therapist clicks mic icon
2. Browser requests microphone permission
3. Therapist allows access
4. App enters **Listening** state

```
🎙️ Listening…
```

---

### 5.3 Active Cue Display

The same symbol transforms based on backend response.

```
🟡 GROUND
🔵 VALIDATE
🟢 REFRAME
```

Rules:

* Only **one cue** visible at a time
* No pop-ups, no sound, no explanations
* Therapist can ignore it completely

---

## 6. Technical Architecture

```
In-Room Microphone
        ↓
Frontend (Browser App)
        ↓
Backend (WebSocket)
        ↓
Hume.ai Expression Measurement (WebSocket)
        ↓
Empathy Timing Engine
        ↓
Frontend UI (Single Symbol)
```

---

## 7. Modality Choice (POC)

* **Prosody only**
* No transcription
* No language analysis
* No speaker identification or diarization

This is a **deliberate design choice**, not a limitation.

---

## 8. Speaker Identity Handling (Explicit Design Decision)

### 8.1 What We Do NOT Do in This POC

* No speaker diarization
* No voice enrollment
* No therapist/client voice classification

Hume.ai does **not** differentiate speakers; it analyzes the audio stream as provided.

---

### 8.2 Why This Is Acceptable (and Intentional)

* The app does **not** aim to identify who is speaking
* It aims to detect **session-level vocal patterns** relevant to empathy timing
* Therapist speech is typically:

  * Shorter
  * Calmer
  * Filtered out by smoothing and persistence rules

The Empathy Timing Engine relies on:

* Temporal smoothing
* Persistence thresholds
* Conservative cue logic

This naturally minimizes therapist speech influence **without disrupting therapy flow**.

---

### 8.3 POC Mitigation (Lightweight)

* Ignore audio segments shorter than **1.5–2 seconds**
* Use conservative thresholds and cooldowns

No additional AI models are required.

---

## 9. What Hume.ai Provides

* Continuous **speech prosody expression scores**
* ~48 perceived expression dimensions
* Scores range 0–1
* Represent *how the voice sounds to human listeners*, not internal emotion

Hume is treated as a **signal provider**, not a decision-maker.

---

## 10. Composite Indices (POC-Friendly)

We do **not** operate on all 48 dimensions directly.

The engine computes **three composite indices**:

* `TensionIndex` → Ground
* `DistressIndex` → Validate
* `RegulationIndex` → Reframe

---

## 11. Composite Index Formulas (Concrete)

### 11.1 TensionIndex

```
TensionIndex =
  0.6 * max( Anxiety, Fear, Distress, Pain, Anger, Horror, Excitement )
+ 0.4 * mean( Anxiety, Fear, Distress, Pain )
```

---

### 11.2 DistressIndex

```
DistressIndex =
  0.6 * max( Distress, Sadness, Pain, Disappointment, Embarrassment )
+ 0.4 * mean( Distress, Sadness, Pain )
```

---

### 11.3 RegulationIndex

```
RegulationIndex =
  0.6 * max( Calmness, Relief, Contentment, Joy )
+ 0.4 * mean( Calmness, Relief )
```

> If a dimension is missing from Hume output, treat its score as `0`.

---

## 12. Timing & Smoothing Rules

### 12.1 Processing Tick

* Evaluate indices every **1 second**

### 12.2 Smoothing Window

* Rolling average over **6 seconds**

### 12.3 Anti-Spike Clamp (Recommended)

* If new raw score differs from smoothed score by > **0.35**, clamp toward smoothed

---

## 13. Thresholds & Persistence (POC Defaults)

### ON Thresholds

* `GROUND_ON = 0.68`
* `VALIDATE_ON = 0.62`
* `REFRAME_ON = 0.60`

### OFF Thresholds (Hysteresis)

* `GROUND_OFF = 0.55`
* `VALIDATE_OFF = 0.50`
* `REFRAME_OFF = 0.48`

### Persistence

* `GROUND_PERSIST = 3 seconds`
* `VALIDATE_PERSIST = 2 seconds`
* `REFRAME_PERSIST = 5 seconds`

---

## 14. Priority Logic (Approved)

Highest safety first:

1. **GROUND**
2. **VALIDATE**
3. **REFRAME**
4. **NEUTRAL**

---

## 15. Cooldown & Rate Limiting

### 15.1 Cooldown

* After showing any cue → **30 seconds**
* No cue switching during cooldown

### 15.2 Emergency Override (Optional)

* If `TensionIndex ≥ 0.82` for 2 seconds → force **GROUND**

---

## 16. Decision Algorithm (Pseudocode)

```
if inCooldown and not emergencyOverride:
    keep currentCue
    return

T = TensionIndex
D = DistressIndex
R = RegulationIndex

if T >= 0.68 for ≥3s:
    setCue(GROUND)
elif D >= 0.62 for ≥2s and T < 0.68:
    setCue(VALIDATE)
elif R >= 0.60 for ≥5s and T < 0.55 and D < 0.50:
    setCue(REFRAME)
else:
    decay to NEUTRAL when OFF thresholds persist
```

---

## 17. Backend → Frontend Contract

```json
{
  "cue": "GROUND | VALIDATE | REFRAME | NEUTRAL",
  "cooldown_remaining_sec": 0
}
```

Frontend renders the symbol only.

---

## 18. Privacy & Ethics (POC Level)

* Audio is **streamed only**
* No storage by default
* Therapist explicitly starts listening
* Client informed for demo use

---

## 19. One-Sentence Demo Explanation

> “The therapist clicks one mic button, and the app quietly listens in the background, showing a single symbol only when grounding, validation, or reframing may help—without interrupting the session.”

---