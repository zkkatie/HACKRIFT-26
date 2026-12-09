// P4: "call as pet". WebRTC with AUDIO + a data channel of ExpressionFrames. No video track, ever.
// If the P2P data channel isn't open (bad wifi / firewall), frames go through the signalling server instead.
import type { CallMessage } from '../contracts';
import { readCallMessage, type ValidatedCallMessage } from './messages';
import { getIceServers, hasTurn, STUN_ONLY } from './iceServers';
import { mediaSecurity, open, relayKey, roomId, safetyCode, seal, signallingSecurity, type CallSecurity } from './callCrypto';

export type CallState = 'idle' | 'waiting' | 'connecting' | 'p2p' | 'relay' | 'ended' | 'error';

interface Options {
  room: string;
  sendAudio: boolean;
  onMessage: (m: ValidatedCallMessage) => void;
  onState: (s: CallState, detail?: string) => void;
  onRemoteAudio: (s: MediaStream) => void;
  /** Optional: supply the mic stream (e.g. the on-device voice disguise). Defaults to the plain mic. */
  getMic?: (signal: AbortSignal) => Promise<{ stream: MediaStream; stop(): void }>;
}

const RELAY_AFTER_MS = 6000;
const MAX_SIGNAL_BYTES = 64 * 1024;
const MAX_MESSAGE_BYTES = 4096;

function parseObject(data: unknown, limit: number) {
  if (typeof data !== 'string' || data.length > limit) return;
  try {
    const value = JSON.parse(data);
    if (value && typeof value === 'object' && !Array.isArray(value)) return value;
  } catch { /* ignore malformed input */ }
}

