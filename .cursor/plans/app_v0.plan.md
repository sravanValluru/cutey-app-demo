---
name: Voice-Empathy Companion v0
overview: A complete technical plan for building a therapist-facing proof of concept that streams voice prosody to Hume.ai and displays calm, minimal support cues (GROUND, VALIDATE, REFRAME, NEUTRAL) using Next.js, socket.io, Tailwind CSS, shadcn/ui, Docker, and Railway.
todos:
  - id: scaffold
    content: "Project scaffolding: Next.js App Router (standalone output), Tailwind, shadcn/ui, src/lib/ structure, Dockerfile"
    status: pending
  - id: socketio
    content: "socket.io integration: api/socket/route.ts, globalThis singleton in src/lib/socket/io.ts, handlers, client hook"
    status: pending
  - id: audio
    content: "Audio capture: Web Audio API, src/lib/audio/encoder.ts, chunking, streaming to backend"
    status: pending
  - id: hume
    content: "Hume.ai integration: src/lib/hume/connection.ts, prosody model, audio forwarding, response parsing"
    status: pending
  - id: engine
    content: "Empathy Timing Engine in src/lib/empathy/engine.ts: indices, smoothing, thresholds, persistence, priority, cooldown, override"
    status: pending
  - id: ui
    content: "UI implementation: mic button, CueDisplay component, Tailwind styling"
    status: pending
  - id: deploy
    content: "Railway deployment: health check API route, Dockerfile (next build + next start), env vars, WebSocket test"
    status: pending
  - id: edge-cases
    content: "Edge case testing: permission denial, disconnection, cooldown, emergency override, socket reconnection"
    status: pending
isProject: false
---

# Voice-Empathy Companion v0 Technical Plan

---

## 1. System Overview

The Voice-Empathy Companion is a **therapist-facing support tool** that:

- Captures in-room audio via browser microphone (one-click start)
- Streams audio to backend via socket.io
- Forwards audio to Hume.ai Expression Measurement WebSocket (prosody-only)
- Processes Hume.ai expression scores through the **Empathy Timing Engine**
- Emits a single Therapist Support Cue to the frontend UI

**Core Principle:** Hume.ai is a signal provider, not a decision-maker. The Empathy Timing Engine aggregates and stabilizes expression signals to identify moments where grounding, validation, or reframing may be appropriate.

**Allowed Cues (immutable):**

- `GROUND` - Reduce activation, slow the moment
- `VALIDATE` - Emotional acknowledgement and safety
- `REFRAME` - Perspective-taking when client is ready
- `NEUTRAL` - No cue needed, listening quietly

---

## 2. Textual Architecture Diagram

```mermaid
flowchart TB
    subgraph browser [Browser - Frontend]
        MIC[Microphone via Web Audio API]
        UI[Single Symbol UI]
        SOCK_CLIENT[socket.io Client]
    end
    
    subgraph nextjs [Next.js Server - next start]
        NEXT_HTTP[Next.js Internal HTTP Server]
        APP_ROUTER[App Router]
        API_SOCKET[api/socket/route.ts]
        subgraph lib [src/lib - Backend Logic]
            SOCKET_INIT[socket/io.ts - globalThis singleton]
            SOCKET_HANDLERS[socket/handlers.ts]
            HUME_CONN[hume/connection.ts]
            ENGINE[empathy/engine.ts]
        end
    end
    
    subgraph external [External Services]
        HUME[Hume.ai Expression Measurement API]
    end
    
    MIC -->|"audio chunks (base64)"| SOCK_CLIENT
    SOCK_CLIENT -->|"WebSocket upgrade"| NEXT_HTTP
    NEXT_HTTP --> API_SOCKET
    API_SOCKET --> SOCKET_INIT
    SOCKET_INIT --> SOCKET_HANDLERS
    SOCKET_HANDLERS -->|"forward audio"| HUME_CONN
    HUME_CONN -->|"WebSocket (prosody)"| HUME
    HUME -->|"expression scores"| HUME_CONN
    HUME_CONN -->|"raw scores"| ENGINE
    ENGINE -->|"{ cue, cooldown_remaining_sec }"| SOCKET_HANDLERS
    SOCKET_HANDLERS -->|socket.io| SOCK_CLIENT
    SOCK_CLIENT -->|"cue update"| UI
```

**Data Flow Summary:**

