/* =========================================================
   WEDDING INVITATION — JAVASCRIPT
   - Strict Pax Limit Enforcer (Cannot type > maxPax)
   - Mobile-Safe Intro Video with Instant Sound
   - High Performance: Heavy animations delayed after intro
========================================================= */

'use strict';

// ─── Wedding Date & Admin WhatsApp Number ─────────────────
const WEDDING_DATE = new Date('2027-01-28T09:30:00');
const ADMIN_WHATSAPP_NUMBER = '+94784152744'; // Admin WhatsApp අංකය

// ─── DOM Helper ───────────────────────────────────────────
const $ = (id) => document.getElementById(id);

// ─── Global References ────────────────────────────────────
const petalCanvas = $('petalCanvas');
const sparkleCanvas = $('sparkleCanvas');
const confettiCanvas = $('confettiCanvas');
const bgMusic = $('weddingAudio') || $('localAudioPlayer');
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
========================================================= */
function init() {
  readGuestFromURL();
  initRsvpForm();
  setupIntroVideo();
  initCountdown();
}

/* =========================================================
   START HEAVY ANIMATIONS (Called ONLY after intro ends)
========================================================= */
function startHeavyAnimations() {
  // initPetalSystem(); // Disabled as requested
  initSparkleSystem();
  initButterflySystem();
  initScrollReveal();
  initMusicButton();
  initVideoSection();
}

/* =========================================================
   MOBILE-BULLETPROOF INTRO VIDEO & SOUND CONTROLLER
========================================================= */
function setupIntroVideo() {
  const overlay = $('introVideoOverlay');
  const video = $('introVideo') || $('introVideoPlayer');
  const tapOverlay = $('introTapOverlay');

  hideLoadingScreen();

  if (!overlay || !video) {
    startHeavyAnimations();
    loadHeroBgVideo();
    startHeroAnimation();
    return;
  }

  const heroBgVideo = $('heroBgVideo');
  if (heroBgVideo) {
    heroBgVideo.preload = 'none';
  }

  let isTriggered = false;

  function handleStartWithSound(e) {
    if (isTriggered) return;
    isTriggered = true;

    if (e && e.type === 'touchend') e.preventDefault();

    // 1. Tap Overlay එක වහාම සඟවන්න
    if (tapOverlay) {
      tapOverlay.style.opacity = '0';
      tapOverlay.style.pointerEvents = 'none';
      setTimeout(() => {
        tapOverlay.style.display = 'none';
      }, 300);
    }

    // 2. අමුත්තා Touch කළ සැනින්ම BACKGROUND AUDIO Play කිරීම
    if (bgMusic) {
      bgMusic.muted = false;
      bgMusic.volume = 0.55;
      bgMusic.play().then(() => {
        if (musicBtn) musicBtn.classList.add('playing');
      }).catch(err => {
        console.warn("Audio autoplay blocked:", err);
      });
    }

    // 3. INTRO VIDEO එක Play කිරීම
    video.muted = false;
    video.playsInline = true;

    const playPromise = video.play();
    if (playPromise !== undefined) {
      playPromise.catch(err => {
        console.warn("Video sound restricted, playing muted:", err);
        video.muted = true;
        video.play().catch(() => finishIntroVideo());
      });
    }

    // 4. Video අවසන් වූ පසු ප්‍රධාන පිටුව විවෘත කිරීම
    video.addEventListener('ended', finishIntroVideo, { once: true });

    // 5. Fail-Safe: තත්පර 9කින් ස්වයංක්‍රීයව අඩවියට පිවිසීම
    setTimeout(finishIntroVideo, 9000);
  }

  if (tapOverlay) {
    tapOverlay.addEventListener('click', handleStartWithSound);
    tapOverlay.addEventListener('touchend', handleStartWithSound, { passive: false });
  }

  // Error හෝ Stall වුවහොත් Skip කිරීම
  video.addEventListener('error', () => {
    console.warn('Intro video error — skipping.');
    finishIntroVideo();
  });
}

function finishIntroVideo() {
  const overlay = $('introVideoOverlay');
  if (overlay) {
    overlay.style.transition = 'opacity 1s ease, visibility 1s ease';
    overlay.style.opacity = '0';
    overlay.style.visibility = 'hidden';
    overlay.style.pointerEvents = 'none';
    setTimeout(() => overlay.remove(), 1000);
  }

  const intro = $('introAnimation');
  if (intro) intro.style.display = 'none';

  startHeavyAnimations();

  setTimeout(() => {
    loadHeroBgVideo();
  }, 300);

  setTimeout(() => {
    startHeroAnimation();
  }, 500);
}

function loadHeroBgVideo() {
  const heroBgVideo = $('heroBgVideo');
  if (!heroBgVideo) return;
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
    console.warn('Hero video play deferred.');
  });
}

function hideLoadingScreen() {
  const loader = $('loadingScreen') || document.querySelector('.loading-screen');
  if (loader) {
    loader.style.transition = 'opacity 0.6s ease';
    loader.style.opacity = '0';
    setTimeout(() => {
      loader.classList.add('hidden');
      loader.remove();
    }, 600);
  }
}

