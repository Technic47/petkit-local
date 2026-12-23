import { BASE, esc, fmtBytes } from './core.js';
import { onInput, onAction } from './delegate.js';
import { t } from './i18n.js';

// Encode each path SEGMENT: encodeURI() leaves '#' (and '?') alone, and the
// device folder name contains one ("Purobot Max Pro 2 (T5 #10000001)") — the
// browser would treat everything from '#' on as a fragment and request a
// truncated path, so every thumbnail 404'd and silently hid itself.
function mediaPath(rel) {
  return rel.split('/').map(encodeURIComponent).join('/');
}
function mediaUrl(rel) {
  return rel ? BASE + 'api/media/' + mediaPath(rel) : '';
}
function thumbUrl(rel) {
  return rel ? BASE + 'api/media/thumb/' + mediaPath(rel) : '';
}

function _has(m) {
  return (
    m &&
    (m.playback_url ||
      m.highlight_url ||
      m.preview_url ||
      (m.waste && m.waste.length) ||
      (m.health && m.health.length) ||
      m.snapshot_url ||
      m.video_pending)
  );
}

// The switch labels say what the other rendition costs before it is pressed:
// the kind (the NAS folder the file lives in), then duration and size when
// the device reported them.
const KIND_LABELS = { timelapse: 'Timelapse', full: 'Playback', clip: 'Clip' };

