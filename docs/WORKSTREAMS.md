# Workstreams

Scaffold works end to end. Each person owns a folder; search `TODO(P#)` for your starting points.

## P1: Face tracking (`src/face/`)
- [ ] On each demo laptop: `?debug` → **Run direction check** (20 s, fixes turn/tilt/nod/eye directions)
- [ ] Tune look-away sliders on the demo laptops, then copy the values into `DEFAULT_TUNING` (`face/tuning.ts`)
- [x] Look-away uses head + eyes combined, extra-sensitive downward, eyes closed counts
- [x] Self-host the MediaPipe wasm + model (`public/mediapipe`), CDN only as backup
- [x] Neutral-face calibration (auto on first camera start, "Recalibrate" in the debug panel)
- [x] Steady look-away (no flicker on quick glances), GPU → CPU fallback, 30 fps cap
- [x] Unit tests for `toFrame`, calibration, smoothing, look-away
- [ ] Test on a phone (front camera) and on the venue wifi
- [x] One Euro filter (less jitter, less lag), skip duplicate camera frames
- [x] 3D duck pet (`src/pet3d/`, three.js, no model file). Toggle "Pet: 3D/2D" in the top bar
- [x] Glasses: learns your resting eyelid level, trusts eyes less if they're jumpy (glare), lighting warnings
- [x] Record / replay expression clips (debug panel → Clips). Record a backup clip on each demo laptop!
- [x] Hand gestures (MediaPipe Gesture Recognizer): bubble on any pet, wave/hop/droop on the 3D duck, sent over calls
- [x] Check-in face signals: blink rate, expressiveness, head-down time (optional fields, explained in trend reasons)
- [x] Voice disguise on the call (on-device, presets) + beak lip-sync from your voice
- Extra: impact slide (global scale + popo roadmap)

## P2: Pet + UI (`src/pet/`, `App.tsx`, `styles.css`)
- [ ] Real pet art (keep `Pet` props: `frame`, `size`, `color`)
- [x] Idle animations: breathing, sleepy when away, dozes off with Zzz after 8 s out of view
- [ ] Mood colour from `TrendResult`
- [ ] Look and feel for every screen
- [x] Mobile layout: one swipeable nav row, Help now always on screen
- Extra: assemble the final deck

## P3: Check-in + baseline (`src/checkin/`)
- [ ] Voice check-in (Web Speech API → note, still through `checkText`)
- [ ] Tune `composite()` weights and thresholds; keep reasons human-readable
- [x] Nicer timeline chart: shaded usual range, dip days marked, last 3 days outlined
- Extra: research + verified stats (see PITCH_NOTES.md)

## P4: Call as pet (`src/call/`, `server/signal.js`)
- [ ] Test across 2 laptops on venue wifi **on day 1**; the relay fallback must kick in cleanly
- [x] Reconnect: rejoins by itself if the call server drops (2, 4, 8 s...); peer leaving/rejoining already handled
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
