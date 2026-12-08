// P4: "call as pet". WebRTC with AUDIO + a data channel of ExpressionFrames. No video track, ever.
// If the P2P data channel isn't open (bad wifi / firewall), frames go through the signalling server instead.
import type { CallMessage } from '../contracts';

export type CallState = 'idle' | 'waiting' | 'connecting' | 'p2p' | 'relay' | 'ended' | 'error';

interface Options {
  room: string;
  sendAudio: boolean;
  onMessage: (m: CallMessage) => void;
  onState: (s: CallState, detail?: string) => void;
  onRemoteAudio: (s: MediaStream) => void;
  /** Optional: supply the mic stream (e.g. the on-device voice disguise). Defaults to the plain mic. */
  getMic?: () => Promise<MediaStream>;
}

const ICE: RTCConfiguration = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };
const RELAY_AFTER_MS = 6000;

export function startPetCall(o: Options) {
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  const ws = new WebSocket(`${proto}://${location.host}/signal`);
  let pc: RTCPeerConnection | null = null;
  let dc: RTCDataChannel | null = null;
  let mic: MediaStream | null = null;
  let relayTimer: ReturnType<typeof setTimeout> | undefined;
  let state: CallState = 'idle';
  const set = (s: CallState, d?: string) => { state = s; o.onState(s, d); };

  const wsSend = (m: object) => ws.readyState === 1 && ws.send(JSON.stringify(m));

  const bindDc = (ch: RTCDataChannel) => {
    dc = ch;
    ch.onopen = () => { clearTimeout(relayTimer); set('p2p'); };
    ch.onmessage = e => o.onMessage(JSON.parse(e.data));
    ch.onclose = () => { if (state === 'p2p') set('relay', 'P2P closed, using relay'); };
  };

  const makePc = async () => {
    pc = new RTCPeerConnection(ICE);
    pc.onicecandidate = e => e.candidate && wsSend({ type: 'signal', data: { candidate: e.candidate } });
    pc.ontrack = e => o.onRemoteAudio(e.streams[0]);
    pc.ondatachannel = e => bindDc(e.channel);
    if (o.sendAudio) {
      try {
        mic = o.getMic ? await o.getMic() : await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        mic.getTracks().forEach(t => pc!.addTrack(t, mic!));
      } catch { /* no mic: expressions-only call still works */ }
    } else {
      pc.addTransceiver('audio', { direction: 'recvonly' });
    }
    relayTimer = setTimeout(() => { if (state !== 'p2p') set('relay', 'P2P slow, using relay'); }, RELAY_AFTER_MS);
  };

  ws.onopen = () => wsSend({ type: 'join', room: o.room });
  ws.onerror = () => set('error', 'Signalling server unreachable. Is `npm run signal` running?');
  ws.onmessage = async ev => {
    const msg = JSON.parse(ev.data);
    switch (msg.type) {
      case 'full': set('error', 'Room is full'); break;
      case 'joined': set(msg.peers === 1 ? 'waiting' : 'connecting'); break;
      case 'peer-joined': { // we were here first -> we make the offer
        set('connecting');
        await makePc();
        bindDc(pc!.createDataChannel('expr', { ordered: false, maxRetransmits: 0 }));
        const offer = await pc!.createOffer();
        await pc!.setLocalDescription(offer);
        wsSend({ type: 'signal', data: { sdp: pc!.localDescription } });
        break;
      }
      case 'signal': {
        const { sdp, candidate } = msg.data;
        if (sdp) {
          if (!pc) await makePc();
          await pc!.setRemoteDescription(sdp);
          if (sdp.type === 'offer') {
            await pc!.setLocalDescription(await pc!.createAnswer());
            wsSend({ type: 'signal', data: { sdp: pc!.localDescription } });
          }
        } else if (candidate && pc) {
          try { await pc.addIceCandidate(candidate); } catch { /* ignore late candidates */ }
        }
        break;
      }
      case 'relay': o.onMessage(msg.msg); break;
      case 'peer-left': set('waiting', 'Other person left'); pc?.close(); pc = null; dc = null; break;
    }
  };

  return {
    send(m: CallMessage) {
      if (dc?.readyState === 'open') dc.send(JSON.stringify(m));
      else wsSend({ type: 'relay', msg: m }); // fallback path
    },
    setMuted(muted: boolean) { mic?.getAudioTracks().forEach(t => (t.enabled = !muted)); },
    hangUp() {
      clearTimeout(relayTimer);
      try { this.send({ type: 'bye' }); } catch { /* ignore */ }
      mic?.getTracks().forEach(t => t.stop());
      pc?.close(); ws.close(); set('ended');
    },
  };
}
