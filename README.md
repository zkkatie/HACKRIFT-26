# HACKRIFT-26 — Mirrorpet (working name)

7–11 December Hackathon by SIT · Theme: **AI + Code for Good**

> Your pet is you. Your webcam drives its face on-device. A 30-second daily check-in learns what's normal *for you*
> and notices when you drift lower. When you want to talk to someone, join the call **as your pet**: they see your
> real expressions and hear your voice, but never your face. *Seen, but not seen.*

## Run it

```bash
npm install
npm run dev          # web on http://localhost:5173 + signalling server on :8787
npm test             # unit tests (baseline + crisis filter)
```

- **Call demo on one laptop:** open two tabs → Call → same room code → one "Join as my pet", one "Join as listener".
- **Call across two laptops on the same wifi:** `HTTPS=1 npm run dev`, open `https://<your-ip>:5173` on the 2nd laptop
  and accept the self-signed cert (browsers only allow the webcam on https or localhost).
- **No webcam / camera denied:** the app falls back to a mock face stream automatically. "Use mock face" forces it.
- **Offline demo:** on Pet, select "Play offline demo" to replay bundled sample expressions and cue counts without a camera or mic. The 3D pet shows the arm movements.
- **Call readiness:** on Call, use "Test my voice" to check the mic meter and hear a local recording. Join the room to see whether direct audio is playing or expressions are being relayed.
- **Face debug panel:** add `?debug` to the URL or press `d`. Live values, fps, look-away state, recalibrate.
- **3D pet:** the "Pet: 3D / 2D" button switches between the 3D duck (`src/pet3d/`) and the 2D pet (`src/pet/`). Same props, so either works on every screen.
- **Offline-safe:** the face model is in `public/mediapipe`, and `npm install` copies the wasm there. No CDN needed at the venue.

## AI in Mirrorpet (all on the device, nothing uploaded)

| What | Model | Where |
|---|---|---|
| Face expressions + head pose | MediaPipe Face Landmarker (neural nets, 52 blendshapes) | `src/face/` |
| Hand gestures | MediaPipe Gesture Recognizer | `src/face/gestures.ts` |
| Arms / hand at face | MediaPipe Pose Landmarker (lite) | `src/face/pose.ts` |
| Voice notes in the check-in | Whisper tiny (speech-to-text) via transformers.js, in a Web Worker | `src/voice/speechToText*` |
| "Unusual for you" days | Personal anomaly model: learns your own typical level and swing per signal, flags days outside your normal and says which signals | `src/checkin/patternModel.ts` |

Deliberately **not** AI: the crisis filter (plain rules, so someone in danger never depends on a model) and
emotion labels (the cue detector describes behaviour, never guesses feelings).

**Before the venue:** run `npm run fetch-models` once. It saves the speech model (about 44 MB) into
`public/models/`, so voice notes work with no internet. Without it, the model downloads from Hugging Face the
first time someone taps the mic, and the browser keeps it.

## Stack (and why)

TypeScript + React + Vite in the browser. Node `ws` for signalling.

- MediaPipe Face Landmarker runs **in the browser** and outputs 52 blendshapes (smile, blink, jaw, brows, gaze) and head pose.
  That is exactly our expression stream, with no model training.
- WebRTC is native in browsers. The call sends **audio + a data channel of numbers**, with no video track.
- Judges open a link. Nothing to install, and it works on any laptop or phone.
- Everyone on the team can touch any file, so swarming on the call (P4) works.

## Layout and owners

```
src/
  contracts.ts           SHARED: ExpressionFrame, CheckInEntry, TrendResult, SafetyResult, CallMessage
  storage.ts             on-device storage + deleteAllData()
  face/       P1         useExpressionStream (webcam -> MediaPipe -> ExpressionFrame), blendshapes.ts (pure mapping)
  pet/        P2         Pet.tsx (SVG driven by ExpressionFrame), App.tsx layout, styles.css
  checkin/    P3         CheckIn (30s), baseline.ts (personal baseline + reasons), Timeline, mockHistory
  call/       P4         petCall.ts (WebRTC audio + data channel, relay fallback), CallRoom.tsx
  safety/     P5         crisisFilter.ts (+ guardedLLM) and phrases.ts, routing.ts, resources.ts (per-country packs),
                         ReachOut (crisis handoff), Consent/Privacy (export + delete). See docs/SAFETY.md
server/
  signal.js   P4         rooms of 2, relays SDP/ICE + fallback expression frames
docs/
  WORKSTREAMS.md         who does what, and the TODOs per person
  PITCH_NOTES.md         verified stats + sources, framing guardrails
  SAFETY.md              how safety works, "what if the AI is wrong" slide, demo script, judge Q&A
```

## Contracts (agreed hour 1, change only with the whole team)

- **P1 → P2, P4:** `ExpressionFrame` via `useExpressionFrame(face.frames)` in the components that render the frame, or `face.subscribe(fn)` for non-visual consumers.
- **P3 → UI:** `computeTrend(entries): TrendResult` with `status`, `z`, and `reasons[]` shown to the user.
- **P5 → everything:** any LLM call goes through `guardedLLM(text, llm)`. A crisis never reaches the model.

## Privacy guarantees (true in code, say them in the pitch)

1. Raw video never leaves the device. There is no video track in the call.
2. Check-ins live in localStorage only. **Privacy → Delete all my data** wipes them.
3. The crisis filter is deterministic and local, and it runs before any AI.
4. Nobody is alerted automatically. Safety routing only shows options; the user chooses.
5. **Share my week** is off by default, goes only to the person in that call, and switches off when the call ends.
