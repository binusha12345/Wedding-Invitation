'use strict';

const ADMIN_TOKEN_KEY = 'wedding-rsvp-admin-token';
const $ = (id) => document.getElementById(id);

function setNotice(message) {
  const el = $('adminNotice');
  if (el) el.textContent = message;
}

// =========================================================
// WHATSAPP INVITATION MESSAGE FORMATTER
// =========================================================
function formatWhatsAppInviteMessage(linkUrl) {
  return `✨You Are Cordially Invited✨
With joyful hearts, we invite you to share in our happiness at the wedding celebration of
❤️ Vishwa  & Eshika ❤️
📅 Date: Thursday, 28th January 2027
Your presence and blessings mean the world to us. 💐
Access Your Digital Invitation & RSVP:
${linkUrl}
Vishwa - 076 8467015`;
}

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
  if (!response.ok) {
    throw new Error(result.message || 'The dashboard request failed.');
  }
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
    if (thead) {
      thead.innerHTML = '<tr><th>Guest</th><th>Max</th><th>Status</th><th>Count</th><th>Message</th><th>Submitted</th><th>Actions</th></tr>';
    }
  }
  tbody.replaceChildren();

  for (const g of guests) {
    const row = document.createElement('tr');

    const tdGuest = document.createElement('td');
    const strong = document.createElement('strong');
    strong.textContent = g.guestName || g.name || g.guest_name || '-';
    tdGuest.append(strong);
    const sub = document.createElement('div');
    sub.style.cssText = 'font-size:11px;opacity:.65;';
    const gid = g.guestId || g.id || g.guest_id || '';
    const grp = g.groupName || g.group_name || '';
    const dispName = g.guestName || g.name || '';
    sub.textContent = gid + (grp && grp !== dispName ? ' • ' + grp : '');
    tdGuest.append(sub);

    const tdMax = document.createElement('td');
    tdMax.textContent = String(g.maxAttendees ?? g.max_attendees ?? 1);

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

    // Actions Column (Copy Link & Copy WhatsApp Invite)
    const tdLink = document.createElement('td');
    tdLink.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;';

    const guestLink = g.url || g.link || g.invitationUrl || '';

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'admin-retry';
    copyBtn.textContent = 'Link';
    copyBtn.dataset.link = guestLink;
    copyBtn.title = 'Copy Plain Link';

    const waBtn = document.createElement('button');
    waBtn.type = 'button';
    waBtn.className = 'admin-retry';
    waBtn.textContent = 'WhatsApp';
    waBtn.dataset.wa = guestLink;
    waBtn.title = 'Copy Formatted WhatsApp Message';

    tdLink.append(copyBtn, waBtn);

    row.append(tdGuest, tdMax, tdStatus, tdCount, tdMsg, tdSub, tdLink);
    tbody.append(row);
  }
  $('adminDashboard').classList.remove('hidden');
}

async function refreshDashboard() {
  try {
    const data = await adminRequest('/api/admin');
    renderDashboard(data);
    setNotice('Dashboard updated.');
  } catch (error) {
    setNotice(error.message);
    if (String(error.message).toLowerCase().includes('unauthor')) {
      $('adminDashboard').classList.add('hidden');
    }
  }
}

async function showInvitationLinks() {
  const output = $('invitationLinks');
  output.replaceChildren();
  try {
    const result = await adminRequest('/api/admin?action=links');
    const links = result.links || result.guests || [];
    for (const guest of links) {
      const wrap = document.createElement('div');
      wrap.style.cssText = 'margin-bottom:12px;padding:10px;border:1px solid #ddd;border-radius:8px;background:#fff;';
      const title = document.createElement('div');
      const gname = guest.guestName || guest.name || '-';
      title.innerHTML = `<strong>${gname}</strong> (Max: ${guest.maxAttendees || 1})`;

      const input = document.createElement('input');
      input.value = guest.url || guest.link || '';
      input.readOnly = true;
      input.style.cssText = 'width:100%;margin:6px 0;padding:6px;font-size:12px;';
      input.onclick = () => input.select();

      const btnRow = document.createElement('div');
      btnRow.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;';

      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'admin-retry';
      copyBtn.textContent = 'Copy Link';
      copyBtn.onclick = async () => {
        await navigator.clipboard.writeText(input.value);
        setNotice('Link copied: ' + gname);
      };

      const waBtn = document.createElement('button');
      waBtn.type = 'button';
      waBtn.className = 'admin-retry';
      waBtn.textContent = 'Copy WhatsApp Invite';
      waBtn.onclick = async () => {
        // ඔබ ඉල්ලූ නිශ්චිත WhatsApp Message Format එක
        const msg = formatWhatsAppInviteMessage(input.value);
        await navigator.clipboard.writeText(msg);
        setNotice('✨ WhatsApp invitation message copied for: ' + gname);
      };

      btnRow.append(copyBtn, waBtn);
      wrap.append(title, input, btnRow);
      output.append(wrap);
    }
    setNotice(`Generated ${links.length} personalized invitation links. Share each privately.`);
  } catch (error) {
    setNotice(error.message);
  }
}