function fmtDur(ms) {
  const total = Math.round(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = h ? String(m).padStart(2, '0') : String(m);
  return (h ? h + ':' + mm : String(m)) + ':' + String(s).padStart(2, '0');
}

function versionLabel(v) {
  const tail = [
    v.duration_ms ? fmtDur(v.duration_ms) : '',
    v.size_bytes ? fmtBytes(v.size_bytes) : '',
  ]
    .filter(Boolean)
    .join(' · ');
  return t(KIND_LABELS[v.kind] || v.kind) + (tail ? ' · ' + tail : '');
}

// Thumbnails for one media slot-set. Aspect ratio is preserved (object-fit:
// contain in CSS) — the device's fisheye is square and must not be cropped.
// The primary tile autoplays a muted looping <video>, GIF-like and with NO
// re-encoding (the browser just plays the existing mp4), lazily (only while
// on screen; see observeLazyVideos). Source preference:
//   1. the CLIP (highlight/dynamicVideo) — a complete single file, so it's a
//      real preview, never a fragment;
//   2. else the timelapse (cloudDouble) ONCE it's stitched;
//   3. else a still;
//   4. else, if a recording is still assembling, a "processing" placeholder
//      so the user knows the video is on its way.
// Every path here is DEVICE-DERIVED (folder names come from the device's own
// reported name), so the lists ride along as JSON in a data- attribute: the
// browser hands that back as an inert string and JSON.parse can only ever
// produce data. They are never interpolated into anything executable.
function mediaThumbs(m) {
  if (!m) return '';
  let html = '';
  const autoplay = m.highlight_url || m.preview_url; // clip preferred over timelapse
  // The PLAYER offers Timelapse ⇄ Playback (the short clip is already the
  // autoplaying thumbnail, so it'd be redundant there). The clip is only a
  // last-resort fallback when neither chunked video exists. `versions` (kind
  // + url + duration + size) drives the labels; the bare keys stay as the
  // fallback for a payload from an older backend.
  const opts = [];
  if (Array.isArray(m.versions) && m.versions.length) {
    for (const v of m.versions) opts.push([versionLabel(v), v.url]);
  } else {
    if (m.preview_url) opts.push([t('Timelapse'), m.preview_url]);
    if (m.playback_url) opts.push([t('Playback'), m.playback_url]);
  }
  if (!opts.length && m.highlight_url) opts.push([t('Clip'), m.highlight_url]);
  const poster = thumbUrl(m.snapshot_url || m.highlight_url || m.playback_url);
  if (autoplay) {
    const open = opts.length
      ? ` data-action="open-video" data-media="${esc(JSON.stringify(opts))}" data-pending="${m.video_pending ? 1 : 0}"`
      : '';
    html += `<div class="tl-thumb"${open}>
      <video class="lazyvid" muted loop playsinline preload="none" data-src="${esc(mediaUrl(autoplay))}" ${poster ? `poster="${esc(poster)}"` : ''}></video>
      <span class="tl-play">▶</span>${m.video_pending ? `<span class="tl-badge proc">${esc(t('assembling…'))}</span>` : ''}</div>`;
  } else if (m.video_pending) {
    // A recording is expected but its chunks haven't been joined yet. Show the
    // still if we have one (badged), else a clear placeholder — never a raw
    // fragment. The card auto-refreshes when the stitcher finishes (WS 'media').
    html += m.snapshot_url
      ? `<div class="tl-thumb" data-action="open-gallery" data-media="${esc(JSON.stringify([m.snapshot_url]))}" data-title="${esc(t('Snapshot'))}">
           <img class="hide-on-error" src="${esc(thumbUrl(m.snapshot_url))}">
           <span class="tl-cap">▶ ${esc(t('video processing…'))}</span></div>`
      : `<div class="tl-thumb tl-ph"><div class="tl-ph-in"><span class="tl-spin"></span>${esc(t('Video processing…'))}</div></div>`;
  } else if (m.snapshot_url) {
    html += `<div class="tl-thumb" data-action="open-gallery" data-media="${esc(JSON.stringify([m.snapshot_url]))}" data-title="${esc(t('Snapshot'))}">
      <img class="hide-on-error" src="${esc(thumbUrl(m.snapshot_url))}"></div>`;
  }
  if (m.waste && m.waste.length) {
    html += `<div class="tl-thumb small" data-action="open-gallery" data-media="${esc(JSON.stringify(m.waste))}" data-title="${esc(t('Check waste'))}">
      <img class="hide-on-error" src="${esc(thumbUrl(m.waste[0]))}"><span class="tl-badge">${esc(m.waste.length)}</span>
      <span class="tl-cap">Check waste</span></div>`;
  }
  if (m.health && m.health.length) {
    html += `<div class="tl-thumb small" data-action="open-gallery" data-media="${esc(JSON.stringify(m.health))}" data-title="${esc(t('Health'))}">
      <img class="hide-on-error" src="${esc(thumbUrl(m.health[0]))}"><span class="tl-badge">${esc(m.health.length)}</span>
      <span class="tl-cap">Health</span></div>`;
  }
  return html;
}
onAction('open-video', el => openVideo(JSON.parse(el.dataset.media), el.dataset.pending === '1'));
onAction('open-gallery', el => openGallery(JSON.parse(el.dataset.media), el.dataset.title));

// Lazily autoplay the timelapse-preview <video> thumbnails: load + play only
// while on screen, pause + unload when scrolled away, so a long day of events
// doesn't fetch every clip at once.
let _vidObserver = null;
function observeLazyVideos() {
  if (!('IntersectionObserver' in window)) {
    // Fallback: just load + play them all.
    document.querySelectorAll('video.lazyvid').forEach(v => {
      if (!v.src) {
        v.src = v.dataset.src;
      }
      v.play().catch(() => {});
    });
    return;
  }
  if (!_vidObserver) {
    _vidObserver = new IntersectionObserver(
      entries => {
        for (const en of entries) {
          const v = en.target;
          if (en.isIntersecting) {
            if (!v.src) {
              v.src = v.dataset.src;
            }
            v.play().catch(() => {});
          } else {
            v.pause();
          }
        }
      },
      { rootMargin: '100px' },
    );
  }
  document.querySelectorAll('video.lazyvid').forEach(v => _vidObserver.observe(v));
}

// State for whatever the modal currently shows. The menu items and gallery
// buttons carry only an INDEX into this, so no path is ever put in markup.
let _VID = null; // {opts, pending, idx, el}
let _GAL = null; // {list: [relPath, …], title, idx}

function closeModal() {
  document.getElementById('mediaModal').classList.add('hidden');
  document.getElementById('modalBody').innerHTML = '';
  _VID = null;
  _GAL = null;
}
onAction('close-modal', () => closeModal());
onAction('modal-backdrop', (el, ev) => {
  if (ev.target === el) closeModal();
});

// opts: array of [label, relPath] — usually [['Timelapse', …], ['Playback', …]].
function openVideo(opts, playbackPending) {
  if (!opts || !opts.length) return;
  _VID = { opts, pending: !!playbackPending, idx: 0 };
  renderVideo();
  document.getElementById('mediaModal').classList.remove('hidden');
}
// The player owns its controls: the browser's own ⋮ menu cannot be extended
// from the page (it is UA shadow-DOM), so quality — above Download, the way
// the native menu lists actions — lives in OUR menu, styled after it. The
// trade-off is accepted: play/pause/seek/mute/fullscreen are ours too now.
function renderVideo() {
  const i = _VID.idx || 0;
  const rel = _VID.opts[i][1];
  const multi = _VID.opts.length > 1;
  // Quality first with Download right under it, then the native menu's
  // other two actions — Speed and PiP — in their native order.
  const qualities = multi
    ? `<div class="vp-sec">Quality</div>` +
      _VID.opts
        .map(
          ([label], k) =>
            `<button class="vp-item${k === i ? ' on' : ''}" data-action="vp-quality" data-k="${k}">${k === i ? '✓ ' : ''}${esc(label)}</button>`,
        )
        .join('') +
      `<div class="vp-sep"></div>`
    : '';
  const speeds = [0.5, 1, 1.5, 2]
    .map(
      r =>
        `<button class="vp-speed${r === 1 ? ' on' : ''}" data-action="vp-speed" data-r="${r}">${r}×</button>`,
    )
    .join('');
  document.getElementById('modalBody').innerHTML =
    // Playback is chunked and still being assembled — say so rather than
    // implying the shown clip is the whole recording.
    (_VID.pending
      ? `<div class="mut" style="margin-bottom:8px;font-size:12px">▶ ${esc(t('Full playback still processing…'))}</div>`
      : '') +
    `<div class="vp">` +
    `<video class="vp-video" playsinline src="${esc(mediaUrl(rel))}"></video>` +
    `<div class="vp-bar">` +
    `<button class="vp-btn" data-action="vp-play" aria-label="Play">▶</button>` +
    `<span class="vp-time" data-vp-time>0:00 / 0:00</span>` +
    `<input class="vp-seek" data-input="vp-seek" type="range" min="0" max="1000" value="0" step="1" aria-label="Seek">` +
    `<button class="vp-btn" data-action="vp-mute" aria-label="Mute">🔊</button>` +
    `<button class="vp-btn" data-action="vp-full" aria-label="Fullscreen">⛶</button>` +
    `<button class="vp-btn" data-action="vp-menu" aria-label="Player menu">⋮</button>` +
    `<div class="vp-pop" data-vp-pop hidden>` +
    qualities +
    `<a class="vp-item" href="${esc(mediaUrl(rel))}?download=1">⬇ Download</a>` +
    `<div class="vp-sep"></div>` +
    `<div class="vp-sec">Speed</div>` +
    `<div class="vp-speeds">${speeds}</div>` +
    `<button class="vp-item" data-action="vp-pip">⧉ Picture-in-picture</button>` +
    `</div></div></div>`;
  wireVideo();
}

function wireVideo() {
  const body = document.getElementById('modalBody');
  const video = body.querySelector('.vp-video');
  const seek = body.querySelector('.vp-seek');
  const time = body.querySelector('[data-vp-time]');
  const playBtn = body.querySelector('[data-action="vp-play"]');
  const muteBtn = body.querySelector('[data-action="vp-mute"]');
  _VID.el = { video, seek, time, playBtn, muteBtn, pop: body.querySelector('[data-vp-pop]') };
  const sync = () => {
    const d = video.duration || 0;
    seek.value = d ? Math.round((video.currentTime / d) * 1000) : 0;
    time.textContent = fmtDur(video.currentTime * 1000) + ' / ' + fmtDur(d * 1000);
  };
  video.addEventListener('loadedmetadata', sync);
  video.addEventListener('timeupdate', sync);
  video.addEventListener('play', () => {
    playBtn.textContent = '⏸';
  });
  video.addEventListener('pause', () => {
    playBtn.textContent = '▶';
  });
  video.addEventListener('ended', () => {
    playBtn.textContent = '▶';
  });
  sync();
  video.play().catch(() => {});
}

onAction('vp-play', () => {
  const v = _VID && _VID.el && _VID.el.video;
  if (!v) return;
  if (v.paused) v.play().catch(() => {});
  else v.pause();
});
onInput('vp-seek', el => {
  const v = _VID && _VID.el && _VID.el.video;
  if (v && v.duration) v.currentTime = (Number(el.value) / 1000) * v.duration;
});
onAction('vp-mute', () => {
  const e = _VID && _VID.el;
  if (!e) return;
  e.video.muted = !e.video.muted;
  e.muteBtn.textContent = e.video.muted ? '🔇' : '🔊';
});
onAction('vp-full', () => {
  const e = _VID && _VID.el;
  if (!e) return;
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  else if (e.video.parentElement.requestFullscreen)
    e.video.parentElement.requestFullscreen().catch(() => {});
});
onAction('vp-pip', () => {
  const e = _VID && _VID.el;
  if (!e) return;
  if (document.pictureInPictureElement) document.exitPictureInPicture().catch(() => {});
  else e.video.requestPictureInPicture().catch(() => {});
});
onAction('vp-menu', () => {
  const e = _VID && _VID.el;
  if (!e) return;
  const show = e.pop.hidden;
  e.pop.hidden = !show;
  if (!show) return;
  // Click-away closes the menu; the toggle button is exempt so the
  // capture-phase listener cannot eat the very click that opened it.
  const away = ev => {
    if (e.pop.contains(ev.target) || ev.target.closest('[data-action="vp-menu"]')) return;
    e.pop.hidden = true;
    document.removeEventListener('click', away, true);
  };
  document.addEventListener('click', away, true);
});
onAction('vp-quality', el => {
  const k = Number(el.dataset.k);
  if (!_VID || k === _VID.idx) return;
  const at = _VID.el.video.currentTime;
  _VID.idx = k;
  renderVideo();
  const v = _VID.el.video;
  // The renditions are different files but the same minute of the visit —
  // resume near the old position instead of restarting.
  v.addEventListener(
    'loadedmetadata',
    () => {
      try {
        v.currentTime = Math.min(at, v.duration || at);
      } catch (e) {
        /* seeking before the metadata is usable — start over */
      }
      v.play().catch(() => {});
    },
    { once: true },
  );
});
onAction('vp-speed', el => {
  const e = _VID && _VID.el;
  if (!e) return;
  e.video.playbackRate = Number(el.dataset.r);
  e.pop
    .querySelectorAll('[data-action="vp-speed"]')
    .forEach(b => b.classList.toggle('on', b === el));
});

function openGallery(list, title) {
  if (!list || !list.length) return;
  _GAL = { list, title: title || '', idx: 0 };
  renderGallery();
  document.getElementById('mediaModal').classList.remove('hidden');
}
// The TRUE "n of m" is shown here, computed from the actual group — the
// filename deliberately carries only a bare index (the total isn't known
// at upload time). See media/layout.build_media_path.
function renderGallery() {
  const g = _GAL;
  document.getElementById('modalBody').innerHTML =
    `<div class="row" style="margin-bottom:8px;align-items:center;gap:10px">
      <b>${esc(g.title)}</b><span class="grow"></span>
      <button class="ghost act" data-action="gal-step" data-n="-1" ${g.list.length < 2 ? 'disabled' : ''}>◂</button>
      <span class="mut" style="font-variant-numeric:tabular-nums">${g.idx + 1} of ${g.list.length}</span>
      <button class="ghost act" data-action="gal-step" data-n="1" ${g.list.length < 2 ? 'disabled' : ''}>▸</button></div>
      <img src="${esc(mediaUrl(g.list[g.idx]))}" style="width:100%;max-height:70vh;object-fit:contain;background:#000;border-radius:10px">`;
}
onAction('gal-step', el => {
  if (!_GAL) return;
  _GAL.idx = (_GAL.idx + Number(el.dataset.n) + _GAL.list.length) % _GAL.list.length;
  renderGallery();
});

// Swipe between photos on touch screens. The listeners live on the modal
// SHELL, not the photo, because renderGallery replaces the photo on every
// step. A deliberate horizontal swipe only — at least 40px and clearly
// wider than tall — so taps and any vertical scroll never step.
{
  const modal = document.getElementById('mediaModal');
  if (modal && typeof modal.addEventListener === 'function') {
    let x0 = 0,
      y0 = 0;
    modal.addEventListener(
      'touchstart',
      ev => {
        const touch = ev.touches[0];
        if (touch) {
          x0 = touch.clientX;
          y0 = touch.clientY;
        }
      },
      { passive: true },
    );
    modal.addEventListener(
      'touchend',
      ev => {
        if (!_GAL || _GAL.list.length < 2) return;
        const touch = ev.changedTouches[0];
        if (!touch) return;
        const dx = touch.clientX - x0,
          dy = touch.clientY - y0;
        if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy)) {
          _GAL.idx = (_GAL.idx + (dx < 0 ? 1 : -1) + _GAL.list.length) % _GAL.list.length;
          renderGallery();
        }
      },
      { passive: true },
    );
  }
}

export { mediaThumbs, observeLazyVideos, closeModal, _has };
