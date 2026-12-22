'use strict';

const ADMIN_TOKEN_KEY = 'wedding-rsvp-admin-token';
const SITE_URL = 'https://vishwaishika.netlify.app/';
const $ = (id) => document.getElementById(id);

/* Pool = API එකේ තියෙන සියලුම links
   ACTIVE = අන්තිම import එකේ online ගණනටම සමාන, පේළි අනුපිළිවෙළටම තියෙන set එක */
let ALL_LINKS = [];
let ACTIVE_LINKS = [];
let NEW_PREVIEW = [];
let LAST_IMPORT = null;
let EXPECTED = 0;
let SCOPE = 'imported';          // 'imported' | 'all'
let TOOLBAR_READY = false;

function setNotice(message) {
  const el = $('adminNotice');
  if (el) el.textContent = message;
}
const delay = (ms) => new Promise((r) => setTimeout(r, ms));

/* =========================================================
   HELPERS
========================================================= */
function normalizeName(v) {
  return String(v ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
}
function normalizePhone(raw) {
  const digits = String(raw ?? '').replace(/[^0-9]/g, '');
  if (!digits) return '';
  if (digits.startsWith('0') && digits.length === 10) return '94' + digits.slice(1);
  return digits;
}
function linkFromRow(r) {
  if (r.url || r.link || r.invitationUrl) return r.url || r.link || r.invitationUrl;
  const id = r.guestId || r.id || r.guest_id || r.idValue || '';
  const token = r.token || r.guestToken || r.guest_token || '';
  if (id && token) {
    return `${SITE_URL}?id=${encodeURIComponent(id)}&token=${encodeURIComponent(token)}`;
  }
  return '';
}
function getGuestId(g)   { return g.guestId || g.id || g.guest_id || ''; }
function getGuestName(g) { return g.guestName || g.name || g.guest_name || g.invitationLabel || g.cardName || '-'; }
function getGuestLink(g) { return g.url || g.link || g.invitationUrl || linkFromRow(g); }
function getGuestMax(g)  { return g.maxAttendees ?? g.max_attendees ?? g['no.pax'] ?? g.pax ?? 1; }
function getGuestPhone(g) {
  return normalizePhone(g._phone || g.phone || g.guestPhone || g.guest_phone ||
                        g.whatsapp || g.mobile || g.contact || '');
}
function getInvitationLabel(g) {
  return g.invitationLabel || g.cardName || g.groupName || g.group_name || getGuestName(g);
}

/* =========================================================
   ඔබ සම්මත කරපු WELL-SPACED WHATSAPP MESSAGE
========================================================= */
function formatWhatsAppInviteMessage(linkUrl) {
  return `✨You Are Cordially Invited✨

With joyful hearts, we invite you to share in our happiness at the wedding celebration of

❤️ Vishwa & Eshika ❤️

📅 Date: Thursday, 28th January 2027
Your presence and blessings mean the world to us. 💐

Access Your Digital Invitation & RSVP:
${linkUrl}

Vishwa - 076 8467015`;
}

// සාමාන්‍ය link එකම WhatsApp-ready wa.me link එකක් බවට පත් කරයි
function buildWhatsAppShareUrl(linkUrl, phone = '') {
  return `https://wa.me/${phone || ''}?text=${encodeURIComponent(formatWhatsAppInviteMessage(linkUrl))}`;
}
function getWhatsAppShareUrl(g) {
  return buildWhatsAppShareUrl(g._link || getGuestLink(g), getGuestPhone(g));
}

/* =========================================================
   BULK TEXT
========================================================= */
function formatBulkMessages(list) {
  if (!list.length) return '';
  return list
    .map((g, i) => `${i + 1}. ${g._name}\n\n${formatWhatsAppInviteMessage(g._link)}`)
    .join('\n\n────────────────\n\n');
}
function formatBulkWaLinks(list) {
  return list.map((g, i) => `${i + 1}. ${g._name} → ${getWhatsAppShareUrl(g)}`).join('\n\n');
}
function formatBulkPlainLinks(list) {
  return list.map((g, i) => `${i + 1}. ${g._name} → ${g._link}`).join('\n');
}

async function copyText(text, okMsg) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.cssText = 'position:fixed;opacity:0;';
      document.body.append(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setNotice(okMsg);
  } catch {
    setNotice('Could not copy. Please copy manually.');
  }
}