1. Browser mic → base64 audio chunks → socket.io → Backend
2. Backend → Hume.ai WebSocket (prosody model)
3. Hume.ai → expression scores → Backend Empathy Timing Engine
4. Engine → `{ cue, cooldown_remaining_sec }` → socket.io → Frontend
5. Frontend renders single symbol only

---

## 3. Next.js + socket.io Structural Plan

### 3.1 Architecture Decision: Framework-Pure Next.js with globalThis Singleton

**Choice:** Pure Next.js App Router application where Next.js owns the HTTP server. socket.io is initialized via a Node-runtime API route and stored as a singleton using `globalThis`. No custom server entry point exists.

**Justification:**

- Next.js fully owns the HTTP server lifecycle
- socket.io attaches to Next.js's internal HTTP server via API route
- `globalThis` provides process-level singleton storage that survives across requests
- All logic lives in `src/lib/` - the API route only triggers initialization
- Railway runs standard `next build` + `next start`
- Node runtime (not Edge) in API route ensures WebSocket compatibility
- No custom server complexity - pure framework deployment

**How socket.io Works Without Custom Server:**

1. Client calls `/api/socket` API route to trigger initialization
2. API route accesses the underlying HTTP server via `res.socket.server`
3. socket.io Server is created and stored in `globalThis.io`
4. Subsequent socket.io connections work via the established server
5. The singleton persists for the lifetime of the Next.js process

### 3.2 Directory Structure

```
cutey-app-demo/
├── src/
│   ├── app/                        # Next.js App Router
│   │   ├── layout.tsx              # Root layout
│   │   ├── page.tsx                # Single-page UI
│   │   ├── globals.css             # Tailwind base styles
│   │   └── api/
│   │       ├── socket/
│   │       │   └── route.ts        # socket.io initialization endpoint
│   │       └── health/
│   │           └── route.ts        # Health check endpoint
│   ├── components/
│   │   └── CueDisplay.tsx          # Single symbol component
│   ├── hooks/
│   │   ├── useSocket.ts            # socket.io client hook
│   │   └── useMicrophone.ts        # Web Audio API mic hook
│   └── lib/
│       ├── socket/
│       │   ├── io.ts               # socket.io globalThis singleton
│       │   └── handlers.ts         # socket.io event handlers
│       ├── hume/
│       │   └── connection.ts       # Hume.ai WebSocket manager
│       ├── empathy/
│       │   └── engine.ts           # Empathy Timing Engine (ONLY HERE)
│       └── audio/
│           └── encoder.ts          # Base64 audio encoding utilities
├── Dockerfile
├── docker-compose.yml
├── package.json
├── next.config.js
├── tailwind.config.js
├── tsconfig.json
└── .env.example
```

**Note:** No `server.ts` file exists. Next.js is the sole entry point.

### 3.3 socket.io Initialization via API Route

The socket.io server is initialized through an API route that:

- Uses Node runtime (not Edge)
- Accesses the underlying HTTP server via response socket
- Stores the socket.io instance in `globalThis`
- Returns immediately after initialization
```typescript
// Conceptual structure (not implementation code)
// src/app/api/socket/route.ts
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

import type { NextApiResponseServerIO } from '@/lib/socket/types'
import { initSocketIO } from '@/lib/socket/io'

export async function GET(req: Request) {
  // Access underlying server and initialize socket.io
  // Returns { initialized: true } or { initialized: false, error: string }
}
```


### 3.4 globalThis Singleton Pattern

The socket.io server is stored as a singleton using `globalThis`:

```typescript
// Conceptual structure (not implementation code)
// src/lib/socket/io.ts
import { Server as SocketIOServer } from 'socket.io'
import type { Server as HTTPServer } from 'http'
import { setupHandlers } from './handlers'

// Extend globalThis for TypeScript
declare global {
  var io: SocketIOServer | undefined
}

export function initSocketIO(httpServer: HTTPServer): SocketIOServer {
  if (globalThis.io) {
    console.log('socket.io already initialized')
    return globalThis.io
  }

  const io = new SocketIOServer(httpServer, {
    path: '/api/socketio',
    addTrailingSlash: false,
    cors: { origin: '*', methods: ['GET', 'POST'] }
  })

  setupHandlers(io)  // From handlers.ts
  globalThis.io = io
  
  console.log('socket.io initialized')
  return io
}

export function getIO(): SocketIOServer {
  if (!globalThis.io) {
    throw new Error('socket.io not initialized - call /api/socket first')
  }
  return globalThis.io
}
```

**Why globalThis?**