function parsePastedSheet(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (character === '"') {
      if (quoted && text[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else {
        quoted = !quoted;
      }
    } else if (character === '\t' && !quoted) {
      row.push(cell);
      cell = '';
    } else if ((character === '\n' || character === '\r') && !quoted) {
      if (character === '\r' && text[index + 1] === '\n') index += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += character;
    }
  }
  row.push(cell);
  if (row.some((value) => value.trim())) rows.push(row);
  const normalize = (value) => value.trim().toLowerCase().replace(/\s+/g, ' ');
  const headerIndex = rows.findIndex((values) => {
    const headers = values.map(normalize);
    return headers.some((value) => value === 'name') &&
      headers.some((value) => value.includes('name on the invitation card')) &&
      headers.some((value) => value.includes('invitation card')) &&
      headers.some((value) => value.includes('pax'));
  });
  if (headerIndex < 0) {
    throw new Error('Could not find the Sheet2 column headings. Paste the complete tab, including its headings.');
  }
  const headers = rows[headerIndex].map(normalize);
  const sourceNameIndex = headers.findIndex((value) => value === 'name');
  const labelIndex = headers.findIndex((value) => value.includes('name on the invitation card'));
  const methodIndex = headers.findIndex((value) => value.includes('invitation card') && !value.includes('name on the invitation card'));
  const paxIndex = headers.findIndex((value) => value.includes('pax'));
  return rows.slice(headerIndex + 1).map((values, index) => {
    const pax = Number.parseInt((values[paxIndex] || '').trim(), 10);
    return {
      sourceRow: headerIndex + index + 2,
      sourceName: values[sourceNameIndex] || '',
      invitationLabel: values[labelIndex] || '',
      deliveryMethod: values[methodIndex] || '',
      maxAttendees: Number.isInteger(pax) && pax > 0 ? pax : 1,
    };
  });
}

$('adminImportGuests').addEventListener('click', async (event) => {
  const button = event.currentTarget;
  button.disabled = true;
  setNotice('Checking Sheet2 rows...');
  try {
    const rows = parsePastedSheet($('guestSheetPaste').value);
    const result = await adminRequest('/api/admin', {
      method: 'POST',
      body: JSON.stringify({ action: 'import-online', rows }),
    });
    const imp = result.imported ?? result.importedCount ?? 0;
    const upd = result.updated ?? result.updatedCount ?? 0;
    const skp = result.skipped ?? 0;
    setNotice(`Imported ${imp} new online guests; updated ${upd}; skipped ${skp} non-online rows. Generate invitation links when ready.`);
    await refreshDashboard();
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

$('adminLogout').addEventListener('click', () => {
  sessionStorage.removeItem(ADMIN_TOKEN_KEY);
  $('adminToken').value = '';
  $('adminDashboard').classList.add('hidden');
  $('invitationLinks').replaceChildren();
  setNotice('Dashboard locked.');
});

// Copy plain link or formatted WhatsApp message from dashboard table
$('adminRsvpRows').addEventListener('click', async (event) => {
  const linkBtn = event.target.closest('[data-link]');
  const waBtn = event.target.closest('[data-wa]');

  // Plain Link Copy
  if (linkBtn && linkBtn.dataset.link) {
    try {
      await navigator.clipboard.writeText(linkBtn.dataset.link);
      setNotice('Invitation link copied!');
    } catch {
      setNotice('Could not copy link. Please copy manually.');
    }
    return;
  }

  // Formatted WhatsApp Message Copy
  if (waBtn && waBtn.dataset.wa) {
    try {
      const formattedMsg = formatWhatsAppInviteMessage(waBtn.dataset.wa);
      await navigator.clipboard.writeText(formattedMsg);
      setNotice('✨ WhatsApp invitation message copied!');
    } catch {
      setNotice('Could not copy WhatsApp message. Please copy manually.');
    }
    return;
  }
});

const savedToken = sessionStorage.getItem(ADMIN_TOKEN_KEY);
if (savedToken) {
  $('adminToken').value = savedToken;
  refreshDashboard();
}