export function startPetCall(o: Options) {
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  const ws = new WebSocket(`${proto}://${location.host}/signal`);
  let pc: RTCPeerConnection | null = null;
  let dc: RTCDataChannel | null = null;
  let mic: MediaStream | null = null;
  let stopMic: (() => void) | undefined;
  let pendingMic: AbortController | undefined;
  let candidates: RTCIceCandidateInit[] = [];
  let closed = false;
  let muted = false;
  let micNote: string | undefined;
  let relayTimer: ReturnType<typeof setTimeout> | undefined;
  let state: CallState = 'idle';
  // Relay messages are sealed with a key from the room code; the server only sees a hash of the room.
  let key: CryptoKey | null = null;
  const isCurrent = (peer: RTCPeerConnection) => pc === peer;
  const set = (s: CallState, d?: string) => {
    state = s;
    o.onState(s, [d, micNote].filter(Boolean).join(' ') || undefined);
  };

  const wsSend = (m: object) => ws.readyState === 1 && ws.send(JSON.stringify(m));
  const startRelayTimer = () => {
    clearTimeout(relayTimer);
    relayTimer = setTimeout(() => {
      if (state === 'connecting') set('relay', 'Direct connection pending. Relaying expressions only.');
    }, RELAY_AFTER_MS);
  };

  const deliver = (value: unknown) => {
    const message = readCallMessage(value);
    if (message) o.onMessage(message);
  };

  const bindDc = (ch: RTCDataChannel) => {
    dc = ch;
    ch.onopen = () => { if (dc === ch) { clearTimeout(relayTimer); set('p2p'); } };
    ch.onmessage = e => { if (dc === ch) deliver(parseObject(e.data, MAX_MESSAGE_BYTES)); };
    ch.onclose = () => { if (dc === ch && state === 'p2p') set('relay', 'Direct connection closed. Relaying expressions only.'); };
  };

  const resetPeer = () => {
    clearTimeout(relayTimer);
    pendingMic?.abort();
    pendingMic = undefined;
    stopMic?.();
    stopMic = undefined;
    mic = null;
    micNote = undefined;
    candidates = [];
    dc = null;
    const peer = pc;
    pc = null;
    peer?.close();
  };

  const close = () => {
    closed = true;
    resetPeer();
    ws.close();
  };

  const makePc = async () => {
    // ?relay forces the call through the TURN relay: a quick way to check TURN works before a demo.
    const forceRelay = typeof location !== 'undefined' && new URLSearchParams(location.search).has('relay') && hasTurn(iceServers);
    const peer = new RTCPeerConnection({ iceServers, iceTransportPolicy: forceRelay ? 'relay' : 'all' });
    pc = peer;
    peer.onicecandidate = e => { if (pc === peer && e.candidate) wsSend({ type: 'signal', data: { candidate: e.candidate } }); };
    peer.ontrack = e => { if (pc === peer && e.streams[0]) o.onRemoteAudio(e.streams[0]); };
    peer.ondatachannel = e => { if (pc === peer) bindDc(e.channel); };
    if (o.sendAudio) {
      const abort = new AbortController();
      pendingMic = abort;
      try {
        const input = o.getMic ? await o.getMic(abort.signal) : undefined;
        if (!input) throw new Error('Microphone unavailable');
        if (pc !== peer) { input.stop(); return; }
        mic = input.stream;
        stopMic = () => input.stop();
        mic.getAudioTracks().forEach(t => { t.enabled = !muted; peer.addTrack(t, input.stream); });
      } catch {
        if (pc !== peer) return;
        micNote = 'Microphone unavailable. You can still receive audio if the direct connection works.';
        peer.addTransceiver('audio', { direction: 'recvonly' });
      }
    } else {
      peer.addTransceiver('audio', { direction: 'recvonly' });
    }
    if (micNote && state === 'relay') set('relay', 'Direct connection pending. Relaying expressions only.');
    return peer;
  };

  // Fetch STUN/TURN before joining, so the first connection attempt already has the relay as a backup.
  let iceServers: RTCIceServer[] = STUN_ONLY;
  const iceReady = getIceServers().then(s => { iceServers = s; });
  ws.onopen = async () => {
    await iceReady;
    try { key = await relayKey(o.room); wsSend({ type: 'join', room: await roomId(o.room) }); }
    catch { key = null; wsSend({ type: 'join', room: o.room }); }
  };
  ws.onerror = () => {
    if (closed) return;
    close();
    set('error', 'Signalling server unreachable. Is `npm run signal` running?');
  };
  ws.onclose = () => {
    if (closed) return;
    close();
    set('error', 'Signalling disconnected. Join again to reconnect.');
  };
  ws.onmessage = async ev => {
    const msg = parseObject(ev.data, MAX_SIGNAL_BYTES);
    if (!msg || closed) return;
    const initialPeer = pc;
    try {
      switch (msg.type) {
        case 'full': close(); set('error', 'Room is full'); break;
        case 'joined':
          set(msg.peers === 1 ? 'waiting' : 'connecting');
          if (msg.peers === 2) startRelayTimer();
          break;
        case 'peer-joined': { // we were here first -> we make the offer
          if (pc) break;
          set('connecting');
          startRelayTimer();
          const peer = await makePc();
          if (!peer || !isCurrent(peer)) break;
          bindDc(peer.createDataChannel('expr', { ordered: false, maxRetransmits: 0 }));
          await peer.setLocalDescription(await peer.createOffer());
          if (isCurrent(peer)) wsSend({ type: 'signal', data: { sdp: peer.localDescription } });
          break;
        }
        case 'signal': {
          const { sdp, candidate } = msg.data ?? {};
          if ((sdp?.type === 'offer' || sdp?.type === 'answer') && typeof sdp.sdp === 'string') {
            const peer = pc ?? (sdp.type === 'offer' ? await makePc() : undefined);
            if (!peer || pc !== peer) break;
            await peer.setRemoteDescription(sdp);
            if (pc !== peer) break;
            const queued = candidates;
            candidates = [];
            for (const ice of queued) await peer.addIceCandidate(ice).catch(() => {});
            if (sdp.type === 'offer') {
              await peer.setLocalDescription(await peer.createAnswer());
              if (pc === peer) wsSend({ type: 'signal', data: { sdp: peer.localDescription } });
            }
          } else if (typeof candidate?.candidate === 'string') {
            if (pc?.remoteDescription) await pc.addIceCandidate(candidate).catch(() => {});
            else if (candidates.length < 64) candidates.push(candidate);
          }
          break;
        }
        case 'relay':
          // With a key, accept only sealed messages (no silent downgrade to plain text).
          if (key) { if (msg.msg?.sealed) deliver(await open(key, msg.msg.sealed)); }
          else deliver(msg.msg);
          break;
        case 'peer-left': resetPeer(); set('waiting', 'Other person left'); break;
      }
    } catch (error) {
      if (closed || (initialPeer && pc !== initialPeer)) return;
      console.warn('[call] negotiation failed', error);
      if (pc) set('relay', 'Direct connection unavailable. Relaying expressions only.');
      else set('relay', 'WebRTC unavailable. Relaying expressions only.');
    }
  };

  return {
    send(m: CallMessage) {
      const checked = readCallMessage(m);
      if (!checked || closed) return false;
      if (dc?.readyState === 'open') {
        if (dc.bufferedAmount >= MAX_MESSAGE_BYTES) return false;
        dc.send(JSON.stringify(checked));
        return true;
      }
      if (ws.bufferedAmount >= MAX_SIGNAL_BYTES) return false;
      if (!key) return wsSend({ type: 'relay', msg: checked });
      const k = key;
      seal(k, checked).then(sealed => { if (!closed && key === k) wsSend({ type: 'relay', msg: { sealed } }); }).catch(() => {});
      return true;
    },
    /** What is encrypted right now, read from the live connection. */
    async security(): Promise<CallSecurity> {
      return {
        media: await mediaSecurity(pc), relay: key ? 'aes-gcm' : 'plain', signalling: signallingSecurity(),
        safetyCode: pc ? await safetyCode(pc.localDescription?.sdp, pc.remoteDescription?.sdp) : undefined,
      };
    },
    setMuted(value: boolean) {
      muted = value;
      mic?.getAudioTracks().forEach(t => (t.enabled = !muted));
    },
    hangUp() {
      if (closed) return;
      try { this.send({ type: 'bye' }); } catch { /* ignore */ }
      close();
      set('ended');
    },
  };
}
