# Voice-Empathy Companion

A **therapist-facing support tool** that passively listens to vocal expression patterns and gently highlights moments when additional empathic attention may be helpful.

> **Note**: This is a Proof of Concept (POC) application. It is designed for research and demonstration purposes.

## Overview

The Voice-Empathy Companion analyzes vocal prosody (tone, rhythm, tension) in real-time during therapy sessions and provides subtle visual cues to help therapists identify optimal moments for:

- **GROUND** - Moments of high tension requiring grounding techniques
- **VALIDATE** - Moments of emotional distress needing validation
- **REFRAME** - Calm moments suitable for cognitive reframing
- **NEUTRAL** - No specific intervention suggested

### Key Principles

- **Therapist-facing only** - Never client-facing
- **No emotion labels** - Does not tell therapists what the client is feeling
- **No diagnosis** - Does not make clinical assessments
- **No transcription** - Audio is analyzed but never stored or transcribed
- **Preserves autonomy** - Therapists make all clinical decisions

## Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend | Next.js 15 (App Router), React 19, Tailwind CSS v4 |
| Real-time | Socket.IO (WebSocket) |
| Audio Analysis | Hume AI Expression Measurement API (prosody) |
| Deployment | Docker, Railway |
| Language | TypeScript |

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        Browser                               │
│  ┌──────────┐  ┌──────────────┐  ┌───────────────────────┐ │
│  │ MicButton│  │  CueDisplay  │  │  ConnectionStatus     │ │
│  └────┬─────┘  └──────▲───────┘  └───────────────────────┘ │
│       │               │                                      │
│  ┌────▼───────────────┴──────────────────────────────────┐ │
│  │              useSocket + useMicrophone                 │ │
│  │         (Audio capture → Base64 WAV encoding)         │ │
│  └────────────────────────┬──────────────────────────────┘ │
└───────────────────────────┼──────────────────────────────────┘
                            │ Socket.IO (WebSocket)
                            ▼
┌─────────────────────────────────────────────────────────────┐
│                     Next.js Server                           │
│  ┌────────────────────────────────────────────────────────┐ │
│  │                  Socket.IO Server                       │ │
│  │              (src/lib/socket/handlers.ts)              │ │
│  └────────────────────────┬───────────────────────────────┘ │
│                           │                                  │
│  ┌────────────────────────▼───────────────────────────────┐ │
│  │              Hume AI Connection                         │ │
│  │           (src/lib/hume/connection.ts)                 │ │
│  │         WebSocket → Hume Expression API                │ │
│  └────────────────────────┬───────────────────────────────┘ │
│                           │                                  │
│  ┌────────────────────────▼───────────────────────────────┐ │
│  │              Empathy Timing Engine v2                   │ │
│  │             (src/lib/empathy/engine.ts)                │ │
│  │                                                         │ │
│  │  48 Emotions → 3 Indices → Smoothing → Persistence     │ │
│  │                     → Cue Decision                      │ │
│  └────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
```

## Empathy Timing Engine

The core logic resides in `src/lib/empathy/engine.ts`. It processes Hume AI prosody results through a multi-stage pipeline:

### 1. Index Calculation

Three composite indices are computed from 48 Hume emotions:

| Index | Formula | Key Emotions |
|-------|---------|--------------|
| **Tension (T)** | 0.6×max + 0.4×mean | Anxiety, Fear, Distress, Pain, Anger, Horror |
| **Distress (D)** | 0.6×max + 0.4×mean | Sadness, Distress, Pain, Empathic Pain, Shame, Guilt |
| **Regulation (R)** | 0.6×max + 0.4×mean | Calmness, Relief, Contentment, Joy, Serenity |

### 2. Smoothing

- Anti-spike clamping (reduces sudden jumps by 50%)
- Moving average over last 2 Hume segments

### 3. Persistence

Cues require sustained signals, not momentary spikes:

| Cue | ON Threshold | Persistence Required |
|-----|-------------|---------------------|
| GROUND | T ≥ 0.70 | 2.0 seconds |
| VALIDATE | D ≥ 0.60 | 1.0 seconds |
| REFRAME | R ≥ 0.60 | 5.0 seconds |

### 4. Decision Logic

```
Priority: EMERGENCY → COOLDOWN → GROUND → VALIDATE → REFRAME → NEUTRAL