// Fail-safe: උපරිම තත්පර 2කින් loading screen අනිවාර්යයෙන්ම ඉවත් කරයි
setTimeout(hideLoadingScreen, 2000);

/* =========================================================
   HERO ENTRANCE
========================================================= */
function startHeroAnimation() {
  const charWrap = document.querySelector('.hero-characters-wrap');
  if (charWrap) charWrap.classList.add('entered');

  const content = $('heroContent');
  if (content) content.classList.add('visible');
}

/* =========================================================
   PERSONALIZED GUEST & EXACT PAX LIMIT ENFORCEMENT
========================================================= */
function getInvitationPhrase(maxPax, cardName) {
  const pax = Number(maxPax) || 1;
  if (pax === 1) return '';
  if (pax === 2) return '(Both of you)';
  if (pax === 3 || pax === 4) return '(You and your family)';
  if (pax === 5) return '(Family)';
  if (pax >= 6) return cardName ? `(${cardName})` : '';
  return '';
}

/* අමුත්තාට අදාළ Pax ගණනට වඩා වැඩි අගයක් Type කිරීමට සම්පූර්ණයෙන්ම අවහිර කිරීම */
function applyStrictPaxInputLimits(maxPax) {
  const countInput = $('attendeeCount');
  if (!countInput) return;

  const limit = Math.max(1, parseInt(maxPax, 10) || 1);

  // 1. Min සහ Max සීමා කිරීම
  countInput.min = '1';
  countInput.max = String(limit);
  countInput.value = '1';

  // 2. Keyboard එකෙන් Type කරන සැම මොහොතකම පරීක්ෂා කර Limit කිරීම
  countInput.addEventListener('input', function () {
    let enteredVal = parseInt(this.value, 10);
    if (isNaN(enteredVal)) return;

    if (enteredVal > limit) {
      this.value = limit; // අගය ක්ෂණිකව උපරිම Pax අගයට සීමා කරයි
      const notice = $('rsvpNotice');
      if (notice) {
        notice.textContent = `ඔබට වෙන් කර ඇත්තේ උපරිම ආසන ${limit} ක් පමණි. (Max ${limit} seat(s) reserved)`;
      }
    } else if (enteredVal < 1) {
      this.value = '1';
    }
  });

  // 3. Input එකෙන් ඉවතට යන විට (onchange/onblur) පරීක්ෂාව
  countInput.addEventListener('change', function () {
    let enteredVal = parseInt(this.value, 10);
    if (isNaN(enteredVal) || enteredVal < 1) this.value = '1';
    if (enteredVal > limit) this.value = String(limit);
  });
}

