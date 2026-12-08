# Workstreams

Scaffold works end to end. Each person owns a folder; search `TODO(P#)` for your starting points.

## P1: Face tracking (`src/face/`)
- [ ] Verify head-pose signs in `headAngles()` on a real webcam (turn right → yaw +)
- [ ] Tune `LOOK_AWAY_*` thresholds and the smoothing alpha
- [ ] Optional: self-host the MediaPipe wasm + model in `/public` so the demo doesn't depend on venue wifi
- [ ] Optional: unit tests for `toFrame` with recorded blendshape samples
- Extra: impact slide (global scale + popo roadmap)

## P2: Pet + UI (`src/pet/`, `App.tsx`, `styles.css`)
- [ ] Real pet art (keep `Pet` props: `frame`, `size`, `color`)
- [ ] Idle animations (breathing, sleepy when away), mood colour from `TrendResult`
- [ ] Look and feel for every screen; mobile layout
- Extra: assemble the final deck

## P3: Check-in + baseline (`src/checkin/`)
- [ ] Voice check-in (Web Speech API → note, still through `checkText`)
- [ ] Tune `composite()` weights and thresholds; keep reasons human-readable
- [ ] Nicer timeline chart; mark the "dip" days
- Extra: research + verified stats (see PITCH_NOTES.md)

## P4: Call as pet (`src/call/`, `server/signal.js`)
- [ ] Test across 2 laptops on venue wifi **on day 1**; the relay fallback must kick in cleanly
- [ ] Reconnect on peer-left / refresh; show "they're here" presence
- [ ] Counsellor view polish (maybe a "client looks away a lot" hint, with consent)
- [ ] Deploy signal server somewhere public (Render/Fly/Railway) as backup to LAN
- Everyone who finishes early helps here.

## P5: Safety + routing (`src/safety/`)
- [x] Expand crisis/concern phrases incl. Singlish/Malay/Chinese/Tamil; add negation tests
- [x] Fill every `TODO verify` in `resources.ts` (cost, wait) from official sources
- [x] Per-country resource pack structure (for the "global" story)
- [ ] Get a native speaker to review the Malay / Chinese / Tamil phrases in `phrases.ts`
- [x] Extra: "what if the AI is wrong" slide, demo script, judge Q&A (`docs/SAFETY.md`)

## Shared
- Each person writes the slides for their part
- 3 full demo rehearsals; bug bash in the last hour (test someone else's piece)
