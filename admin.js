'use strict';

const ADMIN_TOKEN_KEY = 'wedding-rsvp-admin-token';
const $ = (id) => document.getElementById(id);

const LATEST_NEW_IDS_KEY = 'wedding-rsvp-latest-new-ids';
let generatedGuests = [];

function getGuestLink(guest) {
  return String(
    guest.url || guest.link || guest.invitationUrl || ''
  ).trim();
}

function getGuestId(guest) {
  const id = guest.guestId || guest.id || guest.guest_id;
  if (id) return String(id);

  // Links API එක ID field එක නොඑවන්නේ නම් URL එකෙන් ID ලබාගන්න.
  try {
    return new URL(getGuestLink(guest), window.location.origin)
      .searchParams.get('id') || '';
  } catch {
    return '';
  }
}

function getInvitationName(guest) {
  return String(
    guest.invitationLabel ||
    guest.invitation_label ||
    guest.cardName ||
    guest.card_name ||
    guest.groupName ||
    guest.group_name ||
    guest.guestName ||
    guest.name ||
    guest.guest_name ||
    '-'
  ).trim();
}

function getLatestNewIds() {
  try {
    const ids = JSON.parse(sessionStorage.getItem(LATEST_NEW_IDS_KEY) || '[]');
    return new Set(Array.isArray(ids) ? ids : []);
  } catch {
    return new Set();
  }
}

function getShownGuests() {
  const search = ($('linkNameSearch')?.value || '').trim().toLowerCase();
  const onlyNew = $('newLinksOnly')?.checked || false;
  const newIds = getLatestNewIds();

  return generatedGuests.filter((guest) => {
    if (!getGuestLink(guest)) return false;
    if (onlyNew && !newIds.has(getGuestId(guest))) return false;

    const searchableNames = [
      getInvitationName(guest),
      guest.guestName,
      guest.name,
      guest.guest_name,
    ].filter(Boolean).join(' ').toLowerCase();

    return searchableNames.includes(search);
  });
}

