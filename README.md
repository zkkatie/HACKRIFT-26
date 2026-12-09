# HACKRIFT-26 — Alter (formerly Mirrorpet)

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

## For judges: try Alter in 2 minutes

1. **Check in.** *Settings → Live demo* loads two steady weeks, then opens the 30-second check-in. Turn the camera on,
   keep a flat face, look down a little and tap mood 2. The panel shows what the camera notices, live (on the device).
2. **See today vs your usual.** Save. Alter explains what changed in plain words ("looking away a lot more than usual")
   and, on an unusual day, offers to call a friend, a counsellor, or get a calming tip.
3. **Call a friend as your pet.** *Friends* → pick a username on two devices → add each other → **Call**. The other
   phone rings; answer it. They see your pet's expressions and hear your voice, never your face. The lock badge shows
   the call is end-to-end encrypted (read from the live connection).
4. **Talk it through.** *Friends → Talk it through* (or *Home → Reach out*). Type or tap the mic (Whisper, on-device).
   Answers come only from checked NHS, WHO and Singapore MOH pages, with the source. "How I checked this" shows every
   judge's vote. Anything that sounds like a crisis goes straight to SOS 1767 / mindline 1771.

No camera? *Settings → Preview a result* shows the result screen, and *Practice face* animates the pet.

### Help chat: safety-first consensus (like an AI ensemble, but it never writes advice)

- **On-device judges (always):** crisis filter (English + Chinese), keyword matcher, BM25 search ranker.
- **Cloud judges (optional, off by default):** any of Claude, GPT, Gemini, Llama (Groq). Add keys to `.env`
  (`ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `GEMINI_API_KEY`, `GROQ_API_KEY`); the user must tick "Smarter
  understanding" before their message is sent anywhere. Models only vote for a card id and a risk level.
- **Rules:** any judge seeing a crisis → people, immediately. Otherwise a card needs a clear majority; a split means
  "I'd rather not guess" plus the top options and a person. Code: `src/guide/consensus.ts`, `server/classify.js`.

### Deploy (one https link for judges)

```bash
npx wrangler@4 login && npm run cf:deploy        # Cloudflare Workers + Durable Objects (free plan)
# or: npm run build && npm run serve, then: cloudflared tunnel --url http://localhost:8080
```

## AI in Alter (on the device by default)
## Going live: calls between any two places in the world

Three pieces make an internet call work. All of them are already in this repo:

1. **A public https address** for the app (Cloudflare Workers, free plan).
2. **A call server both people can reach** (`/signal`). It only introduces the two devices; no audio or video passes through it.
3. **A way through blocked networks.** STUN (free) lets most home wifi connect directly. Mobile data, school and
   office networks often block that, so a **TURN relay** forwards the call instead. The call stays encrypted end to
   end: the relay only sees scrambled packets. Cloudflare Realtime TURN: first 1,000 GB a month free.

**Deploy (about 10 minutes, once):**

```bash
npx wrangler login                     # opens a browser: sign in to (or create) a free Cloudflare account
# Cloudflare dashboard > Realtime > TURN Server > Create: copy the Key ID and the API token, then:
npx wrangler secret put TURN_KEY_ID -c cloudflare/wrangler.jsonc
npx wrangler secret put TURN_KEY_API_TOKEN -c cloudflare/wrangler.jsonc
npm run cf:deploy                      # prints https://mirrorpet.<your-account>.workers.dev
```

Share that address. Anyone can join a call by room code or as a friend, from any country.

**Check it before the demo:** one person on a phone using mobile data, the other on laptop wifi. In the call,
tap the lock badge: it shows the route (direct or through the TURN relay) and the safety code. Add `?relay` to
the address on both sides to force the relay and prove TURN works.

Notes: the 44 MB speech model is not uploaded to Cloudflare (files over 25 MB aren't allowed, see
`public/.assetsignore`); on the hosted site voice notes fetch it from Hugging Face the first time. Hosting with
Node instead (`npm run build && npm run serve`, e.g. on Render): set `TURN_KEY_ID`/`TURN_KEY_API_TOKEN`, or
`TURN_URLS`, `TURN_USERNAME`, `TURN_CREDENTIAL` for any other TURN server.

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
5. The help chat only shows checked, sourced cards. Cloud AI is opt-in per message session and only votes on a topic.
6. Calls are end-to-end encrypted (WebRTC DTLS-SRTP); the relay fallback is AES-256-GCM sealed and the server only sees a hash of the room.
7. **Share my week** is off by default, goes only to the person in that call, and switches off when the call ends.
