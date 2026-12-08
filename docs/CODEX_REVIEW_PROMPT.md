You are reviewing Mirrorpet, a hackathon web app (HackRift 2026, judged on 11 Dec). Review the code for bugs, performance and ways to improve it, then fix the most important issues.

## What the app does
- The webcam drives a cartoon pet's face (duck or a custom Mii-style character), fully on-device with MediaPipe (face landmarker, gesture recognizer, pose landmarker).
- A 30-second daily check-in compares the user to their own baseline.
- Users can join a voice call as their pet. The other side receives expression numbers over a WebRTC data channel plus disguised audio. Video never leaves the device.
- A non-verbal cue detector reports observable behaviour (nodding, looking away, hand at face). It must never label emotions.

## Stack
Vite 8, React 19, TypeScript (strict), three.js, @mediapipe/tasks-vision 1.3, Vitest. Node 22 on Windows. Branch: `face-tracking`.

## Where to look
- `src/face/`: tracking hook (`useExpressionStream.ts`), blendshape maths, calibration, One Euro filter, gestures, pose, cues, debug panel.
- `src/pet3d/`: three.js rig, duck, avatar builder, character editor, exaggeration curves, smile chime.
- `src/voice/` and `public/voice/pitch-shifter.js`: AudioWorklet voice disguise and lip-sync.
- `src/call/`: WebRTC call, relay fallback, message handling.
- `src/contracts.ts`: shared types used by the whole team.

## Check for
1. **Correctness:** wrong maths (angles, mirroring, left/right), race conditions in async setup and teardown, stale closures in React hooks, effects that run too often, state set on every frame.
2. **Performance:** the camera loop runs at up to 30 fps with three models. Look for repeated allocations in hot paths, models running on the same frame, React re-renders per frame, three.js objects, geometries, materials or textures not disposed, and a WebGL context that is never released.
3. **Leaks and cleanup:** camera and mic tracks, AudioContexts, MediaRecorders, animation frames, intervals, event listeners and RTCPeerConnections must all stop on unmount, on stop and on call end.
4. **Privacy promises:** confirm no video frame, image or raw landmark array is sent over the network or stored. Only `ExpressionFrame` numbers and audio go over a call. Flag anything that breaks this.
5. **Security:** everything that arrives over the data channel is untrusted. Check it is validated (`sanitizeLook` is the pattern). Look for unchecked JSON, unbounded sizes and anything that could crash the receiver.
6. **Audio:** dropouts or clicks in the pitch shifter, compressor settings, and the voice test recording and playback flow.
7. **Robustness:** no camera, camera denied, no WebGL, GPU delegate failure, a model file that fails to load, Safari, and http on a LAN IP (not a secure context).
8. **Code quality:** dead code, duplicated helpers, unclear names, missing tests for pure functions.

## Rules
- Do not change `src/contracts.ts` types in a breaking way. Optional additions are fine; say why.
- Do not add any cloud service or send any new data off the device.
- Keep public exports and component props the same unless a change is clearly needed; list every change.
- Keep the visual style and behaviour the same unless you are fixing a bug.
- Small, focused commits with imperative messages under 50 characters (for example "Dispose avatar textures on rebuild").
- After each change, run `npx tsc -b`, `npx vitest run` and `npm run build`. All must pass.

## Output
1. A findings table, most severe first: severity (bug / perf / privacy / security / quality), file and line, what is wrong, a concrete failure case, and the fix.
2. Then fix the top items (all bugs, privacy and security issues, and the biggest performance wins), with tests for anything pure.
3. End with a short list of what you changed, what you chose not to change and why, and anything a human should test on a real webcam and microphone.
