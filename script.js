/* =========================================================
   WEDDING INVITATION — JAVASCRIPT
   Fixed: Video lag — heavy animations delayed until
   after intro video finishes playing
========================================================= */

'use strict';

// ─── Wedding Date & Admin WhatsApp Number ─────────────────
const WEDDING_DATE = new Date('2027-01-28T09:30:00');
const ADMIN_WHATSAPP_NUMBER = '+94784152744'; // <-- ඔයාගේ WhatsApp අංකය මෙතනට දාන්න (උදා: 94771234567)

// ─── DOM Helper ───────────────────────────────────────────
const $ = (id) => document.getElementById(id);

// ─── Global References ────────────────────────────────────
const petalCanvas = $('petalCanvas');
const sparkleCanvas = $('sparkleCanvas');
const confettiCanvas = $('confettiCanvas');
const bgMusic = $('localAudioPlayer');
const musicBtn = $('musicBtn');

// ─── Resize throttle ──────────────────────────────────────
let resizeRAF = null;
window.addEventListener('resize', () => {
  if (resizeRAF) return;
  resizeRAF = requestAnimationFrame(() => {
    resizeRAF = null;
    onResize();
  });
});

/* =========================================================
   INITIALIZATION
   KEY: Only video + countdown start immediately.
   Petals, sparkles, butterflies start AFTER video ends.
   This gives video 100% CPU during playback.
========================================================= */
function init() {
  readGuestFromURL();
  initRsvpForm();
  setupIntroVideo();
  initCountdown(); // lightweight — safe to run immediately
}

/* =========================================================
   START HEAVY ANIMATIONS
   Called ONLY after intro video finishes
========================================================= */
function startHeavyAnimations() {
  //initPetalSystem();
  initSparkleSystem();
  initButterflySystem();
  initScrollReveal();
  initMusicButton();
  initVideoSection();
}

/* =========================================================
   INTRO VIDEO SETUP
========================================================= */
function setupIntroVideo() {
  const overlay = $('introVideoOverlay');
  const video = $('introVideoPlayer');
  const tapOverlay = $('introTapOverlay');

  // Hide loading screen immediately
  hideLoadingScreen();

  // No video element found — skip straight to hero
  if (!overlay || !video) {
    startHeavyAnimations();
    loadHeroBgVideo();
    startHeroAnimation();
    return;
  }

  // Make sure hero video is NOT loading yet
  const heroBgVideo = $('heroBgVideo');
  if (heroBgVideo) {
    heroBgVideo.preload = 'none';
  }

  // ── Check for slow connection ────────────────
  const connection =
    navigator.connection ||
    navigator.mozConnection ||
    navigator.webkitConnection;

  const isSlowConnection = connection && (
    connection.saveData === true ||
    connection.effectiveType === '2g' ||
    connection.effectiveType === 'slow-2g'
  );

  if (isSlowConnection) {
    console.warn('Slow connection — skipping intro video.');
    skipIntroVideo();
    return;
  }

  // ── Play video muted first (autoplay allowed) ─
  video.muted = true;

  video.play().catch((err) => {
    console.warn('Muted autoplay blocked:', err);
    skipIntroVideo();
  });

  // ── Tap to unmute ────────────────────────────
  if (tapOverlay) {
    tapOverlay.addEventListener('click', function handleTap() {
      video.muted = false;
      video.currentTime = 0;

      video.play().catch(() => {
        // Sound blocked — keep muted and continue
        video.muted = true;
      });

      tapOverlay.classList.add('hidden');
      tapOverlay.removeEventListener('click', handleTap);
    });
  }

  // ── Stall detection — skip if frozen 8s ─────
  let stallTimer = null;

  video.addEventListener('waiting', () => {
    stallTimer = setTimeout(() => {
      console.warn('Video stalled 8s — skipping.');
      finishIntroVideo();
    }, 8000);
  });

  video.addEventListener('playing', () => {
    if (stallTimer) {
      clearTimeout(stallTimer);
      stallTimer = null;
    }
  });

  // ── Error handler ────────────────────────────
  video.addEventListener('error', () => {
    console.warn('Video error — skipping.');
    if (stallTimer) clearTimeout(stallTimer);
    finishIntroVideo();
  });

  // ── Video ended → start everything ──────────
  video.addEventListener('ended', () => {
    if (stallTimer) clearTimeout(stallTimer);
    finishIntroVideo();
  }, { once: true });

  // ── Hard safety limit: 40 seconds ───────────
  const safetyTimer = setTimeout(() => {
    console.warn('Safety timeout — skipping intro.');
    if (stallTimer) clearTimeout(stallTimer);
    finishIntroVideo();
  }, 40000);

  video.addEventListener('ended', () => {
    clearTimeout(safetyTimer);
  }, { once: true });
}

/* ─── Skip intro (slow network or error) ──── */
function skipIntroVideo() {
  const overlay = $('introVideoOverlay');
  if (overlay) {
    overlay.classList.add('hidden');
    setTimeout(() => overlay.remove(), 500);
  }
  startHeavyAnimations();
  loadHeroBgVideo();
  startHeroAnimation();
}

