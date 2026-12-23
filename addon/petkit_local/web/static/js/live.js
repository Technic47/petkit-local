// The inline Live view block on the device card — the browser half of the
// in-panel live view.
//
// The backend half is a same-origin proxy for the streaming subset of go2rtc's
// loopback API (`web/api/stream.py`): `api/webrtc` (WHEP-style SDP exchange),
// `api/frame.jpeg` (single frames). This module owns the watching side: a
// small always-mounted preview on the card — one-frame-per-second JPEG
// snapshots — that expands in place to full-quality WebRTC when tapped. No
// modal: the preview itself becomes the player.
//
// WHY THE STAGE LIVES IN A MAP AND NOT IN THE MARKUP: the devices panel is
// re-rendered wholesale through innerHTML on every WS refresh (see devices.js),
// which would destroy a playing MediaStream's element mid-stream and detach a
// polling <img>. The stage node (img or video) therefore lives HERE, keyed by
// device id; after each repaint the card carries an empty [data-live-stage]
// placeholder and mountLiveStages() — called by paintPanelBody — moves the
// real stage back into it. The stream never notices. Collapsing the panel
// empties the body; the polling guard below then retires the session, and the
// next paint remounts it.
//
// WHY SNAPSHOTS KEEP THE PRODUCER WARM: go2rtc holds ONE connection to the
// device however many viewers attach, and drops the producer when the last
// viewer leaves — but the device's tserver needs seconds between opens
// (measured: back-to-back opens fail, six seconds apart all succeed; see
// media/go2rtc.py's docstring). The card's 1 fps snapshot polling IS a viewer:
// it keeps the producer alive, so expanding to WebRTC attaches to a warm
// stream (no cooldown), and collapsing back hands it straight to the snapshots
// (no cooldown either). The cooldown only arms on a real failure, when the
// producer actually dropped.

import { BASE, esc, toast } from './core.js';
import { onAction, onSection } from './delegate.js';
import { t } from './i18n.js';

//: Six seconds, not the roadmap's five: that is the gap the device's tserver
//: was measured to need (media/go2rtc.py), and a countdown that expires a
//: second early just reproduces the failure the cooldown exists to prevent.
const COOLDOWN_MS = 6000;
//: Wait for our ICE candidates to finish gathering before the POST, so the
//: offer go2rtc answers carries them all. Bounded: a browser that never
//: completes gathering still gets answered against partial candidates.
const GATHER_TIMEOUT_MS = 2500;
//: Snapshot cadence. One frame per second already reads as motion; faster
//: mostly burns the device's camera budget.
const SNAP_INTERVAL_MS = 1000;
const SNAP_MAX_FAILURES = 3;

const SESSIONS = new Map(); // device id -> live session
const STAGES = new Map(); // device id -> stage element (img or video)
const COOLDOWN_UNTIL = new Map(); // device id -> epoch ms
let cooldownTicker = null;

const sleep = ms => new Promise(res => setTimeout(res, ms));

function setStatus(id, text) {
  const el = document.querySelector(`[data-live="${CSS.escape(id)}"] .live-status`);
  if (el) el.textContent = text;
}

function setMode(id, text) {
  const el = document.querySelector(`[data-live="${CSS.escape(id)}"] .live-mode`);
  if (el) el.textContent = text;
}

function stopSession(id, { cooldown = true } = {}) {
  const s = SESSIONS.get(id);
  if (!s) return;
  SESSIONS.delete(id);
  clearInterval(s.timer);
  if (s.pc) {
    try {
      s.pc.ontrack = null;
      s.pc.onconnectionstatechange = null;
      s.pc.close();
    } catch (_) {
      // close() on an already-closed peer is the only thing this can throw
    }
  }
  if (s.img && s.img.src && s.img.src.startsWith('blob:')) URL.revokeObjectURL(s.img.src);
  if (cooldown) armCooldown(id);
}

function armCooldown(id) {
  COOLDOWN_UNTIL.set(String(id), Date.now() + COOLDOWN_MS);
  if (!cooldownTicker) cooldownTicker = setInterval(tickCooldown, 250);
  tickCooldown();
}

function tickCooldown() {
  const now = Date.now();
  for (const [id, until] of [...COOLDOWN_UNTIL]) {
    const status = document.querySelector(`[data-live="${CSS.escape(id)}"] .live-status`);
    if (until <= now) {
      COOLDOWN_UNTIL.delete(id);
      if (status) status.textContent = '';
    } else if (status) {
      status.textContent = t('Camera waking — wait {n} s', { n: Math.ceil((until - now) / 1000) });
    }
  }
  if (!COOLDOWN_UNTIL.size) {
    clearInterval(cooldownTicker);
    cooldownTicker = null;
  }
}