function readGuestFromURL() {
  const params = new URLSearchParams(window.location.search);
  const id = params.get('id') || '';
  const token = params.get('token') || '';
  const section = $('rsvpSection');
  const form = $('rsvpForm');
  const notice = $('rsvpNotice');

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

    if (heroName) heroName.textContent = guest.name;
    if (invName) invName.textContent = guest.name;

    const maxPax = Number(guest.maxAttendees || 1);
    const phrase = getInvitationPhrase(maxPax, guest.name);

    if (invPhrase) {
      if (phrase) {
        invPhrase.textContent = phrase;
        invPhrase.style.display = 'block';
      } else {
        invPhrase.textContent = '';
        invPhrase.style.display = 'none';
      }
    }

    form.dataset.guestId = guest.id;
    form.dataset.guestName = guest.name;
    form.dataset.token = token;
    form.dataset.maxAttendees = String(maxPax);

    // ★ දැඩි Pax සීමාව ක්‍රියාත්මක කිරීම ★
    applyStrictPaxInputLimits(maxPax);

    section.classList.remove('hidden');

    if (rsvp) {
      $('rsvpStatus').value = rsvp.status === 'Attending' ? 'attending' : 'not_attending';
      const countInput = $('attendeeCount');
      if (countInput) {
        const savedCount = Math.min(Number(rsvp.attendeeCount || 1), maxPax);
        countInput.value = String(savedCount);
      }
      $('guestMessage').value = rsvp.message || '';
      notice.textContent = 'You can update your RSVP below.';
    }
    updateRsvpAttendeeControl();
  }).catch(() => {
    section.classList.remove('hidden');
    form.classList.add('hidden');
    notice.textContent = 'This personalized invitation link could not be verified. Please use the link sent to you.';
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
  const form = $('rsvpForm');
  if (!status || !count) return;

  const maxPax = form && form.dataset.maxAttendees ? Number(form.dataset.maxAttendees) : 1;
  const attending = status.value === 'attending';
  count.disabled = !attending;
  count.required = attending;

  if (attending) {
    if (Number(count.value) < 1) count.value = '1';
    if (Number(count.value) > maxPax) count.value = String(maxPax);
  } else {
    count.value = '0';
  }
}

// ─── WhatsApp Confirmation Dispatcher ─────────────────────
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
    const maxAttendees = Number(form.dataset.maxAttendees) || 1;
    let count = status === 'attending' ? Number($('attendeeCount').value) : 0;
    const guestMessage = $('guestMessage').value;

    if (!form.dataset.guestId || !form.dataset.token) {
      notice.textContent = 'This personalized invitation link could not be verified.';
      return;
    }

    // ★ Strict Submit Validation: Pax ගණන ඉක්මවා යැවීම වැළැක්වීම ★
    if (status === 'attending') {
      if (!Number.isInteger(count) || count < 1 || count > maxAttendees) {
        notice.textContent = `කරුණාකර 1 සහ ${maxAttendees} අතර අගයක් ඇතුළත් කරන්න. (Allowed: 1 - ${maxAttendees})`;
        $('attendeeCount').value = String(maxAttendees);
        return;
      }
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
    bgMusic.volume = 0.55;
    bgMusic.play().catch(() => {});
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
   BUTTERFLY SYSTEM (Reduced to 2 Butterflies)
========================================================= */
function initButterflySystem() {
  const container = $('butterflyContainer');
  if (!container) return;
  container.innerHTML = '';

  // පියාසර කරන සමනලුන් ගණන 2කට සීමා කර ඇත
  for (let i = 0; i < 2; i++) {
    createButterfly(container);
  }
}

function createButterfly(container) {
  const butterfly = document.createElement('div');
  butterfly.className = 'butterfly';

  const palettes = [
    { fill1: 'rgba(245, 57, 85, 0.85)', fill2: 'rgba(236, 91, 125, 0.7)', stroke: '#f4a7b9' },
    { fill1: 'rgba(10, 173, 227, 0.85)', fill2: 'rgba(176, 224, 230, 0.70)', stroke: '#89cff0' },
  ];

  const palette = palettes[Math.floor(Math.random() * palettes.length)];

  butterfly.innerHTML = `
    <svg viewBox="0 0 100 100" width="100%" height="100%">
      <g class="bfly-wing-l">
        <path d="M50,50 C20,30 10,10 5,40 C0,70 30,80 50,50 Z" fill="${palette.fill1}" stroke="${palette.stroke}" stroke-width="1.5"/>
        <path d="M50,50 C30,60 20,80 25,95 C30,110 45,90 50,50 Z" fill="${palette.fill2}" stroke="${palette.stroke}" stroke-width="1"/>
      </g>
      <g class="bfly-wing-r">
        <path d="M50,50 C80,30 90,10 95,40 C100,70 70,80 50,50 Z" fill="${palette.fill1}" stroke="${palette.stroke}" stroke-width="1.5"/>
        <path d="M50,50 C70,60 80,80 75,95 C70,110 55,90 50,50 Z" fill="${palette.fill2}" stroke="${palette.stroke}" stroke-width="1"/>
      </g>
      <path d="M48,30 C48,20 45,15 42,10 M52,30 C52,20 55,15 58,10" stroke="${palette.stroke}" stroke-width="1.5" fill="none" stroke-linecap="round"/>
      <ellipse cx="50" cy="50" rx="3" ry="15" fill="#333"/>
    </svg>
  `;

  const startY = Math.random() * 80 + 10;
  const duration = Math.random() * 10 + 18;
  const delay = Math.random() * 5;
  const size = Math.random() * 12 + 22;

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
const SPARKLE_COUNT = 45;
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
    r: Math.random() * 1.5 + 0.4,
    alpha: Math.random(),
    alphaDir: Math.random() > 0.5 ? 1 : -1,
    speed: Math.random() * 0.012 + 0.005,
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
    sparkCtx.shadowBlur = 4;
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
const prevValues = { days: null, hours: null, minutes: null, seconds: null };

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
      bgMusic.play().catch(() => {});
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
let confettiCtx, confettiParticles = [], confettiRunning = false;

function initConfetti() {
  if (!confettiCanvas) return;
  confettiCtx = confettiCanvas.getContext('2d');
  resizeConfetti();
}

function resizeConfetti() {
  if (!confettiCanvas) return;
  const parent = confettiCanvas.parentElement;
  confettiCanvas.width = parent ? parent.offsetWidth : window.innerWidth;
  confettiCanvas.height = parent ? parent.offsetHeight : window.innerHeight;
}

function startConfetti() {
  if (!confettiCtx || confettiRunning) return;
  confettiRunning = true;
  resizeConfetti();

  const colors = ['#c9a84c', '#e4c064', '#f5d98b', '#fff', '#b8860b', '#ffd700'];

  for (let i = 0; i < 60; i++) {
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
  confettiCtx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);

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
function shareInvitation() {
  const url = window.location.origin;
  const shareText = 
`💍 *Vishwa & Eshika's Wedding* ✨

We warmly invite you to celebrate our special day with us!
📅 *28th January 2027*

View Invitation:
👉 ${url}`;

  if (navigator.share) {
    navigator.share({
      title: 'Vishwa & Eshika Wedding Invitation',
      text: shareText,
    }).catch(() => {});
  } else {
    const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
    window.open(whatsappUrl, '_blank');
  }
}

/* =========================================================
   RESIZE HANDLER
========================================================= */
function onResize() {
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