/* ─── Finish intro normally ──────────────── */
function finishIntroVideo() {
  const overlay = $('introVideoOverlay');
  if (overlay) {
    overlay.classList.add('hidden');
    setTimeout(() => overlay.remove(), 2000);
  }

  const intro = $('introAnimation');
  if (intro) intro.style.display = 'none';

  // Start heavy animations NOW — video is done
  startHeavyAnimations();

  // Load hero video after short delay
  setTimeout(() => {
    loadHeroBgVideo();
  }, 300);

  // Start hero entrance
  setTimeout(() => {
    startHeroAnimation();
  }, 500);
}

/* ─── Load hero video (only after intro ends) */
function loadHeroBgVideo() {
  const heroBgVideo = $('heroBgVideo');
  if (!heroBgVideo) return;

  // Only inject source once
  if (heroBgVideo.querySelector('source')) return;

  const source = document.createElement('source');
  source.src = 'images/video3.mp4';
  source.type = 'video/mp4';
  heroBgVideo.appendChild(source);

  heroBgVideo.muted = true;
  heroBgVideo.loop = true;
  heroBgVideo.preload = 'auto';
  heroBgVideo.playsinline = true;

  heroBgVideo.load();
  heroBgVideo.play().catch(() => {
    console.warn('Hero video play failed.');
  });
}

/* ─── Hide loading screen ─────────────────── */
function hideLoadingScreen() {
  const loader = $('loadingScreen');
  if (loader) {
    loader.classList.add('hidden');
    setTimeout(() => loader.remove(), 800);
  }
}

/* =========================================================
   HERO ENTRANCE ANIMATION
========================================================= */
function startHeroAnimation() {
  setTimeout(() => {
    const charWrap = document.querySelector('.hero-characters-wrap');
    if (charWrap) charWrap.classList.add('entered');
  }, 400);

  setTimeout(() => {
    const ring = $('ringCenter');
    if (ring) ring.classList.add('visible');
  }, 1700);

  setTimeout(() => {
    const content = $('heroContent');
    const banner = $('welcomeBanner');
    if (content) content.classList.add('visible');
    if (banner) banner.classList.add('visible');
  }, 2000);
}


/* =========================================================
   PERSONALIZED GUEST NAME & EXACT PAX INVITATION LOGIC
========================================================= */

// Helper function to build Dropdown Options (1 to maxPax)
function populatePaxDropdown(maxLimit, selectedVal = 1) {
  const select = $('attendeeCount');
  if (!select) return;

  const limit = Math.max(1, parseInt(maxLimit, 10) || 1);
  select.innerHTML = ''; // පැරණි options ඉවත් කරයි

  for (let i = 1; i <= limit; i++) {
    const opt = document.createElement('option');
    opt.value = String(i);
    opt.textContent = i === 1 ? '1 Person' : `${i} Persons`;
    select.appendChild(opt);
  }

  // කලින් තෝරාගත් හෝ Default අගය Set කිරීම
  select.value = String(Math.min(selectedVal, limit));
}

function readGuestFromURL() {
  const params = new URLSearchParams(window.location.search);
  const id = params.get('id') || '';
  const token = params.get('token') || '';
  const urlPax = parseInt(params.get('pax') || params.get('no.pax'), 10) || 1;
  
  const section = $('rsvpSection');
  const form = $('rsvpForm');
  const notice = $('rsvpNotice');

  // URL එකේ pax තිබේ නම් මුලින්ම Dropdown එක සකසයි (Fast Render)
  populatePaxDropdown(urlPax);

  if (!id || !token || !section || !form) return;

  fetch(`/api/rsvp?id=${encodeURIComponent(id)}&token=${encodeURIComponent(token)}`, {
    headers: { accept: 'application/json' },
    credentials: 'same-origin',
  }).then(async (response) => {
    if (!response.ok) throw new Error('INVITATION_NOT_VERIFIED');
    return await response.json();
  }).then(({ guest, rsvp }) => {
    const heroName = $('heroGuestName');
    const invName = $('invGuestName');
    const invPhrase = $('invGuestPhrase');
    
    // 1. Guest ගේ නම කාඩ්පතේ සටහන් කිරීම
    // if (heroName) heroName.textContent = guest.name;
    if (invName) invName.textContent = guest.name;

    // 2. Google Sheet එකෙන් no.pax කියවා ගැනීම (සියලුම possible keys පරීක්ෂා කරයි)
    const rawPax = guest.maxAttendees || 
                   guest.max_attendees || 
                   guest['no.pax'] || 
                   guest['No.pax'] || 
                   guest.pax || 
                   urlPax || 
                   1;
                   
    const maxPax = Number(rawPax) || 1;
    const phrase = typeof getInvitationPhrase === 'function' ? getInvitationPhrase(maxPax, guest.name) : '';

    if (invPhrase) {
      if (phrase) {
        invPhrase.textContent = phrase;
        invPhrase.style.display = 'block';
      } else {
        invPhrase.textContent = '';
        invPhrase.style.display = 'none';
      }
    }

    // 3. Form Dataset & Dropdown එක Sheet එකේ අගයට Update කිරීම
    form.dataset.guestId = guest.id;
    form.dataset.guestName = guest.name;
    form.dataset.token = token;
    form.dataset.maxAttendees = String(maxPax);

    // ★ මෙතැනදී Dropdown එකට 1 සිට maxPax (උදා: 3) දක්වා Options වැටේ ★
    const currentSelectedCount = rsvp && rsvp.attendeeCount ? rsvp.attendeeCount : 1;
    populatePaxDropdown(maxPax, currentSelectedCount);

    section.classList.remove('hidden');

    // 4. කලින් RSVP කර ඇත්නම් අදාළ දත්ත Form එකට පිරවීම
    if (rsvp) {
      if ($('rsvpStatus')) {
        $('rsvpStatus').value = rsvp.status === 'Attending' ? 'attending' : 'not_attending';
      }
      if ($('guestMessage')) {
        $('guestMessage').value = rsvp.message || '';
      }
      if (notice) {
        notice.textContent = 'You can update your RSVP below.';
      }
    }

    if (typeof updateRsvpAttendeeControl === 'function') {
      updateRsvpAttendeeControl();
    }
  }).catch(() => {
    section.classList.remove('hidden');
    form.classList.add('hidden');
    if (notice) {
      notice.textContent = 'This personalized invitation link could not be verified. Please use the link sent to you.';
    }
  });
}