- `globalThis` persists across all requests in the same Node.js process
- Prevents re-initialization on every API call
- Standard JavaScript - no external dependencies
- Works correctly with Next.js's module caching in production

### 3.5 Frontend Responsibilities

- **Mic permission request:** Browser `navigator.mediaDevices.getUserMedia()`
- **Audio capture:** Web Audio API `AudioContext` + `MediaStreamAudioSourceNode`
- **Audio chunking:** `AudioWorklet` (preferred) or `ScriptProcessorNode`
- **Base64 encoding:** Convert PCM to base64 string before socket emit
- **socket.io connection:** `socket.io-client` with reconnection logic
- **Initialization call:** Fetch `/api/socket` before connecting socket.io client
- **State model:** Single state: `{ cue: string, cooldownSec: number, isListening: boolean }`
- **UI rendering:** Single symbol based on `cue` value

**Explicit Frontend Exclusions:**

- NO threshold calculations
- NO index computations
- NO smoothing logic
- NO cue decision logic
- NO emotion labels or interpretations

### 3.6 Backend Responsibilities

- **socket.io initialization:** `src/app/api/socket/route.ts` (triggers only)
- **socket.io singleton:** `src/lib/socket/io.ts` (globalThis storage)
- **socket.io event handlers:** `src/lib/socket/handlers.ts`
- **Hume.ai WebSocket management:** `src/lib/hume/connection.ts`
- **Audio forwarding to Hume:** `src/lib/hume/connection.ts`
- **Empathy Timing Engine:** `src/lib/empathy/engine.ts` (ONLY HERE)
- **Cue emission to frontend:** `src/lib/socket/handlers.ts`

### 3.7 Client Connection Flow

```mermaid
sequenceDiagram
    participant Browser
    participant NextJS as Next.js Server
    participant SocketIO as socket.io (globalThis)
    participant Hume as Hume.ai

    Browser->>NextJS: GET /api/socket (initialize)
    NextJS->>SocketIO: initSocketIO(httpServer)
    SocketIO-->>NextJS: { initialized: true }
    NextJS-->>Browser: 200 OK
    
    Browser->>SocketIO: socket.io connect
    SocketIO-->>Browser: connected
    
    Browser->>SocketIO: emit('start-listening')
    SocketIO->>Hume: WebSocket connect
    
    loop Audio Streaming
        Browser->>SocketIO: emit('audio-chunk', base64)
        SocketIO->>Hume: forward audio
        Hume-->>SocketIO: expression scores
        SocketIO->>SocketIO: Empathy Engine processing
        SocketIO-->>Browser: emit('cue-update', { cue, cooldown })
    end
```

---

## 4. Empathy Timing Engine Placement

### 4.1 Location

The Empathy Timing Engine lives **exclusively** in `src/lib/empathy/engine.ts`. No empathy logic exists anywhere else in the codebase. This module is server-side only and never imported by client components.

### 4.2 Composite Index Formulas (from [docs/Idealogy.md](../docs/Idealogy.md))

**TensionIndex:**

```
TensionIndex =
  0.6 * max(Anxiety, Fear, Distress, Pain, Anger, Horror, Excitement)
+ 0.4 * mean(Anxiety, Fear, Distress, Pain)
```

**DistressIndex:**

```
DistressIndex =
  0.6 * max(Distress, Sadness, Pain, Disappointment, Embarrassment)
+ 0.4 * mean(Distress, Sadness, Pain)
```

**RegulationIndex:**

```
RegulationIndex =
  0.6 * max(Calmness, Relief, Contentment, Joy)
+ 0.4 * mean(Calmness, Relief)
```

Missing dimensions from Hume output are treated as `0`.

### 4.3 Timing Rules

| Rule | Value |

|------|-------|

| Processing tick | Every 1 second |

| Smoothing window | Rolling average over 6 seconds |

| Anti-spike clamp | If delta > 0.35, clamp toward smoothed value |

### 4.4 Thresholds (POC Defaults)

| Cue | ON Threshold | OFF Threshold | Persistence |

|-----|--------------|---------------|-------------|

| GROUND | 0.68 | 0.55 | 3 seconds |

| VALIDATE | 0.62 | 0.50 | 2 seconds |

| REFRAME | 0.60 | 0.48 | 5 seconds |

### 4.5 Priority Logic

```
1. GROUND (highest safety priority)
2. VALIDATE
3. REFRAME
4. NEUTRAL
```

### 4.6 Cooldown & Override