function makeBtn(text, onClick, title = '', id = '') {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'admin-retry';
  b.textContent = text;
  if (id) b.id = id;
  if (title) b.title = title;
  if (onClick) b.onclick = onClick;
  return b;
}
function datasetBtn(text, data, title = '') {
  const b = makeBtn(text, null, title);
  Object.entries(data).forEach(([k, v]) => { b.dataset[k] = String(v ?? ''); });
  return b;
}
function openShare(g) {
  window.open(getWhatsAppShareUrl(g), '_blank', 'noopener,noreferrer');
}

/* ★ ONE-CLICK: සියලු links එක WhatsApp compose එකකට ★ */
function shareAllToWhatsApp() {
  const list = scopeLinks();
  if (!list.length) { setNotice('No links to share yet.'); return; }

  const text = formatBulkMessages(list);
  const url = 'https://wa.me/?text=' + encodeURIComponent(text);

  // wa.me URL එක දිග වැඩි වුණොත් (ගොඩක් guests) → Copy + WhatsApp open (එක click එකමයි)
  if (url.length > 6000) {
    copyText(text, 'සියලු පණිවිඩ Copy උණා ✓');
    window.open('https://wa.me/', '_blank', 'noopener,noreferrer');
    setNotice(`✅ ${list.length} පණිවිඩ Copy කරලා WhatsApp open කළා — එතන Paste කරන්න.`);
    return;
  }

  window.open(url, '_blank', 'noopener,noreferrer');
  setNotice(`✅ ${list.length} / ${EXPECTED || list.length} links එක click එකකින් WhatsApp එකට ගියා.`);
}