function createRsvpSubmissionId() {
  if (window.crypto && typeof window.crypto.randomUUID === 'function') {
    return window.crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  window.crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

let rsvpSubmissionId = createRsvpSubmissionId();

function updateRsvpAttendeeControl() {
  const status = $('rsvpStatus');
  const count = $('attendeeCount');
  if (!status || !count) return;

  const attending = status.value === 'attending';
  count.disabled = !attending;
  count.required = attending;
  if (attending && Number(count.value) < 1) count.value = '1';
  if (!attending) count.value = '0';
}

// ─── Method 2: Direct WhatsApp Message Trigger ───────────
function sendRsvpViaWhatsApp({ guestName, isAttending, attendeeCount, message, reference }) {
  const cleanPhone = String(ADMIN_WHATSAPP_NUMBER || '').replace(/\D/g, '');
  if (!cleanPhone) return;

  const responseText = isAttending
    ? 'Joyfully Accepts (පැමිණෙනවා) ✅'
    : 'Regretfully Declines (පැමිණීමට නොහැක) ❌';

  const lines = [
    '💍 *Wedding RSVP Confirmation*',
    '',
    `👤 *Guest:* ${guestName}`,
    `📌 *Response:* ${responseText}`,
  ];

  if (isAttending) {
    lines.push(`👨‍👩‍👧‍👦 *Number of Attendees:* ${attendeeCount}`);
  }
  if (message && message.trim() !== '') {
    lines.push(`💬 *Message:* ${message.trim()}`);
  }
  if (reference) {
    lines.push(`🔖 *Ref:* ${reference}`);
  }

  const whatsappUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(lines.join('\n'))}`;
  setTimeout(() => {
    window.location.href = whatsappUrl;
  }, 700);
}

function initRsvpForm() {
  const form = $('rsvpForm');
  if (!form) return;

  $('rsvpStatus').addEventListener('change', updateRsvpAttendeeControl);
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = $('rsvpSubmit');
    const notice = $('rsvpNotice');
    const status = $('rsvpStatus').value;
    const count = status === 'attending' ? Number($('attendeeCount').value) : 0;
    const maxAttendees = Number(form.dataset.maxAttendees);
    const guestMessage = $('guestMessage').value;

    if (!form.dataset.guestId || !form.dataset.token) {
      notice.textContent = 'This personalized invitation link could not be verified.';
      return;
    }
    if (
      status === 'attending' &&
      (!Number.isInteger(count) || count < 1 || count > maxAttendees)
    ) {
      notice.textContent = `Please enter between 1 and ${maxAttendees} attendees.`;
      return;
    }

    button.disabled = true;
    notice.textContent = 'Saving your RSVP...';
    try {
      const response = await fetch('/api/rsvp', {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          guestId: form.dataset.guestId,
          token: form.dataset.token,
          rsvpStatus: status,
          attendeeCount: count,
          message: guestMessage,
          submissionId: rsvpSubmissionId,
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.saved) {
        throw new Error(result.message || 'We could not save your RSVP. Please try again.');
      }

      notice.textContent = 'Thank you! Your RSVP has been saved. Opening WhatsApp...';
      rsvpSubmissionId = createRsvpSubmissionId();

      // Google Sheet එකේ Save වුණු ගමන් WhatsApp එක Open කරවයි
      const guestName =
        result.guestName ||
        form.dataset.guestName ||
        ($('invGuestName') ? $('invGuestName').textContent : 'Guest');

      sendRsvpViaWhatsApp({
        guestName,
        isAttending: status === 'attending',
        attendeeCount: count,
        message: guestMessage,
        reference: result.reference || '',
      });
    } catch (error) {
      notice.textContent = error.message || 'We could not save your RSVP. Please try again.';
    } finally {
      button.disabled = false;
    }
  });
}

/* =========================================================
   OPEN INVITATION
========================================================= */
function openInvitation() {
  if (bgMusic) {
    bgMusic.volume = 0.45;
    bgMusic.play().catch(() => { });
    if (musicBtn) musicBtn.classList.add('playing');
  }

  const main = $('mainContent');
  if (main) {
    main.classList.remove('hidden');
    main.style.opacity = '0';
    main.style.transition = 'opacity 0.8s ease';
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        main.style.opacity = '1';
      });
    });
  }

  const btn = $('openInvitationBtn');
  if (btn) btn.style.display = 'none';

  const scrollHint = $('scrollHint');
  if (scrollHint) {
    scrollHint.style.opacity = '1';
    setTimeout(() => {
      const inv = $('invitation');
      if (inv) inv.scrollIntoView({ behavior: 'smooth' });
    }, 600);
  }

  initConfetti();
}

/* =========================================================
   PETAL SYSTEM
========================================================= */
const PETAL_COUNT = 25; // reduced from 35 for performance
let petals = [];
let petalCtx, petalW, petalH;
let petalAnimating = false;

const PETAL_SHAPES = ['🌸', '🌼', '🌺', '💐', '✿', '🌷', '💕'];
const PETAL_COLORS = [
  'rgba(251, 51, 81, 0.9)',
  'rgba(237, 157, 176, 0.9)',
  'rgba(255, 255, 255, 0.9)',
  'rgba(227, 67, 227, 0.9)',
  'rgba(223, 92, 223, 0.9)',
  'rgba(238, 137, 238, 0.9)',
  'rgba(233, 233, 97, 0.9)',
  'rgba(255, 250, 205, 0.9)',
  'rgba(141, 199, 218, 0.9)',
  'rgba(176, 224, 230, 0.9)',
  'rgba(109, 240, 109, 0.9)',
  'rgba(12, 236, 12, 0.9)',
  'rgba(241, 173, 114, 0.9)',
  'rgba(241, 195, 137, 0.9)',
  'rgba(177, 65, 247, 0.9)',
  'rgba(207, 137, 222, 0.9)',
];

function initPetalSystem() {
  return
  if (!petalCanvas || petalAnimating) return;
  petalAnimating = true;
  petalCtx = petalCanvas.getContext('2d');
  resizePetalCanvas();
  for (let i = 0; i < PETAL_COUNT; i++) {
    petals.push(createPetal(true));
  }
  animatePetals();
}

function resizePetalCanvas() {
  if (!petalCanvas) return;
  petalW = petalCanvas.width = window.innerWidth;
  petalH = petalCanvas.height = window.innerHeight;
}

function createPetal(randomY = false) {
  return {
    x: Math.random() * window.innerWidth,
    y: randomY ? Math.random() * -window.innerHeight : -40,
    size: Math.random() * 20 + 15,
    speedY: Math.random() * 2.5 + 1.5,
    speedX: (Math.random() - 0.5) * 1.2,
    drift: Math.random() * Math.PI * 2,
    driftSpd: Math.random() * 0.03 + 0.01,
    opacity: Math.random() * 0.5 + 0.4,
    rotation: Math.random() * Math.PI * 2,
    rotSpd: (Math.random() - 0.5) * 0.02,
    color: PETAL_COLORS[Math.floor(Math.random() * PETAL_COLORS.length)],
    emoji: PETAL_SHAPES[Math.floor(Math.random() * PETAL_SHAPES.length)],
  };
}

function animatePetals() {
  if (!petalCtx) return;
  petalCtx.clearRect(0, 0, petalW, petalH);

  for (let i = 0; i < petals.length; i++) {
    const p = petals[i];
    p.drift += p.driftSpd;
    p.rotation += p.rotSpd;
    p.x += p.speedX + Math.sin(p.drift) * 0.6;
    p.y += p.speedY;

    if (p.y > petalH + 40) {
      petals[i] = createPetal(false);
      continue;
    }

    petalCtx.save();
    petalCtx.globalAlpha = p.opacity;
    petalCtx.font = `${p.size}px serif`;
    petalCtx.translate(p.x, p.y);
    petalCtx.rotate(p.rotation);
    petalCtx.shadowColor = p.color;
    petalCtx.shadowBlur = 4;
    petalCtx.fillText(p.emoji, -p.size / 2, p.size / 2);
    petalCtx.restore();
  }

  requestAnimationFrame(animatePetals);
}

/* =========================================================
   BUTTERFLY SYSTEM
========================================================= */
function initButterflySystem() {
  const container = $('butterflyContainer');
  if (!container) return;

  for (let i = 0; i < 15; i++) {
    createButterfly(container);
  }
}

function createButterfly(container) {
  const butterfly = document.createElement('div');
  butterfly.className = 'butterfly';

  const palettes = [
    { fill1: 'rgba(245, 57, 85, 0.85)', fill2: 'rgba(236, 91, 125, 0.7)', stroke: '#f4a7b9' },
    { fill1: 'rgba(194, 30, 194, 0.85)', fill2: 'rgba(230, 190, 255, 0.70)', stroke: '#6c069bff' },
    { fill1: 'rgba(10, 173, 227, 0.85)', fill2: 'rgba(176, 224, 230, 0.70)', stroke: '#89cff0' },
    { fill1: 'rgba(193, 193, 76, 0.85)', fill2: 'rgba(212, 202, 19, 0.7)', stroke: '#f5e642' },
    { fill1: 'rgba(230, 110, 5, 0.85)', fill2: 'rgba(255, 228, 196, 0.70)', stroke: '#ffb347' },
    { fill1: 'rgba(14, 216, 14, 0.85)', fill2: 'rgba(144, 238, 144, 0.70)', stroke: '#77dd77' },
    { fill1: 'rgba(179, 12, 39, 0.85)', fill2: 'rgba(255, 160, 180, 0.70)', stroke: '#ff9eb5' },
  ];

  const palette = palettes[Math.floor(Math.random() * palettes.length)];
  const fill1 = palette.fill1;
  const fill2 = palette.fill2;
  const stroke = palette.stroke;

  butterfly.innerHTML = `
    <svg viewBox="0 0 100 100" width="100%" height="100%">
      <g class="bfly-wing-l">
        <path d="M50,50 C20,30 10,10 5,40 C0,70 30,80 50,50 Z"
              fill="${fill1}" stroke="${stroke}" stroke-width="1.5"/>
        <path d="M50,50 C30,60 20,80 25,95 C30,110 45,90 50,50 Z"
              fill="${fill2}" stroke="${stroke}" stroke-width="1"/>
      </g>
      <g class="bfly-wing-r">
        <path d="M50,50 C80,30 90,10 95,40 C100,70 70,80 50,50 Z"
              fill="${fill1}" stroke="${stroke}" stroke-width="1.5"/>
        <path d="M50,50 C70,60 80,80 75,95 C70,110 55,90 50,50 Z"
              fill="${fill2}" stroke="${stroke}" stroke-width="1"/>
      </g>
      <path d="M48,30 C48,20 45,15 42,10 M52,30 C52,20 55,15 58,10"
            stroke="${stroke}" stroke-width="1.5"
            fill="none" stroke-linecap="round"/>
      <ellipse cx="50" cy="50" rx="3" ry="15" fill="#333"/>
    </svg>
  `;

  const startY = Math.random() * 100;
  const duration = Math.random() * 15 + 15;
  const delay = Math.random() * 10;
  const size = Math.random() * 18 + 18;

  butterfly.style.top = `${startY}vh`;
  butterfly.style.width = `${size}px`;
  butterfly.style.height = `${size}px`;
  butterfly.style.animationDuration = `${duration}s`;
  butterfly.style.animationDelay = `${delay}s`;

  container.appendChild(butterfly);
}

/* =========================================================
   SPARKLE SYSTEM
========================================================= */
const SPARKLE_COUNT = 70;
let sparkles = [];
let sparkCtx, sparkW, sparkH;
let sparkAnimating = false;

function initSparkleSystem() {
  if (!sparkleCanvas || sparkAnimating) return;
  sparkAnimating = true;
  sparkCtx = sparkleCanvas.getContext('2d');
  resizeSparkleCanvas();
  for (let i = 0; i < SPARKLE_COUNT; i++) {
    sparkles.push(createSparkle());
  }
  animateSparkles();
}

function resizeSparkleCanvas() {
  if (!sparkleCanvas) return;
  sparkW = sparkleCanvas.width = window.innerWidth;
  sparkH = sparkleCanvas.height = window.innerHeight;
}

function createSparkle() {
  return {
    x: Math.random() * window.innerWidth,
    y: Math.random() * window.innerHeight,
    r: Math.random() * 1.6 + 0.4,
    alpha: Math.random(),
    alphaDir: Math.random() > 0.5 ? 1 : -1,
    speed: Math.random() * 0.015 + 0.006,
    color: `hsl(${Math.random() * 360}, 80%, 82%)`,
  };
}

function animateSparkles() {
  if (!sparkCtx) return;
  sparkCtx.clearRect(0, 0, sparkW, sparkH);

  for (const s of sparkles) {
    s.alpha += s.speed * s.alphaDir;
    if (s.alpha >= 1 || s.alpha <= 0) {
      s.alphaDir *= -1;
      if (s.alpha <= 0) {
        s.x = Math.random() * sparkW;
        s.y = Math.random() * sparkH;
      }
    }

    sparkCtx.save();
    sparkCtx.globalAlpha = Math.max(0, s.alpha);
    sparkCtx.fillStyle = s.color;
    sparkCtx.shadowBlur = 5;
    sparkCtx.shadowColor = s.color;

    const cx = s.x, cy = s.y, r = s.r;
    sparkCtx.beginPath();
    sparkCtx.moveTo(cx, cy - r * 3);
    sparkCtx.lineTo(cx + r * 0.5, cy - r * 0.5);
    sparkCtx.lineTo(cx + r * 3, cy);
    sparkCtx.lineTo(cx + r * 0.5, cy + r * 0.5);
    sparkCtx.lineTo(cx, cy + r * 3);
    sparkCtx.lineTo(cx - r * 0.5, cy + r * 0.5);
    sparkCtx.lineTo(cx - r * 3, cy);
    sparkCtx.lineTo(cx - r * 0.5, cy - r * 0.5);
    sparkCtx.closePath();
    sparkCtx.fill();
    sparkCtx.restore();
  }

  requestAnimationFrame(animateSparkles);
}

/* =========================================================
   COUNTDOWN TIMER
========================================================= */
const prevValues = {
  days: null, hours: null, minutes: null, seconds: null,
};

function initCountdown() {
  updateCountdown();
  setInterval(updateCountdown, 1000);
}

function updateCountdown() {
  const now = new Date();
  const diff = WEDDING_DATE - now;

  if (diff <= 0) {
    ['cdDays', 'cdHours', 'cdMinutes', 'cdSeconds'].forEach(id => {
      const el = $(id);
      if (el) el.textContent = '00';
    });
    return;
  }

  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  const minutes = Math.floor((diff % 3600000) / 60000);
  const seconds = Math.floor((diff % 60000) / 1000);

  tickValue('cdDays', days, prevValues, 'days');
  tickValue('cdHours', hours, prevValues, 'hours');
  tickValue('cdMinutes', minutes, prevValues, 'minutes');
  tickValue('cdSeconds', seconds, prevValues, 'seconds');
}

function tickValue(elId, value, prev, key) {
  const el = $(elId);
  if (!el) return;
  const str = String(value).padStart(2, '0');
  if (prev[key] !== str) {
    el.textContent = str;
    el.classList.remove('tick');
    void el.offsetWidth;
    el.classList.add('tick');
    prev[key] = str;
  }
}

/* =========================================================
   GALLERY CAROUSEL
========================================================= */
function initGallery(trackId, prevId, nextId, dotsId, count) {
  const track = $(trackId);
  const prevBtn = $(prevId);
  const nextBtn = $(nextId);
  const dotsWrap = $(dotsId);
  if (!track) return;

  let current = 0;
  let startX = 0;
  let isDragging = false;

  for (let i = 0; i < count; i++) {
    const dot = document.createElement('button');
    dot.className = 'gallery-dot' + (i === 0 ? ' active' : '');
    dot.setAttribute('role', 'tab');
    dot.setAttribute('aria-label', `Slide ${i + 1}`);
    dot.addEventListener('click', () => goTo(i));
    if (dotsWrap) dotsWrap.appendChild(dot);
  }

  function goTo(idx) {
    current = (idx + count) % count;
    track.style.transform = `translateX(-${current * 100}%)`;
    if (dotsWrap) {
      dotsWrap.querySelectorAll('.gallery-dot').forEach((d, i) => {
        d.classList.toggle('active', i === current);
      });
    }
  }

  if (prevBtn) prevBtn.addEventListener('click', () => goTo(current - 1));
  if (nextBtn) nextBtn.addEventListener('click', () => goTo(current + 1));

  const parent = track.parentElement;
  parent.addEventListener('touchstart', (e) => {
    startX = e.touches[0].clientX;
    isDragging = true;
  }, { passive: true });

  parent.addEventListener('touchend', (e) => {
    if (!isDragging) return;
    isDragging = false;
    const dx = e.changedTouches[0].clientX - startX;
    if (Math.abs(dx) > 40) goTo(dx < 0 ? current + 1 : current - 1);
  });

  setInterval(() => goTo(current + 1), 5000);
}

/* =========================================================
   SCROLL REVEAL
========================================================= */
function initScrollReveal() {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        if (entry.target.id === 'thankyou') {
          startConfetti();
        }
      }
    });
  }, { threshold: 0.12 });

  document.querySelectorAll('.reveal').forEach(el => observer.observe(el));
}

/* =========================================================
   MUSIC BUTTON
========================================================= */
function initMusicButton() {
  if (!musicBtn || !bgMusic) return;

  musicBtn.addEventListener('click', () => {
    if (bgMusic.paused) {
      bgMusic.play().catch(() => { });
      musicBtn.classList.add('playing');
    } else {
      bgMusic.pause();
      musicBtn.classList.remove('playing');
    }
  });
}

/* =========================================================
   VIDEO SECTION (YouTube)
========================================================= */
function initVideoSection() {
  const playBtn = $('videoPlayBtn');
  const poster = $('videoPoster');
  const wrap = $('ytVideoWrap');
  if (!playBtn || !poster || !wrap) return;

  playBtn.addEventListener('click', () => {
    poster.style.display = 'none';
    wrap.classList.remove('hidden');

    wrap.innerHTML = `
      <iframe
        width="100%" height="100%"
        src="https://www.youtube.com/embed/-FbOu9h0LFM?autoplay=1&mute=0&controls=1&rel=0&showinfo=0&modestbranding=1"
        frameborder="0"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        allowfullscreen
        style="position:absolute;top:0;left:0;width:100%;height:100%;"
      ></iframe>
    `;

    if (bgMusic && !bgMusic.paused) {
      bgMusic.pause();
      if (musicBtn) musicBtn.classList.remove('playing');
    }
  });
}

/* =========================================================
   CONFETTI
========================================================= */
let confettiCtx,
  confettiParticles = [],
  confettiRunning = false;

function initConfetti() {
  if (!confettiCanvas) return;
  confettiCtx = confettiCanvas.getContext('2d');
  resizeConfetti();
}

function resizeConfetti() {
  if (!confettiCanvas) return;
  const parent = confettiCanvas.parentElement;
  confettiCanvas.width = parent.offsetWidth;
  confettiCanvas.height = parent.offsetHeight;
}

function startConfetti() {
  if (!confettiCtx || confettiRunning) return;
  confettiRunning = true;
  resizeConfetti();

  const colors = [
    '#c9a84c', '#e4c064', '#f5d98b',
    '#fff', '#b8860b', '#ffd700',
    '#4169e1', '#1e3a8a',
  ];

  for (let i = 0; i < 80; i++) {
    confettiParticles.push({
      x: Math.random() * confettiCanvas.width,
      y: -10,
      w: Math.random() * 8 + 4,
      h: Math.random() * 4 + 2,
      color: colors[Math.floor(Math.random() * colors.length)],
      rot: Math.random() * Math.PI * 2,
      rotSpd: (Math.random() - 0.5) * 0.1,
      vy: Math.random() * 2 + 1,
      vx: (Math.random() - 0.5) * 1.2,
      alpha: 1,
    });
  }
  animateConfetti();
}

function animateConfetti() {
  if (!confettiCtx || !confettiRunning) return;
  confettiCtx.clearRect(
    0, 0,
    confettiCanvas.width,
    confettiCanvas.height
  );

  confettiParticles = confettiParticles.filter(p => p.alpha > 0.05);

  for (const p of confettiParticles) {
    p.y += p.vy;
    p.x += p.vx;
    p.rot += p.rotSpd;
    if (p.y > confettiCanvas.height * 0.7) p.alpha -= 0.012;

    confettiCtx.save();
    confettiCtx.globalAlpha = p.alpha;
    confettiCtx.fillStyle = p.color;
    confettiCtx.translate(p.x, p.y);
    confettiCtx.rotate(p.rot);
    confettiCtx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
    confettiCtx.restore();
  }

  if (confettiParticles.length > 0) {
    requestAnimationFrame(animateConfetti);
  } else {
    confettiRunning = false;
  }
}

/* =========================================================
   SHARE INVITATION
========================================================= */
/* =========================================================
   SHARE INVITATION (Direct WhatsApp Share)
========================================================= */
function shareInvitation() {
  const url = window.location.origin; // Wedding website main URL
  
  const shareText = 
`💍 *Vishwa & Eshika's Wedding* ✨

We warmly invite you to celebrate our special day with us!
📅 *28th January 2027*

View Invitation:
👉 ${url}`;

  // Phone එකේ Native share option එක තිබුණොත් ඒකෙන්ද, නැත්නම් කෙලින්ම WhatsApp එකේද Open වීම
  if (navigator.share) {
    navigator.share({
      title: 'Vishwa & Eshika Wedding Invitation',
      text: shareText,
    }).catch(() => {});
  } else {
    // Desktop හෝ Share support නැති browser වලදී කෙලින්ම WhatsApp Web/App එක Open වේ
    const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
    window.open(whatsappUrl, '_blank');
  }
}

/* =========================================================
   RESIZE HANDLER
========================================================= */
function onResize() {
  resizePetalCanvas();
  resizeSparkleCanvas();
  resizeConfetti();
}

/* =========================================================
   BOOT
========================================================= */
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
// ========================================================
// MOBILE INSTANT-LOAD & FAIL-SAFE (කවදාවත් හිර නොවීමට)
// ========================================================
function dismissPreloader() {
  const preloader = document.querySelector('.loading-screen');
  if (preloader) {
    preloader.style.transition = 'opacity 0.5s ease';
    preloader.style.opacity = '0';
    setTimeout(() => {
      preloader.classList.add('hidden');
      preloader.style.display = 'none';
    }, 500);
  }
}

// 1. පිටුව load වූ විගස ඉවත් කිරීම
window.addEventListener('DOMContentLoaded', () => {
  setTimeout(dismissPreloader, 800);
});

// 2. තත්පර 1.8කින් අනිවාර්යයෙන්ම Loading Screen එක ඉවත් කරයි
setTimeout(dismissPreloader, 1800);


// ========================================================
// MOBILE-BULLETPROOF INTRO & MUSIC CONTROLLER (SOUND FIXED)
// ========================================================
document.addEventListener('DOMContentLoaded', () => {
  const tapOverlay = document.getElementById('introTapOverlay');
  const videoOverlay = document.getElementById('introVideoOverlay');
  const introVideo = document.getElementById('introVideo');
  const audio = document.getElementById('weddingAudio');
  const musicBtn = document.getElementById('musicBtn'); // සංගීත බොත්තම

  if (!tapOverlay || !introVideo) return;

  let isTriggered = false;

  function handleStartWithSound(e) {
    if (isTriggered) return;
    isTriggered = true;

    // 1. "TAP TO START" Overlay එක වහාම සඟවන්න
    tapOverlay.style.opacity = '0';
    tapOverlay.style.pointerEvents = 'none';
    setTimeout(() => {
      tapOverlay.style.display = 'none';
    }, 300);

    // 2. අමුත්තා Touch කළ සැනින්ම BACKGROUND AUDIO එක සෘජුවම Play කිරීම (No Delay)
    if (audio) {
      audio.muted = false;
      audio.volume = 1.0;
      const audioPromise = audio.play();
      if (audioPromise !== undefined) {
        audioPromise
          .then(() => {
            console.log("Wedding music started successfully");
            if (musicBtn) musicBtn.classList.add('playing');
          })
          .catch(err => {
            console.warn("Audio autoplay blocked by device:", err);
          });
      }
    }

    // 3. INTRO VIDEO එක ශබ්දය සහිතව Play කිරීම
    introVideo.muted = false;
    introVideo.playsInline = true;

    const vidPromise = introVideo.play();
    if (vidPromise !== undefined) {
      vidPromise.catch(err => {
        console.warn("Video sound restricted, playing video muted while background audio plays:", err);
        // Mobile එකෙන් Video Sound block කළහොත් Video එක Muted කර Play කරයි (නමුත් Background Song එක ඇසේ)
        introVideo.muted = true;
        introVideo.play().catch(() => finishIntro());
      });
    }

    // 4. වීඩියෝව අවසන් වූ පසු Overlay එක ඉවත් කර අඩවිය පෙන්වීම
    introVideo.addEventListener('ended', finishIntro, { once: true });

    // 5. Fail-Safe: තත්පර 8.5කින් අනිවාර්යයෙන්ම Main Site එකට යවයි
    setTimeout(finishIntro, 8500);
  }

  function finishIntro() {
    if (!videoOverlay) return;
    videoOverlay.style.transition = 'opacity 1s ease, visibility 1s ease';
    videoOverlay.style.opacity = '0';
    videoOverlay.style.visibility = 'hidden';
    videoOverlay.style.pointerEvents = 'none';

    setTimeout(() => {
      videoOverlay.remove();
    }, 1000);
  }

 
  tapOverlay.addEventListener('click', handleStartWithSound);
  tapOverlay.addEventListener('touchend', handleStartWithSound);
});


const urlParams = new URLSearchParams(window.location.search);
const maxPax = parseInt(urlParams.get('pax'), 10) || 1; // no.pax අගය

function setupPaxDropdown(paxLimit) {
  const select = document.getElementById('attendeeCount');
  if (!select) return;

  select.innerHTML = ''; 

 
  for (let i = 1; i <= paxLimit; i++) {
    const opt = document.createElement('option');
    opt.value = i;
    opt.textContent = i === 1 ? '1 Person' : `${i} Persons`;
    select.appendChild(opt);
  }
}

// පිටුව Load වන විට ක්‍රියාත්මක කරන්න
setupPaxDropdown(maxPax);


// =========================================================
// INTRO VIDEO RAM CLEANER (Frees 100MB+ Memory instantly)
// =========================================================
function destroyIntroVideo() {
  const overlay = document.getElementById('introVideoOverlay');
  const video = document.getElementById('introVideo');

  if (video) {
    video.pause();
    // Video Stream එක සහ Cache එක Phone එකේ RAM එකෙන් සම්පූර්ණයෙන්ම Flush කර ඉවත් කරයි
    video.removeAttribute('src');
    while (video.firstChild) {
      video.removeChild(video.firstChild);
    }
    video.load(); // Browser එකට memory නිදහස් කිරීමට බල කරයි
  }

  if (overlay) {
    overlay.style.transition = 'opacity 0.5s ease';
    overlay.style.opacity = '0';
    setTimeout(() => {
      overlay.style.display = 'none';
      overlay.remove(); // DOM එකෙන්ද සම්පූර්ණයෙන්ම ඉවත් කරයි
    }, 500);
  }
}

// =========================================================
// OPEN INVITATION BUTTON & VIDEO END EVENT
// =========================================================
function openInvitation() {
  // 1. Intro Video එක RAM එකෙන් ක්ෂණිකව අයින් කරන්න
  destroyIntroVideo();

  // 2. Main Content එක සුමටව පෙන්වන්න
  const mainContent = document.getElementById('mainContent');
  if (mainContent) {
    mainContent.classList.remove('hidden');
  }

  // 3. Background Music (songnew3.mp3) එක Play කිරීම
  const audio = document.getElementById('localAudioPlayer') || document.getElementById('bgAudio');
  if (audio && audio.paused) {
    audio.play().catch(() => {});
  }

  // 4. Smooth Scroll to Wedding Card
  const invitationSection = document.getElementById('invitation');
  if (invitationSection) {
    invitationSection.scrollIntoView({ behavior: 'smooth' });
  }
}

// Intro Video එක ඉබේ Play වී අවසන් වූ විටද RAM එක නිදහස් කිරීම
document.addEventListener('DOMContentLoaded', function () {
  const introVideo = document.getElementById('introVideo');
  if (introVideo) {
    introVideo.addEventListener('ended', function () {
      destroyIntroVideo();
    });
  }
});
