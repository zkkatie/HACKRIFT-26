<task>
Review Mirrorpet on the face-tracking branch for HackRift 2026. First, reproduce and fix the reported blank screen. Then review the critical demo flows for correctness, performance, privacy, and reliability. Implement confirmed, focused fixes and rank larger improvements for follow-up.

Mirrorpet uses React, TypeScript, Vite, Three.js, and MediaPipe. Webcam tracking drives a 2D or 3D avatar on-device. Users can do a daily check-in and join a WebRTC voice call as their avatar. The call shares avatar data and observable non-verbal cues. The listener sees a cue summary and the camera user sees what is shared.
</task>

<startup>
1. Read the repo instructions, README, package scripts, git status, and recent commits. Preserve existing work.
2. Run npm run dev and open the app in a browser. Check the first-load screen, then try **Use mock face** if the app mounts. Capture the first actionable console error, stack trace, failed request, or asset error. If needed, compare normal startup with camera unavailable or blocked.
3. Treat the reported React Maximum update depth warning as a lead. Confirm whether it causes the blank screen. Trace any repeating render, effect, or subscription to the update that starts it. Also check model loading, WebGL initialization, and error handling if the warning does not explain the failure.
4. Make the smallest root-cause fix. Reload and verify the app stays mounted and interactive with the mock face active. Add a focused regression test if the current test setup can cover the failure.
</startup>

<review>
- Tracking and rendering. Inspect src/App.tsx, src/face/useExpressionStream.ts, src/face/CuePanel.tsx, and src/pet3d/. Check for rerenders driven by per-frame data, repeated model inference, duplicate loops, and Three.js resources retained across avatar changes. Check mirroring and wink calibration, mouth shapes, arm tracking, and gesture fallback.
- Camera, audio, and call lifecycle. Trace device permissions, mount and unmount, camera start and stop, switching to mock mode, joining and leaving calls, and repeated mic tests. Check for leftover tracks, timers, subscriptions, animation frames, audio nodes, recorders, and peer connections. Trace mic-test recording separately from call audio to distinguish capture issues from call processing or transport.
- Privacy and call reliability. Inspect src/call/, server/signal.js, and src/storage.ts. Inventory what is transmitted on the WebRTC and relay paths and what is stored locally. Check that camera frames, images, and raw landmarks stay on-device and that the UI accurately describes shared data. Review input validation, size bounds, and graceful handling of malformed call data. Verify that cues describe observable behaviour and that check-in comparisons use the user's own baseline.
- Demo fallbacks. Check that 2D or mock mode remains usable when camera permission, WebGL, or MediaPipe initialization fails. Confirm meaningful feedback for mic denial, disconnected calls, and insecure LAN origins.
- Performance. Measure a relevant baseline before each optimization where possible, such as render counts during a fixed mock session, frame time, or model inference frequency. Recheck the same scenario after the fix. Label any unmeasured optimization as a proposal.
</review>

<constraints>
Preserve the current design, demo flows, local-data guarantees, and compatibility of src/contracts.ts. Keep changes small and avoid adding cloud services or expanding the data shared with peers. Focus security work on defensive review, validation, and fixes. Leave speculative refactors and dependency upgrades as follow-up proposals. Leave changes in the working tree for review.
</constraints>

<verification>
Run npm run typecheck, npm test, and npm run build. A passing build does not prove the app renders. Run a browser smoke test covering a cold load, mock face, cue panel, 2D/3D switch, and check-in. If supported, connect two browser tabs using the same call room as host and listener, verify the shared cues, and check that both sides recover after ending and rejoining. Report any browser or device limits explicitly. List a short real-device check for wink direction, talking, waving, thumbs-up, mic playback, and call audio.
</verification>

<report>
Start with whether the app now renders and the evidence for the root cause. List confirmed findings by severity with file and line, user impact, and the fix or next step. Include browser and command results, any before-and-after measurements, and the real-device checks still pending. Finish with up to three ranked improvements, each with expected impact and rough effort.
</report>