/* =========================================================
   API
========================================================= */
async function adminRequest(url, options = {}) {
  const token = sessionStorage.getItem(ADMIN_TOKEN_KEY);
  const response = await fetch(url, {
    ...options,
    headers: {
      accept: 'application/json',
      ...(options.body ? { 'content-type': 'application/json' } : {}),
      authorization: `Bearer ${token || ''}`,
      'x-admin-token': token || '',
      ...options.headers,
    },
    cache: 'no-store',
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.message || 'The dashboard request failed.');
  return result;
}

function addStat(container, label, value) {
  const card = document.createElement('div');
  card.className = 'admin-stat';
  const name = document.createElement('span');
  name.className = 'admin-stat-label';
  name.textContent = label;
  const count = document.createElement('strong');
  count.className = 'admin-stat-value';
  count.textContent = String(value);
  card.append(name, count);
  container.append(card);
}

function renderDashboard(data) {
  const summary = $('adminSummary');
  summary.replaceChildren();

  const s = data.summary || data.stats || {};
  const guests = data.guests || data.links || [];
  addStat(summary, 'Total Guests', s.totalGuests ?? guests.length);
  addStat(summary, 'Attending', s.attendingCount ?? 0);
  addStat(summary, 'Not Attending', s.notAttendingCount ?? 0);
  addStat(summary, 'Pending', s.pendingCount ?? 0);
  addStat(summary, 'Total Attendees', s.totalAttendees ?? 0);

  const tbody = $('adminRsvpRows');
  const table = tbody ? tbody.closest('table') : null;
  if (table) {
    const thead = table.querySelector('thead');
    if (thead) thead.innerHTML = '<tr><th>Guest</th><th>Max</th><th>Status</th><th>Count</th><th>Message</th><th>Submitted</th><th>Actions</th></tr>';
  }
  tbody.replaceChildren();

  for (const g of guests) {
    const row = document.createElement('tr');
    const dispName = g.guestName || g.name || '-';
    const gid = getGuestId(g);
    const grp = g.groupName || g.group_name || '';
    row.dataset.name = normalizeName(dispName + ' ' + grp + ' ' + gid);

    const tdGuest = document.createElement('td');
    const strong = document.createElement('strong');
    strong.textContent = dispName;
    tdGuest.append(strong);
    const sub = document.createElement('div');
    sub.style.cssText = 'font-size:11px;opacity:.65;';
    sub.textContent = gid + (grp && grp !== dispName ? ' • ' + grp : '');
    tdGuest.append(sub);

    const tdMax = document.createElement('td');
    tdMax.textContent = String(getGuestMax(g));

    const tdStatus = document.createElement('td');
    const badge = document.createElement('span');
    const statusText = g.status || g.rsvp_status || 'Pending';
    badge.className = 'admin-status';
    badge.dataset.status = statusText;
    badge.textContent = statusText;
    tdStatus.append(badge);

    const tdCount = document.createElement('td');
    const c = g.attendeeCount ?? g.attendee_count ?? 0;
    tdCount.textContent = statusText === 'Pending' ? '-' : String(c);

    const tdMsg = document.createElement('td');
    tdMsg.textContent = g.message || g.guest_message || '-';
    tdMsg.style.cssText = 'max-width:220px;word-break:break-word;font-size:13px;';

    const tdSub = document.createElement('td');
    const subAt = g.submittedAt || g.submitted_at || '';
    tdSub.textContent = subAt ? new Date(subAt).toLocaleString() : '-';
    tdSub.style.fontSize = '12px';

    const tdLink = document.createElement('td');
    tdLink.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;';
    const guestLink = getGuestLink(g);
    tdLink.append(datasetBtn('Link', { link: guestLink }, 'Copy plain link'));
    if (guestLink) {
      const phone = getGuestPhone(g);
      tdLink.append(
        datasetBtn('WhatsApp', { wa: guestLink }, 'Copy formatted message'),
        datasetBtn('WA Link', { walink: guestLink, phone }, 'Copy wa.me link'),
        datasetBtn('Share', { share: guestLink, phone }, 'Open WhatsApp')
      );
    }
    row.append(tdGuest, tdMax, tdStatus, tdCount, tdMsg, tdSub, tdLink);
    tbody.append(row);
  }
  $('adminDashboard').classList.remove('hidden');
  applySearch();
}

async function refreshDashboard() {
  try {
    const data = await adminRequest('/api/admin');
    renderDashboard(data);
  } catch (error) {
    setNotice(error.message);
    if (String(error.message).toLowerCase().includes('unauthor')) {
      $('adminDashboard').classList.add('hidden');
    }
  }
}

/* =========================================================
   LINKS NORMALISE + EXACT-COUNT MATCHING (Sheet order එකේම)
========================================================= */
function normaliseLinks(list) {
  return (list || []).map((g) => ({
    ...g,
    _id: getGuestId(g),
    _name: getGuestName(g),
    _label: getInvitationLabel(g),
    _link: getGuestLink(g),
    _max: getGuestMax(g),
    _phone: getGuestPhone(g),
    _row: g.sourceRow || g._row || '',
    _key: normalizeName(getGuestName(g)),
    _labelKey: normalizeName(getInvitationLabel(g)),
    _idKey: normalizeName(getGuestId(g)),
  }));
}

async function loadAllLinks() {
  const result = await adminRequest('/api/admin?action=links');
  ALL_LINKS = normaliseLinks(result.links || result.guests || []);
  return ALL_LINKS;
}

function matchRowsToLinks(rows, pool, limit) {
  const used = new Set();
  const out = [];
  for (const r of rows) {
    if (out.length >= limit) break;
    const keys = [r.id, r.sourceName, r.invitationLabel].map(normalizeName).filter(Boolean);
    const free = (g) => !used.has(g._id || g._link);

    // 1) exact match මුලින්
    let hit = pool.find(g => free(g) && keys.some(k =>
      g._key === k || g._labelKey === k || g._idKey === k));
    // 2) ඊට පස්සේ partial (උදා: "Kasun" → "Kasun Perera")
    if (!hit) hit = pool.find(g => free(g) && keys.some(k =>
      k.length > 2 && (g._key.includes(k) || g._labelKey.includes(k))));

    if (hit) {
      used.add(hit._id || hit._link);
      out.push({
        ...hit,
        _row: r.sourceRow,
        _sheetName: r.sourceName || hit._name,
        _phone: hit._phone || normalizePhone(r.phone),
      });
    }
  }
  return out;
}

async function resolveImportedLinks(rows, result, expected) {
  // 1) Backend එක මේ import එකේම links/rows ආපසු දුන්නොත් → ඒකම ගන්නවා
  const direct = result.links || result.importedRows || result.rows || result.guests;
  if (Array.isArray(direct) && direct.length) {
    return normaliseLinks(direct).slice(0, expected).map((g, i) => ({
      ...g,
      _row: rows[i] ? rows[i].sourceRow : g._row,
      _sheetName: rows[i] ? rows[i].sourceName : g._name,
    }));
  }

  // 2) නැත්නම් links API එක අරගෙන Sheet පිළිවෙළට match (token පරක්කු වුණොත් 3× retry)
  let pool = [];
  let matched = [];
  for (let attempt = 0; attempt < 3; attempt += 1) {
    pool = await loadAllLinks();
    matched = matchRowsToLinks(rows, pool, expected);
    if (matched.length >= expected) return matched.slice(0, expected);
    await delay(300);
  }
  return matched; // අඩු නම් අපි පැහැදිලිව ⚠️ පෙන්වනවා
}

/* =========================================================
   SEARCH + SCOPE
========================================================= */
function scopeLinks() {
  return SCOPE === 'imported' ? ACTIVE_LINKS : ALL_LINKS;
}
function currentFiltered() {
  const el = $('linkSearch');
  const q = normalizeName(el ? el.value : '');
  const base = scopeLinks();
  if (!q) return base;
  return base.filter(g =>
    g._key.includes(q) || g._labelKey.includes(q) || g._idKey.includes(q));
}

function applySearch() {
  const list = currentFiltered();
  renderLinksList(list);

  const q = normalizeName(($('linkSearch') || {}).value || '');
  const count = $('linkSearchCount');
  if (count) count.textContent = `${list.length} / ${scopeLinks().length} links` +
    (SCOPE === 'imported' && EXPECTED ? `  •  Import = ${EXPECTED}` : '');

  const scopeBtn = $('scopeBtn');
  if (scopeBtn) {
    scopeBtn.textContent = SCOPE === 'imported'
      ? `🔁 Scope: Imported (${ACTIVE_LINKS.length})`
      : `🔁 Scope: All (${ALL_LINKS.length})`;
  }

  document.querySelectorAll('#adminRsvpRows tr').forEach((tr) => {
    tr.style.display = (!q || (tr.dataset.name || '').includes(q)) ? '' : 'none';
  });
}

/* =========================================================
   TOOLBAR / LIST / PREVIEW
========================================================= */
function renderLinksToolbar() {
  const bar = $('linksToolbar');
  const bulk = $('bulkButtons');
  if (!bar || !bulk) return;
  bar.classList.remove('hidden');
  if (TOOLBAR_READY) return;
  TOOLBAR_READY = true;

  bulk.append(
    makeBtn('🚀 Share ALL to WhatsApp (1-click)', shareAllToWhatsApp,
      'එක compose එකක සියලු පණිවිඩ + එක එක්කෙනාගේම link'),
    makeBtn('📋 Copy ALL WhatsApp Messages',
      () => copyText(formatBulkMessages(scopeLinks()), 'සියලු පණිවිඩ Copy උණා ✓')),
    makeBtn('🔗 Copy ALL WA Links',
      () => copyText(formatBulkWaLinks(scopeLinks()), 'සියලු wa.me links Copy උණා ✓')),
    makeBtn('🔗 Copy ALL Plain Links',
      () => copyText(formatBulkPlainLinks(scopeLinks()), 'සියලු සාමාන්‍ය links Copy උණා ✓')),
    makeBtn('🔄 Sync Count', syncImportedCount, 'ගණන නැවත import ගණනටම ගේන්න'),
    makeBtn('', () => {
      SCOPE = SCOPE === 'imported' ? 'all' : 'imported';
      applySearch();
    }, 'Imported ↔ All guests', 'scopeBtn')
  );
}

function renderLinksList(list) {
  const output = $('invitationLinks');
  if (!output) return;
  output.replaceChildren();

  if (!list.length) {
    const p = document.createElement('p');
    p.textContent = scopeLinks().length ? 'No guest matches this search.' : 'No links generated yet.';
    p.style.cssText = 'font-size:13px;opacity:.7;';
    output.append(p);
    return;
  }

  for (const guest of list) {
    const wrap = document.createElement('div');
    wrap.style.cssText = 'margin-bottom:12px;padding:10px;border:1px solid #ddd;border-radius:8px;background:#fff;';

    const title = document.createElement('div');
    const strong = document.createElement('strong');
    strong.textContent = guest._name;
    title.append(strong, document.createTextNode(` (Max: ${guest._max}) • ${guest._label}`));

    const input = document.createElement('input');
    input.value = guest._link;
    input.readOnly = true;
    input.style.cssText = 'width:100%;margin:6px 0;padding:6px;font-size:12px;';
    input.onclick = () => input.select();

    const btnRow = document.createElement('div');
    btnRow.className = 'admin-preview-actions';
    btnRow.append(
      makeBtn('Copy Link', () => copyText(input.value, 'Link copied: ' + guest._name)),
      makeBtn('Copy WhatsApp Invite',
        () => copyText(formatWhatsAppInviteMessage(input.value), '✨ Copied for: ' + guest._name)),
      makeBtn('WA Link',
        () => copyText(getWhatsAppShareUrl(guest), 'WA link copied: ' + guest._name)),
      makeBtn('Share ↗', () => openShare(guest))
    );
    wrap.append(title, input, btnRow);
    output.append(wrap);
  }
}

function renderImportPreview() {
  const box = $('importPreview');
  if (!box) return;
  box.replaceChildren();
  if (!NEW_PREVIEW.length) { box.classList.add('hidden'); return; }
  box.classList.remove('hidden');

  const ok = NEW_PREVIEW.length === EXPECTED;
  const head = document.createElement('div');
  head.className = 'admin-preview-head';
  const h = document.createElement('strong');
  h.textContent = `🆕 Import → Links: ${NEW_PREVIEW.length} / ${EXPECTED} ${ok ? '✅ equal' : '⚠️ Sync Count ඔබන්න'}`;
  const actions = document.createElement('div');
  actions.className = 'admin-preview-actions';
  actions.append(
    makeBtn('🚀 Share ALL to WhatsApp', shareAllToWhatsApp),
    makeBtn('📋 Copy ALL New Messages',
      () => copyText(formatBulkMessages(NEW_PREVIEW), 'අලුත් සියලු පණිවිඩ Copy උණා ✓')),
    makeBtn('🔄 Sync Count', syncImportedCount)
  );
  head.append(h, actions);

  const table = document.createElement('table');
  table.className = 'admin-preview-table';
  table.innerHTML = '<thead><tr><th>Row</th><th>Sheet Name</th><th>Invitation Name</th><th>Pax</th><th>Phone</th><th>WhatsApp Preview</th><th>Actions</th></tr></thead>';
  const tb = document.createElement('tbody');

  for (const g of NEW_PREVIEW) {
    const tr = document.createElement('tr');
    const td = (text, css = '') => {
      const c = document.createElement('td');
      c.textContent = text;
      if (css) c.style.cssText = css;
      return c;
    };
    const msg = formatWhatsAppInviteMessage(g._link);
    const preview = msg.split('\n').slice(0, 3).join('\n') + `\n…\n${g._link}`;

    const tdAct = document.createElement('td');
    const act = document.createElement('div');
    act.className = 'admin-preview-actions';
    act.append(
      makeBtn('Share ↗', () => openShare(g)),
      makeBtn('Copy Invite', () => copyText(msg, 'Copied for: ' + g._name)),
      makeBtn('WA Link', () => copyText(getWhatsAppShareUrl(g), 'WA link copied: ' + g._name)),
      makeBtn('Copy Link', () => copyText(g._link, 'Link copied: ' + g._name))
    );
    tdAct.append(act);

    tr.append(
      td(String(g._row || '-')),
      td(g._sheetName || '-'),
      td(g._label || g._name),
      td(String(g._max)),
      td(g._phone || '—'),
      td(preview, 'wa-preview-text'),
      tdAct
    );
    tb.append(tr);
  }
  table.append(tb);
  box.append(head, table);
}

/* =========================================================
   ★ SEQUENCE: Import → Generate exact count → Search → Share
========================================================= */
async function syncImportedCount() {
  if (LAST_IMPORT) {
    ACTIVE_LINKS = await resolveImportedLinks(LAST_IMPORT.rows, LAST_IMPORT.result, EXPECTED);
  } else {
    await loadAllLinks();
    ACTIVE_LINKS = ALL_LINKS;
    EXPECTED = ALL_LINKS.length;
  }
  NEW_PREVIEW = ACTIVE_LINKS;
  SCOPE = 'imported';
  renderLinksToolbar();
  applySearch();
  renderImportPreview();

  const ok = ACTIVE_LINKS.length === EXPECTED;
  setNotice(ok
    ? `✅ Import ${EXPECTED} = Links ${ACTIVE_LINKS.length}. Search කරන්න හෝ 🚀 එක click එකෙන් WhatsApp එකට යවන්න.`
    : `⚠️ Links ${ACTIVE_LINKS.length} / ${EXPECTED}. Backend token එක තව හැදෙනවා — 🔄 Sync Count ඔබන්න.`);
  return ok;
}

// "Generate Invitation Links" බටන් එක දැන් මේ sequence එකම නැවත ක්‍රියාත්මක කරනවා
async function showInvitationLinks() {
  try { await syncImportedCount(); }
  catch (error) { setNotice(error.message); }
}

/* =========================================================
   SHEET PASTE PARSER (id / token / phone optional)
========================================================= */
function parsePastedSheet(text) {
  const rows = [];
  let row = [], cell = '', quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (character === '"') {
      if (quoted && text[index + 1] === '"') { cell += '"'; index += 1; }
      else quoted = !quoted;
    } else if (character === '\t' && !quoted) {
      row.push(cell); cell = '';
    } else if ((character === '\n' || character === '\r') && !quoted) {
      if (character === '\r' && text[index + 1] === '\n') index += 1;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += character;
  }
  row.push(cell);
  if (row.some((v) => v.trim())) rows.push(row);

  const normalize = (v) => v.trim().toLowerCase().replace(/\s+/g, ' ');
  const headerIndex = rows.findIndex((values) => {
    const h = values.map(normalize);
    return h.some(v => v === 'name') &&
      h.some(v => v.includes('name on the invitation card')) &&
      h.some(v => v.includes('invitation card')) &&
      h.some(v => v.includes('pax'));
  });
  if (headerIndex < 0) throw new Error('Could not find the Sheet2 column headings. Paste the complete tab, including its headings.');

  const headers = rows[headerIndex].map(normalize);
  const sourceNameIndex = headers.findIndex(v => v === 'name');
  const labelIndex = headers.findIndex(v => v.includes('name on the invitation card'));
  const methodIndex = headers.findIndex(v => v.includes('invitation card') && !v.includes('name on the invitation card'));
  const paxIndex = headers.findIndex(v => v.includes('pax'));
  const phoneIndex = headers.findIndex(v => v.includes('phone') || v.includes('whatsapp') || v.includes('contact') || v.includes('mobile'));
  const idIndex = headers.findIndex(v => v === 'id' || v.includes('guest id'));
  const tokenIndex = headers.findIndex(v => v.includes('token'));

  return rows.slice(headerIndex + 1).map((values, index) => {
    const pax = Number.parseInt((values[paxIndex] || '').trim(), 10);
    return {
      sourceRow: headerIndex + index + 2,
      sourceName: values[sourceNameIndex] || '',
      invitationLabel: values[labelIndex] || '',
      deliveryMethod: values[methodIndex] || '',
      maxAttendees: Number.isInteger(pax) && pax > 0 ? pax : 1,
      phone: phoneIndex >= 0 ? (values[phoneIndex] || '').trim() : '',
      id: idIndex >= 0 ? (values[idIndex] || '').trim() : '',
      token: tokenIndex >= 0 ? (values[tokenIndex] || '').trim() : '',
    };
  });
}

/* =========================================================
   EVENTS
========================================================= */
$('adminImportGuests').addEventListener('click', async (event) => {
  const button = event.currentTarget;
  button.disabled = true;
  setNotice('1/3 Checking Sheet2 rows...');
  try {
    const rows = parsePastedSheet($('guestSheetPaste').value);
    const result = await adminRequest('/api/admin', {
      method: 'POST',
      body: JSON.stringify({ action: 'import-online', rows }),
    });

    const imp = result.imported ?? result.importedCount ?? 0;
    const upd = result.updated ?? result.updatedCount ?? 0;
    const skp = result.skipped ?? 0;
    // Online guests ගණන = අලුත් + යාවත්කාලීන  (= rows - skipped)
    EXPECTED = Math.max(0, Math.min(rows.length, (imp + upd) || (rows.length - skp)));
    LAST_IMPORT = { rows, result };

    setNotice(`2/3 Imported ${imp}, updated ${upd} → generating exactly ${EXPECTED} links...`);
    await refreshDashboard();          // 3/3 table එක update
    await syncImportedCount();         // ගණන සමාන කරලා search + preview + share සූදානම්
    setNotice(`✅ Import ${EXPECTED} = Links ${ACTIVE_LINKS.length}. 🚀 Share ALL to WhatsApp එක click එකයි / 🔍 Search කරන්න පුළුවන්.`);
  } catch (error) {
    setNotice(error.message);
  } finally {
    button.disabled = false;
  }
});

$('adminAuthForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const token = $('adminToken').value.trim();
  if (!token) return;
  sessionStorage.setItem(ADMIN_TOKEN_KEY, token);
  await refreshDashboard();
});