- **Cooldown:** 30 seconds after showing any cue
- **Emergency Override:** If `TensionIndex >= 0.82` for 2 seconds → force GROUND

### 4.7 Decision Algorithm (Pseudocode from [docs/Idealogy.md](../docs/Idealogy.md))

```
if inCooldown and not emergencyOverride:
    keep currentCue
    return

T = TensionIndex
D = DistressIndex
R = RegulationIndex

if T >= 0.68 for >= 3s:
    setCue(GROUND)
elif D >= 0.62 for >= 2s and T < 0.68:
    setCue(VALIDATE)
elif R >= 0.60 for >= 5s and T < 0.55 and D < 0.50:
    setCue(REFRAME)
else:
    decay to NEUTRAL when OFF thresholds persist
```

### 4.8 Backend→Frontend Contract

```json
{
  "cue": "GROUND | VALIDATE | REFRAME | NEUTRAL",
  "cooldown_remaining_sec": 0
}
```

---

## 5. Environment Variables Plan

### 5.1 Variables

| Variable | Purpose | Source |

|----------|---------|--------|

| `HUME_API_KEY` | Hume API authentication | Hume.ai dashboard |

| `HUME_SECRET_KEY` | Hume secure authentication (if required) | Hume.ai dashboard |

| `PORT` | Server port (default: 3000) | Docker/Railway |

| `NODE_ENV` | Environment mode | Build process |

### 5.2 File Strategy

**`.env.example`** (committed to repo):

```
HUME_API_KEY=your_hume_api_key_here
HUME_SECRET_KEY=your_hume_secret_key_here
PORT=3000
NODE_ENV=development
```

**`.env.local`** (gitignored, local development):

```
HUME_API_KEY=actual_key
HUME_SECRET_KEY=actual_secret
```

### 5.3 Docker Runtime Injection

```dockerfile
# Environment variables are NOT baked into the image
# They are injected at runtime via:
# - docker run -e HUME_API_KEY=xxx
# - docker-compose environment section
# - Railway environment variables
```

### 5.4 Railway Configuration

- Environment variables set in Railway dashboard
- Injected at container runtime
- Never exposed in logs or build output

---

## 6. Docker & Railway Deployment Plan

### 6.1 Dockerfile Strategy

**Base Image:** `node:20-alpine` (lightweight, production-ready)

**Build Stages:**

1. **deps stage:** Install dependencies
2. **builder stage:** Run `next build` to create production build
3. **runner stage:** Production runtime with `next start`
```dockerfile
# Multi-stage build (conceptual)
FROM node:20-alpine AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production

FROM node:20-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public
EXPOSE 3000
CMD ["node", "server.js"]
```


**Key Points:**

- Uses Next.js standalone output mode for minimal production image
- No custom server entry point - Next.js generates `server.js` via standalone build
- `next.config.js` must include `output: 'standalone'`
- Docker CMD runs the Next.js-generated standalone server
- socket.io initializes on first `/api/socket` request

### 6.2 next.config.js Requirements

```javascript
// next.config.js
/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',  // Required for Docker deployment
  experimental: {
    serverComponentsExternalPackages: ['socket.io']
  }
}
module.exports = nextConfig
```

### 6.3 docker-compose.yml (Development)

```yaml
version: "3.8"
services:
  app:
    build: .
    ports:
      - "3000:3000"
    environment:
      - HUME_API_KEY=${HUME_API_KEY}
      - HUME_SECRET_KEY=${HUME_SECRET_KEY}
      - NODE_ENV=production
```

### 6.4 Railway Deployment

**Configuration:**

- **Build command:** `npm run build` (runs `next build`)
- **Start command:** `npm start` (runs `next start`)
- **Port:** 3000 (auto-detected or specified)
- **WebSocket support:** Railway supports long-lived WebSocket connections natively
- **Health check:** HTTP GET on `/api/health`

**Railway-Specific Considerations:**