function fail(session, msg) {
  if (SESSIONS.get(session.id) !== session) return;
  // The card stays put with the error in it: the toast is gone in three
  // seconds, the status line is not, and "what just happened" is exactly what
  // someone who tapped the preview wants to read. The next repaint mounts a
  // fresh session and tries again on its own.
  setStatus(session.id, t('Live view failed') + ': ' + msg);
  setMode(session.id, '');
  toast(t('Live view') + ': ' + msg);
  stopSession(session.id);
}

async function startWebRTC(session, id, video) {
  let iceServers = [];
  try {
    const r = await fetch(BASE + 'api/turn');
    if (r.ok) iceServers = (await r.json()).iceServers || [];
  } catch (_) {
    // TURN is the off-LAN relay and usually unconfigured; LAN-direct is fine.
  }
  const pc = new RTCPeerConnection({ iceServers });
  session.pc = pc;
  pc.addTransceiver('video', { direction: 'recvonly' });
  pc.addTransceiver('audio', { direction: 'recvonly' });
  pc.ontrack = ev => {
    if (!video.srcObject) video.srcObject = new MediaStream();
    video.srcObject.addTrack(ev.track);
    video.play().catch(() => {});
    if (session.mode !== 'webrtc') {
      session.mode = 'webrtc';
      setStatus(id, t('Live · WebRTC'));
      setMode(id, iceServers.length ? t('relayed via TURN') : t('LAN direct'));
      const mute = document.querySelector(
        `[data-live="${CSS.escape(id)}"] [data-action="live-mute"]`,
      );
      if (mute) mute.hidden = false;
    }
  };
  pc.onconnectionstatechange = () => {
    // A connection that was live and then died is a failure worth saying out
    // loud; one that never connected is caught by the no-media timeout below.
    if (session.mode === 'webrtc' && ['failed', 'closed'].includes(pc.connectionState)) {
      fail(session, t('WebRTC connection lost'));
    }
  };
  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);
  await Promise.race([
    new Promise(res => {
      if (pc.iceGatheringState === 'complete') return res();
      pc.addEventListener('icegatheringstatechange', () => {
        if (pc.iceGatheringState === 'complete') res();
      });
    }),
    sleep(GATHER_TIMEOUT_MS),
  ]);
  const resp = await fetch(`${BASE}api/stream/api/webrtc?src=${encodeURIComponent(id)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/sdp' },
    body: pc.localDescription.sdp,
  });
  if (!resp.ok) throw new Error('go2rtc WebRTC: HTTP ' + resp.status);
  await pc.setRemoteDescription({ type: 'answer', sdp: await resp.text() });
  // An answer is not a stream: bound the wait for the first track, or a
  // go2rtc that accepted the offer but has no producer would hang on
  // "Connecting…" forever instead of falling back.
  await sleep(3000);
  if (session.mode !== 'webrtc') throw new Error('no media after the offer');
}

//: The card's snapshot polling. A fetch→blob into the stage <img> rather than
//: a bare img src: the blob keeps the last good frame on screen while a
//: transient failure retries, instead of flashing a broken image.
function startCardSnapshots(s) {
  const id = s.id;
  const base = `${BASE}api/stream/api/frame.jpeg?src=${encodeURIComponent(id)}`;
  const tick = async () => {
    if (SESSIONS.get(id) !== s) return;
    // The panel was collapsed or the card went away: the body was emptied, so
    // this stage is detached. Retire quietly — no cooldown, the producer idles
    // out on its own, and the next paint starts a fresh session.
    if (!s.img || !s.img.isConnected) {
      clearInterval(s.timer);
      s.timer = null;
      if (SESSIONS.get(id) === s) SESSIONS.delete(id);
      return;
    }
    try {
      const r = await fetch(`${base}&t=${Date.now()}`, { cache: 'no-store' });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const url = URL.createObjectURL(await r.blob());
      const old = s.img.src;
      s.img.src = url;
      if (old && old.startsWith('blob:')) URL.revokeObjectURL(old);
      s.fails = 0;
    } catch (_) {
      if (++s.fails >= SNAP_MAX_FAILURES) fail(s, t('camera stream unreachable'));
    }
  };
  s.timer = setInterval(tick, SNAP_INTERVAL_MS);
  tick();
}

function buildStage(id) {
  const stage = document.createElement('div');
  stage.className = 'live-stage';
  stage.dataset.action = 'live-expand';
  stage.dataset.id = id;
  stage.innerHTML = '<img class="live-video" alt="live snapshot">';
  return stage;
}

//: Called by paintPanelBody after every repaint. Moves each stashed stage back
//: into the card's fresh placeholder, starts the snapshot session for cards
//: that do not have one yet, and syncs the bar (big class, buttons) with the
//: session's mode — so a repaint mid-WebRTC comes back exactly as it was.
export function mountLiveStages(root) {
  if (!root || typeof root.querySelectorAll !== 'function') return;
  root.querySelectorAll('[data-live-stage]').forEach(slot => {
    const id = slot.dataset.liveStage;
    const card = slot.closest('[data-live]');
    let stage = STAGES.get(id);
    if (!stage) {
      stage = buildStage(id);
      STAGES.set(id, stage);
    }
    slot.replaceWith(stage);
    let s = SESSIONS.get(id);
    if (!s) {
      s = { id, pc: null, img: null, timer: null, mode: 'snap', fails: 0 };
      SESSIONS.set(id, s);
    }
    s.img = stage.querySelector('img');
    if (s.mode !== 'webrtc' && !s.timer) startCardSnapshots(s);
    if (card) {
      const big = s.mode === 'webrtc';
      card.classList.toggle('big', big);
      const col = card.querySelector('[data-action="live-collapse"]');
      const mute = card.querySelector('[data-action="live-mute"]');
      if (col) col.hidden = !big;
      if (mute) mute.hidden = !big;
    }
  });
}

// The card's inline live block. Registered as a SECTION so devices.js can drop
// it into the panel without importing this module for the markup — the
// dependency stays one-way; mountLiveStages() is the single exception, and
// live.js imports nothing from devices.js.
onSection('livecard', d => {
  if (!d || !d.streams || !d.streams.rtsp) return '';
  const id = String(d.id);
  return `<div class="live-card" data-live="${esc(id)}">
    <div class="live-stage-slot" data-live-stage="${esc(id)}"></div>
    <div class="live-card-bar">
      <button class="mini" data-action="live-collapse" data-id="${esc(id)}" hidden>✕ ${esc(t('Close'))}</button>
      <button class="mini" data-action="live-mute" hidden>🔊 ${esc(t('Unmute'))}</button>
      <span class="live-status mut"></span>
      <span class="grow"></span>
      <span class="live-mode mut"></span>
    </div>
  </div>`;
});

//: Tapping the preview: the snapshots yield to a <video> in the same stage,
//: the card grows, and WebRTC attaches to the producer they kept warm.
onAction('live-expand', el => {
  const id = el.dataset.id;
  const s = SESSIONS.get(id);
  const card = el.closest('[data-live]');
  if (!s || !card) return;
  const until = COOLDOWN_UNTIL.get(id) || 0;
  if (until > Date.now()) {
    toast(
      t('The camera is still waking up — wait {n} s', {
        n: Math.ceil((until - Date.now()) / 1000),
      }),
    );
    return;
  }
  expandCard(s, card);
});

async function expandCard(s, card) {
  const id = s.id;
  clearInterval(s.timer);
  s.timer = null;
  card.classList.add('big');
  const stage = card.querySelector('.live-stage');
  // The video itself carries the collapse action: clicking it toggles back
  // to the snapshots, same as the ✕ Close button — full quality is not a
  // dead end.
  stage.innerHTML = `<video class="live-video" autoplay playsinline muted data-action="live-collapse" data-id="${esc(id)}"></video>`;
  stage.removeAttribute('data-action');
  stage.removeAttribute('data-id');
  const col = card.querySelector('[data-action="live-collapse"]');
  if (col) col.hidden = false;
  s.mode = '';
  s.pc = null;
  setStatus(id, t('Connecting…'));
  setMode(id, '');
  try {
    await startWebRTC(s, id, stage.querySelector('video'));
  } catch (e) {
    if (SESSIONS.get(id) !== s) return; // collapsed or replaced mid-connect
    // Full quality failed: keep the big stage, fall back to the snapshots.
    toSnapshots(s, card, true);
  }
}

onAction('live-collapse', el => {
  const id = el.dataset.id;
  const s = SESSIONS.get(id);
  if (s) toSnapshots(s, el.closest('[data-live]'), false);
});

//: Hand the stage back to the snapshots. Closing the peer is a viewer leaving;
//: the producer survives the instant the polling resumes, so there is nothing
//: to cool down — unless the snapshots then fail, which arms it the hard way.
function toSnapshots(s, card, keepBig) {
  if (!s || !card) return;
  if (s.pc) {
    try {
      s.pc.ontrack = null;
      s.pc.onconnectionstatechange = null;
      s.pc.close();
    } catch (_) {
      // close() on an already-closed peer is the only thing this can throw
    }
    s.pc = null;
  }
  card.classList.toggle('big', !!keepBig);
  const stage = card.querySelector('.live-stage');
  stage.innerHTML = '<img class="live-video" alt="live snapshot">';
  stage.dataset.action = 'live-expand';
  stage.dataset.id = s.id;
  s.mode = 'snap';
  s.img = stage.querySelector('img');
  s.fails = 0;
  const col = card.querySelector('[data-action="live-collapse"]');
  const mute = card.querySelector('[data-action="live-mute"]');
  if (col) col.hidden = true;
  if (mute) mute.hidden = true;
  setStatus(s.id, '');
  setMode(s.id, '');
  if (!s.timer) startCardSnapshots(s);
}

onAction('live-mute', el => {
  const wrap = el.closest('[data-live]');
  const video = wrap && wrap.querySelector('video');
  if (!video) return;
  video.muted = !video.muted;
  el.textContent = video.muted ? `🔊 ${t('Unmute')}` : `🔇 ${t('Mute')}`;
});