$('adminRefresh').addEventListener('click', refreshDashboard);
$('adminLinks').addEventListener('click', showInvitationLinks);

const searchEl = $('linkSearch');
if (searchEl) searchEl.addEventListener('input', applySearch);

$('adminLogout').addEventListener('click', () => {
  sessionStorage.removeItem(ADMIN_TOKEN_KEY);
  $('adminToken').value = '';
  $('adminDashboard').classList.add('hidden');
  $('invitationLinks').replaceChildren();
  const box = $('importPreview');
  if (box) { box.replaceChildren(); box.classList.add('hidden'); }
  const bar = $('linksToolbar');
  if (bar) bar.classList.add('hidden');
  const bulk = $('bulkButtons');
  if (bulk) bulk.replaceChildren();
  ALL_LINKS = []; ACTIVE_LINKS = []; NEW_PREVIEW = [];
  LAST_IMPORT = null; EXPECTED = 0; SCOPE = 'imported'; TOOLBAR_READY = false;
  setNotice('Dashboard locked.');
});

// Dashboard table එකේ buttons එක delegation එකකින්
$('adminRsvpRows').addEventListener('click', async (event) => {
  const shareBtn  = event.target.closest('[data-share]');
  const waLinkBtn = event.target.closest('[data-walink]');
  const waBtn     = event.target.closest('[data-wa]');
  const linkBtn   = event.target.closest('[data-link]');

  if (shareBtn && shareBtn.dataset.share) {
    window.open(buildWhatsAppShareUrl(shareBtn.dataset.share, shareBtn.dataset.phone || ''), '_blank', 'noopener,noreferrer');
    return;
  }
  if (waLinkBtn && waLinkBtn.dataset.walink) {
    await copyText(buildWhatsAppShareUrl(waLinkBtn.dataset.walink, waLinkBtn.dataset.phone || ''), 'WhatsApp share link copied!');
    return;
  }
  if (waBtn && waBtn.dataset.wa) {
    await copyText(formatWhatsAppInviteMessage(waBtn.dataset.wa), '✨ WhatsApp invitation copied!');
    return;
  }
  if (linkBtn && linkBtn.dataset.link) {
    await copyText(linkBtn.dataset.link, 'Invitation link copied!');
  }
});

const savedToken = sessionStorage.getItem(ADMIN_TOKEN_KEY);
if (savedToken) {
  $('adminToken').value = savedToken;
  refreshDashboard();
}