- No serverless timeouts (unlike Vercel)
- Persistent connections supported
- Environment variables via Railway dashboard
- Auto-restart on crash
- Logs accessible via Railway CLI/dashboard
- Can use Dockerfile OR Nixpacks (Railway's default)

### 6.5 Why This Architecture Works on Railway

```mermaid
flowchart LR
    subgraph railway [Railway Container]
        NEXT_START[next start]
        HTTP[Next.js HTTP Server]
        APP_ROUTER[App Router]
        SOCKETIO[socket.io via globalThis]
    end
    
    CLIENT[Browser] -->|HTTP/WS| HTTP
    HTTP --> APP_ROUTER
    HTTP --> SOCKETIO
    NEXT_START --> HTTP
```

**Explanation:**

1. Railway runs `next start` which creates Next.js's internal HTTP server
2. First request to `/api/socket` initializes socket.io on that HTTP server
3. socket.io instance stored in `globalThis` persists across all requests
4. All backend logic in `src/lib/` runs in the same Node.js process
5. Long-lived socket connections persist for the lifetime of the container
6. No custom server needed - pure Next.js deployment

### 6.6 Health Check Endpoint

The health check is implemented as a standard Next.js App Router API route:

```typescript
// src/app/api/health/route.ts
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  return Response.json({ 
    status: 'ok', 
    timestamp: Date.now(),
    socketInitialized: !!globalThis.io
  })
}
```

### 6.7 Runtime Configuration

All server-side code runs on **Node.js runtime** (not Edge runtime):

- `src/app/api/socket/route.ts` - Must use `export const runtime = 'nodejs'`
- `src/lib/socket/*` - Requires Node.js HTTP server access
- `src/lib/hume/*` - Uses Node.js WebSocket client
- `src/lib/empathy/*` - Pure TypeScript, but server-only
- All API routes that access socket.io use `export const runtime = 'nodejs'`

### 6.8 Logging Strategy

**Log (allowed):**

- Connection events (socket connect/disconnect)
- Hume.ai connection status
- Cue emissions (cue type, timestamp)
- Errors and warnings

**Never Log:**

- Audio data (raw or encoded)
- Expression score details
- Any data that could reconstruct audio or identify speakers

---

## 7. Non-Goals & Explicit Exclusions

### What This System Does NOT Do

| Exclusion | Reason |

|-----------|--------|

| Emotion labeling | Prosody scores are not internal emotions |

| Diagnosis | Outside scope; ethically prohibited |

| Transcription | No speech-to-text; prosody-only |

| Audio storage | Privacy; no persistence |

| Speaker diarization | Not required; smoothing handles therapist speech |

| Client-facing UI | Therapist-facing only |

| Multiple cues at once | Single symbol only |

| Pop-ups, sounds, notifications | Distraction-free design |

| Threshold modifications | Use POC defaults exactly |

| Additional AI layers | Hume is sufficient; no extra models |

| Future AI enhancements | Out of scope for v0 |

| Production hardening | POC-level only |

---

## 8. Risks & Mitigations

### 8.1 socket.io Latency

**Risk:** High latency between audio capture and cue display.

**Mitigations:**

- Use binary transport for audio chunks
- Chunk audio at 500ms intervals (balance latency vs. overhead)
- Keep socket.io server geographically close (Railway region selection)

### 8.2 Audio Jitter and Spike Behavior

**Risk:** Sudden audio spikes cause erratic cue changes.

**Mitigations:**

- 6-second rolling average smoothing
- Anti-spike clamp (delta > 0.35 clamped toward smoothed value)
- Persistence requirements before cue activation

### 8.3 Cooldown Edge Cases

**Risk:** Cue stuck during cooldown when emergency arises.

**Mitigations:**

- Emergency override: `TensionIndex >= 0.82` for 2s bypasses cooldown
- Cooldown only prevents switching, not emergency GROUND

### 8.4 Therapist Speech Contamination

**Risk:** Therapist voice triggers cues meant for client.

**Mitigations:**

- Ignore audio segments < 1.5-2 seconds (therapist speech is typically shorter)
- Temporal smoothing dilutes brief interjections
- Conservative thresholds and persistence requirements

### 8.5 Browser Mic Permission Failures

**Risk:** User denies mic permission or browser doesn't support API.

**Mitigations:**

- Graceful error state in UI ("Microphone access required")
- Clear instructions for enabling permissions
- Feature detection before attempting access

### 8.6 Hume.ai Disconnects or Malformed Payloads

**Risk:** Hume WebSocket drops or returns unexpected data.

**Mitigations:**

- Automatic reconnection with exponential backoff
- Payload validation before processing
- Default to NEUTRAL if data is invalid
- 1-minute inactivity timeout handling (Hume's limit)

### 8.7 Docker Resource Constraints

**Risk:** Container runs out of memory or CPU.

**Mitigations:**

- Alpine-based image (minimal footprint)
- No audio storage (memory stays bounded)
- Single-session design (one therapist per instance for POC)

### 8.8 Railway Restarts or Cold Starts

**Risk:** Service restarts lose session state.

**Mitigations:**

- Stateless design (Engine state is per-connection)
- Frontend automatically reconnects on disconnect
- UI shows "Reconnecting..." state

### 8.9 Accidental Audio Logging

**Risk:** Audio data accidentally logged to console or monitoring.

**Mitigations:**

- Explicit logging policy: never log audio buffers
- Code review checklist item
- No debug logging of audio payloads

---

## 9. v0 Implementation Phases

### Phase 1: Project Scaffolding

- Initialize Next.js with App Router
- Configure `next.config.js` with `output: 'standalone'`
- Configure Tailwind CSS
- Set up shadcn/ui (minimal: Button only)
- Create `src/lib/` directory structure for backend modules
- Set up Dockerfile using Next.js standalone output
- Set up docker-compose for local development

### Phase 2: socket.io Integration

- Create `src/app/api/socket/route.ts` (initialization endpoint)
- Create `src/lib/socket/io.ts` (globalThis singleton)
- Create `src/lib/socket/handlers.ts` (event handlers)
- Install and configure socket.io-client
- Create `useSocket` hook in `src/hooks/` (calls /api/socket first)
- Test basic bidirectional communication
- Verify WebSocket works with `next start`

### Phase 3: Audio Capture & Streaming

- Implement `useMicrophone` hook with Web Audio API
- Create `src/lib/audio/encoder.ts` for base64 encoding
- Implement audio chunking (500ms intervals)
- Stream audio from frontend to backend via socket.io
- Verify audio chunks arrive at server

### Phase 4: Hume.ai Integration

- Create `src/lib/hume/connection.ts` WebSocket manager
- Configure prosody-only model
- Forward audio chunks to Hume
- Parse expression scores from Hume response
- Handle reconnection logic

### Phase 5: Empathy Timing Engine

- Create `src/lib/empathy/engine.ts` (ONLY location for empathy logic)
- Implement composite index calculations
- Implement rolling average smoothing
- Implement anti-spike clamping
- Implement threshold checks with persistence
- Implement priority resolution
- Implement cooldown logic
- Implement emergency override
- Unit test against [docs/Idealogy.md](../docs/Idealogy.md) pseudocode

### Phase 6: UI Implementation

- Create single-page layout in `src/app/page.tsx`
- Implement mic button (start/stop listening)
- Implement `CueDisplay` component (single symbol)
- Style with Tailwind (calm, glanceable, non-instructional)
- Connect to socket.io for cue updates

### Phase 7: Railway Deployment

- Create health check endpoint at `src/app/api/health/route.ts`
- Verify Dockerfile builds successfully with `next build`
- Verify standalone output runs correctly
- Push to Railway
- Configure environment variables
- Test WebSocket connectivity with `next start`
- Verify end-to-end flow in production

### Phase 8: Edge Case Testing

- Test mic permission denial
- Test Hume.ai disconnection
- Test cooldown behavior
- Test emergency override
- Test Railway restart recovery
- Test socket.io reconnection after container restart

---

## Key Files Reference

| File | Purpose |

|------|---------|

| [`src/app/api/socket/route.ts`](../src/app/api/socket/route.ts) | API route that triggers socket.io initialization |

| [`src/lib/socket/io.ts`](../src/lib/socket/io.ts) | socket.io globalThis singleton management |

| [`src/lib/socket/handlers.ts`](../src/lib/socket/handlers.ts) | socket.io event handlers |

| [`src/lib/empathy/engine.ts`](../src/lib/empathy/engine.ts) | Empathy Timing Engine (ALL decision logic here - ONLY location) |

| [`src/lib/hume/connection.ts`](../src/lib/hume/connection.ts) | Hume.ai WebSocket management |

| [`src/hooks/useMicrophone.ts`](../src/hooks/useMicrophone.ts) | Web Audio API microphone capture |

| [`src/hooks/useSocket.ts`](../src/hooks/useSocket.ts) | socket.io client connection (calls /api/socket first) |

| [`src/components/CueDisplay.tsx`](../src/components/CueDisplay.tsx) | Single symbol UI component |

| [`src/app/api/health/route.ts`](../src/app/api/health/route.ts) | Health check endpoint for Railway |

| [`next.config.js`](../next.config.js) | Next.js config with `output: 'standalone'` |

**Note:** No `server.ts` exists. Next.js is the sole entry point via `next start`.