GROUND:   T ≥ 0.70 AND persistence ≥ 2s AND dominance(T-D) ≥ 0.10
VALIDATE: D ≥ 0.60 AND persistence ≥ 1s
REFRAME:  R ≥ 0.60 AND persistence ≥ 5s AND T < 0.55 AND D < 0.45
```

## Demo vs Normal Mode

CueTy includes a live **Demo vs Normal** mode toggle for academic presentations.

- **Demo mode** is the default for hosted/classroom demos and uses higher sensitivity so subtle prosody changes are visible.
- **Normal mode** reflects conservative, real-world behavior and typically produces fewer cues.
- Demo mode increases false positives and is **not intended for clinical use**.
- Mode switching happens live via the UI toggle (no page reload required).

## Getting Started

### Prerequisites

- Node.js 20+
- npm or yarn
- Hume AI API Key ([Get one here](https://dev.hume.ai))

### Installation

```bash
# Clone the repository
git clone <repo-url>
cd cutey-app-demo

# Install dependencies
npm install

# Set up environment variables
cp .env.example .env.local
# Edit .env.local and add your HUME_API_KEY
```

### Development

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Production Build

```bash
npm run build
npm start
```

### Docker

```bash
# Build
docker build -t voice-empathy-companion .

# Run
docker run -p 3000:3000 -e HUME_API_KEY=your_key voice-empathy-companion
```

## Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `HUME_API_KEY` | Hume AI API key for prosody analysis | Yes |
| `HUME_SECRET_KEY` | Hume AI secret key (if using OAuth) | No |
| `PORT` | Server port (default: 3000) | No |
| `NODE_ENV` | Environment (development/production) | No |

## Project Structure

```
src/
├── app/                    # Next.js App Router
│   ├── api/health/         # Health check endpoint
│   ├── globals.css         # Global styles
│   ├── layout.tsx          # Root layout
│   └── page.tsx            # Main UI page
├── components/             # React components
│   ├── ConnectionStatus.tsx
│   ├── CueDisplay.tsx      # Visual cue indicator
│   └── MicButton.tsx       # Microphone control
├── hooks/                  # Custom React hooks
│   ├── useMicrophone.ts    # Audio capture
│   └── useSocket.ts        # Socket.IO client
├── lib/                    # Core libraries
│   ├── audio/encoder.ts    # WAV encoding
│   ├── empathy/engine.ts   # 🧠 Empathy Timing Engine
│   ├── hume/               # Hume AI integration
│   │   ├── connection.ts
│   │   └── types.ts
│   └── socket/             # Socket.IO server
│       ├── handlers.ts
│       ├── io.ts
│       └── types.ts
└── pages/api/              # Pages Router (for Socket.IO init)
    └── socket.ts
```

## Documentation

- **[docs/Proposal_Context.md](docs/Proposal_Context.md)** - Research context and clinical rationale
- **[docs/Ideology.md](docs/Idealogy.md)** - Immutable product specification
- **[docs/Ethics.md](docs/Ethics.md)** - Ethical boundaries and constraints
- **[.cursor/plans/app_v0.plan.md](.cursor/plans/app_v0.plan.md)** - Original implementation plan

## Deployment

### Railway

1. Connect your GitHub repository to Railway
2. Set environment variables in Railway dashboard
3. Deploy (Railway auto-detects Dockerfile)

The app includes:
- `railway.toml` - Railway configuration
- `Dockerfile` - Multi-stage production build
- Health check at `/api/health`

## Changelog

See [changelogs/](changelogs/) directory for version history.

## Constraints & Limitations

### By Design
- No emotion labeling to users
- No clinical diagnosis
- No audio storage or transcription
- Single visual cue only (no text explanations)
- Therapist autonomy preserved

### Technical
- Requires stable internet for Hume AI
- WebSocket connection required
- Browser microphone permission needed

## License

This project is private and proprietary.

## Acknowledgments

- [Hume AI](https://hume.ai) - Expression measurement API
- Research grounded in psychotherapy and stress physiology literature