function getWhatsAppShareUrl(guest) {
  // Phone number එක API එකෙන් ලැබේ නම් WhatsApp chat එක එම අංකයට යොමු වේ.
  // නොලැබේ නම් admin විසින් WhatsApp contact එක තෝරාගත යුතුය.
  const rawPhone =
    guest.whatsappPhone ||
    guest.whatsapp_phone ||
    guest.phoneNumber ||
    guest.phone ||
    '';

  let phone = String(rawPhone).replace(/\D/g, '');

  // ශ්‍රී ලංකාවේ 07xxxxxxxx -> 947xxxxxxxx
  if (/^0\d{9}$/.test(phone)) {
    phone = '94' + phone.slice(1);
  }

  if (!/^[1-9]\d{7,14}$/.test(phone)) {
    phone = '';
  }

  const message = formatWhatsAppInviteMessage(getGuestLink(guest));
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

async function copyAdminText(text, successMessage) {
  try {
    await navigator.clipboard.writeText(text);
    setNotice(successMessage);
  } catch {
    setNotice('Copy කිරීමට නොහැකි වුණා. Browser clipboard permission පරීක්ෂා කරන්න.');
  }
}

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

❤️ Vishwa & Eshika ❤️

📅 Date: Thursday, 28th January 2027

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

function renderInvitationLinks() {
  const output = $('invitationLinks');
  if (!output) return;

  output.replaceChildren();

  const guests = getShownGuests();

  if (!guests.length) {
    const empty = document.createElement('p');
    empty.textContent =
      'ගැළපෙන invitation links නැත. Search එක වෙනස් කරන්න, නැතහොත් "Show only guests added in the latest import" ඉවත් කරන්න.';
    output.append(empty);
    return;
  }

  for (const guest of guests) {
    const name = getInvitationName(guest);
    const link = getGuestLink(guest);

    const wrap = document.createElement('div');
    wrap.style.cssText =
      'margin-bottom:12px;padding:10px;border:1px solid #ddd;border-radius:8px;background:#fff;';

    const title = document.createElement('strong');
    title.textContent =
      `${name} (Max: ${guest.maxAttendees ?? guest.max_attendees ?? 1})`;

    const input = document.createElement('input');
    input.value = link;
    input.readOnly = true;
    input.style.cssText =
      'width:100%;box-sizing:border-box;margin:8px 0;padding:6px;font-size:12px;';
    input.addEventListener('click', () => input.select());

    const buttons = document.createElement('div');
    buttons.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;';

    const copyLinkBtn = document.createElement('button');
    copyLinkBtn.type = 'button';
    copyLinkBtn.className = 'admin-retry';
    copyLinkBtn.textContent = 'Copy Link';
    copyLinkBtn.addEventListener('click', () => {
      copyAdminText(link, `Link copied: ${name}`);
    });

    const copyMessageBtn = document.createElement('button');
    copyMessageBtn.type = 'button';
    copyMessageBtn.className = 'admin-retry';
    copyMessageBtn.textContent = 'Copy WhatsApp Invite';
    copyMessageBtn.addEventListener('click', () => {
      copyAdminText(
        formatWhatsAppInviteMessage(link),
        `WhatsApp message copied: ${name}`
      );
    });

    const copyWhatsAppLinkBtn = document.createElement('button');
    copyWhatsAppLinkBtn.type = 'button';
    copyWhatsAppLinkBtn.className = 'admin-retry';
    copyWhatsAppLinkBtn.textContent = 'Copy WhatsApp Link';
    copyWhatsAppLinkBtn.addEventListener('click', () => {
      copyAdminText(
        getWhatsAppShareUrl(guest),
        `WhatsApp share link copied: ${name}`
      );
    });

    const shareBtn = document.createElement('button');
    shareBtn.type = 'button';
    shareBtn.className = 'admin-retry';
    shareBtn.textContent = 'Open WhatsApp';
    shareBtn.addEventListener('click', () => {
      window.open(
        getWhatsAppShareUrl(guest),
        '_blank',
        'noopener,noreferrer'
      );
    });

    buttons.append(
      copyLinkBtn,
      copyMessageBtn,
      copyWhatsAppLinkBtn,
      shareBtn
    );

    wrap.append(title, input, buttons);
    output.append(wrap);
  }
}

async function showInvitationLinks() {
  try {
    const result = await adminRequest('/api/admin?action=links');
    generatedGuests = result.links || result.guests || [];
    renderInvitationLinks();
    setNotice(`${getShownGuests().length} invitation links පෙන්වයි.`);
  } catch (error) {
    setNotice(error.message);
  }
}

$('linkNameSearch')?.addEventListener('input', renderInvitationLinks);
$('newLinksOnly')?.addEventListener('change', renderInvitationLinks);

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

    // Import කිරීමට පෙර තිබූ guest IDs.
    const before = await adminRequest('/api/admin');
    const beforeGuests = before.guests || before.links || [];
    const previousIds = new Set(
      beforeGuests.map(getGuestId).filter(Boolean)
    );

    // ඔබගේ පවතින import API එක.
    const result = await adminRequest('/api/admin', {
      method: 'POST',
      body: JSON.stringify({ action: 'import-online', rows }),
    });

    // Import වූ පසු අලුත් වූ guest IDs සොයාගන්න.
    const after = await adminRequest('/api/admin');
    const afterGuests = after.guests || after.links || [];

    const newIds = [...new Set(
      afterGuests
        .map(getGuestId)
        .filter((id) => id && !previousIds.has(id))
    )];

    sessionStorage.setItem(
      LATEST_NEW_IDS_KEY,
      JSON.stringify(newIds)
    );

    if ($('newLinksOnly')) {
      $('newLinksOnly').checked = true;
    }

    const imported = result.imported ?? result.importedCount ?? 0;
    const updated = result.updated ?? result.updatedCount ?? 0;
    const skipped = result.skipped ?? 0;

    await refreshDashboard();
    await showInvitationLinks();

    setNotice(
      `New: ${imported}; Updated: ${updated}; Skipped: ${skipped}. ` +
      `Latest import එකේ අලුත් links ${newIds.length} ක් පෙන්වයි.`
    );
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


$('exportInviteCsv')?.addEventListener('click', () => {
  const guests = getShownGuests();

  if (!guests.length) {
    setNotice('Export කිරීමට links නැත.');
    return;
  }

  function csvCell(value) {
    let text = String(value ?? '').replace(/\r?\n/g, ' ');

    // Spreadsheet formula injection වැළැක්වීම.
    if (/^\s*[=+\-@]/.test(text)) {
      text = "'" + text;
    }

    return `"${text.replace(/"/g, '""')}"`;
  }

  const rows = [
    ['Invitation Name', 'Normal Invitation Link', 'WhatsApp Share Link'],
    ...guests.map((guest) => [
      getInvitationName(guest),
      getGuestLink(guest),
      getWhatsAppShareUrl(guest),
    ]),
  ];

  const csv = '\uFEFF' +
    rows.map((row) => row.map(csvCell).join(',')).join('\r\n');

  const blob = new Blob([csv], {
    type: 'text/csv;charset=utf-8',
  });

  const downloadUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = downloadUrl;
  anchor.download = 'wedding-invitation-links.csv';
  document.body.append(anchor);
  anchor.click();
  anchor.remove();

  setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
  setNotice(`${guests.length} links CSV එකට download වුණා.`);
});