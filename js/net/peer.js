// A direct line between two players: one channel that never loses anything and one that is only quick.
const FIND = [{ urls: 'stun:stun.cloudflare.com:3478' }],
  PATIENCE = 12000,
  TRIES = 3,
  failed = new Map();

/** Gives back { open, send(text, sure), signal(data), close() }, or null when a direct line is not possible here. */
export function peer(mine, theirs, on) {
  if (typeof RTCPeerConnection === 'undefined' || (failed.get(theirs) || 0) >= TRIES) return null;
  let pc,
    sure,
    quick,
    wait,
    late,
    over = false;
  const calls = mine < theirs,
    link = { open: false, send, signal, close };
  const end = () => {
    clearTimeout(late);
    for (const c of [sure, quick]) if (c) c.onopen = c.onclose = c.onmessage = null;
    if (pc) {
      pc.onicecandidate = pc.onconnectionstatechange = null;
      pc.close();
    }
    pc = null;
  };
  const lost = () => {
    if (over) return;
    over = true;
    if (!link.open) failed.set(theirs, (failed.get(theirs) || 0) + 1);
    link.open = false;
    end();
    on.down();
  };
  function build() {
    end();
    link.open = false;
    wait = [];
    pc = new RTCPeerConnection({ iceServers: FIND });
    const now = pc;
    sure = pc.createDataChannel('sure', { negotiated: true, id: 0 });
    quick = pc.createDataChannel('quick', { negotiated: true, id: 1, ordered: false, maxRetransmits: 0 });
    const ready = () => {
      if (pc === now && !link.open && sure.readyState === 'open' && quick.readyState === 'open') {
        clearTimeout(late);
        link.open = true;
        failed.delete(theirs);
        on.up();
      }
    };
    for (const c of [sure, quick]) {
      c.onopen = ready;
      c.onclose = () => pc === now && lost();
      c.onmessage = e => {
        if (typeof e.data === 'string' && e.data.length < 4000) on.message(e.data);
      };
    }
    pc.onicecandidate = e => {
      if (e.candidate) on.signal({ ice: e.candidate.toJSON() });
    };
    pc.onconnectionstatechange = () => {
      if (pc === now && now.connectionState === 'failed') lost();
    };
    late = setTimeout(lost, PATIENCE);
  }
  async function offer() {
    const now = pc;
    try {
      await now.setLocalDescription();
      if (pc === now) on.signal({ sdp: { type: 'offer', sdp: now.localDescription.sdp } });
    } catch {
      if (pc === now) lost();
    }
  }
  async function signal(d) {
    if (over || !d || typeof d !== 'object') return;
    try {
      if (d.sdp && typeof d.sdp.sdp === 'string' && d.sdp.type === (calls ? 'answer' : 'offer')) {
        if (!calls && pc.remoteDescription) build();
        const now = pc;
        if (calls && now.signalingState !== 'have-local-offer') return;
        await now.setRemoteDescription({ type: d.sdp.type, sdp: d.sdp.sdp });
        if (pc !== now) return;
        if (!calls) {
          await now.setLocalDescription();
          if (pc !== now) return;
          on.signal({ sdp: { type: 'answer', sdp: now.localDescription.sdp } });
        }
        for (const i of wait.splice(0)) await now.addIceCandidate(i).catch(() => {});
      } else if (d.ice && typeof d.ice === 'object') {
        if (pc.remoteDescription) await pc.addIceCandidate(d.ice).catch(() => {});
        else if (wait.length < 40) wait.push(d.ice);
      }
    } catch {
      /* a broken description: the time limit ends this try */
    }
  }
  function send(text, safe) {
    const c = safe ? sure : quick;
    try {
      if (link.open && c.readyState === 'open' && (safe || c.bufferedAmount < 20000)) c.send(text);
    } catch {
      /* closing */
    }
  }
  function close() {
    if (over) return;
    over = true;
    link.open = false;
    end();
  }
  build();
  if (calls) offer();
  return link;
}
