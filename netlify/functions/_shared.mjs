import crypto from 'node:crypto';

const SHEET_TAB = 'Guests';
const HEADERS = [
  'guest_id',
  'guest_name',
  'max_attendees',
  'active',
  'rsvp_status',
  'attendee_count',
  'guest_message',
  'submitted_at',
  'invitation_reference',
  'email_notification_status',
  'whatsapp_notification_status',
  'email_error',
  'whatsapp_error',
  'whatsapp_message_id',
  'notification_attempted_at',
  'submission_id',
  'rate_limit_history',
  'group_name',
  'delivery_method',
  'source_row',
];

function base64url(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

async function getGoogleAccessToken(env) {
  const clientEmail = env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const privateKey = (env.GOOGLE_PRIVATE_KEY || '').replace(/\\n/g, '\n');
  if (!clientEmail || !privateKey) {
    throw new Error('Missing GOOGLE_SERVICE_ACCOUNT_EMAIL or GOOGLE_PRIVATE_KEY');
  }
  const now = Math.floor(Date.now() / 1000);
  const header = base64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const payload = base64url(
    JSON.stringify({
      iss: clientEmail,
      scope: 'https://www.googleapis.com/auth/spreadsheets',
      aud: 'https://oauth2.googleapis.com/token',
      exp: now + 3600,
      iat: now,
    })
  );
  const unsignedToken = `${header}.${payload}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(unsignedToken);
  signer.end();
  const signature = signer.sign(privateKey, 'base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
  const assertion = `${unsignedToken}.${signature}`;
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });
  const data = await response.json();
  if (!response.ok || !data.access_token) {
    throw new Error(`Google Auth failed: ${data.error_description || data.error || 'Unknown error'}`);
  }
  return data.access_token;
}

export function createInvitationToken(guestId, secret) {
  return crypto.createHmac('sha256', String(secret || 'wedding-default-secret')).update(String(guestId)).digest('hex').slice(0, 24);
}

function rowToObject(row = [], rowIndex = 0) {
  const obj = { _rowNumber: rowIndex + 2 };
  HEADERS.forEach((key, idx) => {
    obj[key] = row[idx] !== undefined ? String(row[idx]) : '';
  });
  obj.max_attendees = Math.max(1, parseInt(obj.max_attendees || '1', 10) || 1);
  obj.attendee_count = obj.attendee_count !== '' ? parseInt(obj.attendee_count, 10) || 0 : 0;
  obj.active = String(obj.active || 'true').toLowerCase() !== 'false';
  return obj;
}

function objectToRow(obj) {
  return HEADERS.map((key) => {
    if (key === 'active') return obj.active === false ? 'FALSE' : 'TRUE';
    if (obj[key] === undefined || obj[key] === null) return '';
    return String(obj[key]);
  });
}

function parseExcelSheet2Text(rawText = '') {
  const lines = String(rawText).split(/\r?\n/).map((l) => l.trimEnd()).filter((l) => l.trim() !== '');
  const imported = [];
  let colMap = { name: 0, cardName: 1, method: 2, pax: 3 };
  let headerFound = false;
  for (let i = 0; i < lines.length; i++) {
    const cols = lines[i].split('\t').map((c) => c.trim());
    const joined = cols.join(' ').toLowerCase();
    if (!headerFound && joined.includes('name') && (joined.includes('invitation') || joined.includes('online'))) {
      headerFound = true;
      cols.forEach((col, idx) => {
        const c = col.toLowerCase();
        if (c === 'name') colMap.name = idx;
        else if (c.includes('name on the invitation card')) colMap.cardName = idx;
        else if (c.includes('invitation card')) colMap.method = idx;
        else if (c.includes('pax')) colMap.pax = idx;
      });
      continue;
    }
    const groupName = cols[colMap.name] || '';
    const cardName = cols[colMap.cardName] || groupName;
    const method = cols[colMap.method] || '';
    const paxRaw = cols[colMap.pax] || '';
    if (!method || !method.toLowerCase().includes('online')) continue;
    const finalName = (cardName || groupName).trim();
    if (!finalName) continue;
    imported.push({
      group_name: groupName.trim(),
      guest_name: finalName,
      delivery_method: method.trim(),
      max_attendees: Math.max(1, parseInt(paxRaw, 10) || 1),
      source_row: String(i + 1),
    });
  }
  return imported;
}

export async function createGoogleSheetsStore(env = process.env) {
  const sheetId = env.GOOGLE_SHEET_ID;
  const secret = env.INVITATION_TOKEN_SECRET || 'wedding-default-secret';
  const adminToken = env.ADMIN_DASHBOARD_TOKEN || '';
  return {
    secret,
    adminToken,
    async getAllGuests() {
      if (!sheetId) throw new Error('Missing GOOGLE_SHEET_ID');
      const token = await getGoogleAccessToken(env);
      const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheetId)}/values/${encodeURIComponent(`${SHEET_TAB}!A2:T`)}`;
      const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || 'Failed to read Google Sheet');
      const rows = data.values || [];
      return rows.filter((r) => r[0]).map((r, idx) => rowToObject(r, idx));
    },
    async saveAllGuests(guestObjects) {
      if (!sheetId) throw new Error('Missing GOOGLE_SHEET_ID');
      const token = await getGoogleAccessToken(env);
      const values = [HEADERS, ...guestObjects.map(objectToRow)];
      const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheetId)}/values/${encodeURIComponent(`${SHEET_TAB}!A1:T${values.length}`)}?valueInputOption=USER_ENTERED`;
      const res = await fetch(url, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify({ values }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || 'Failed to update Google Sheet');
      return true;
    },
    async updateSingleGuest(guestObj) {
      if (!sheetId) throw new Error('Missing GOOGLE_SHEET_ID');
      const token = await getGoogleAccessToken(env);
      const rowNum = guestObj._rowNumber;
      const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheetId)}/values/${encodeURIComponent(`${SHEET_TAB}!A${rowNum}:T${rowNum}`)}?valueInputOption=USER_ENTERED`;
      const res = await fetch(url, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify({ values: [objectToRow(guestObj)] }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || 'Failed to update guest row');
      return true;
    },
  };
}

function generateNextGuestId(currentGuests) {
  let nextNum = currentGuests.length + 1;
  let candidate = `guest-${String(nextNum).padStart(3, '0')}`;
  while (currentGuests.some((g) => g.guest_id === candidate)) {
    nextNum += 1;
    candidate = `guest-${String(nextNum).padStart(3, '0')}`;
  }
  return { guestId: candidate, num: nextNum };
}

export function createHandlersFromStore(store) {
  const headers = { 'cache-control': 'no-store' };

  const buildEnriched = (guests, origin) => {
    return guests.map((g) => {
      const token = createInvitationToken(g.guest_id, store.secret);
      const link = `${origin}/?id=${encodeURIComponent(g.guest_id)}&token=${encodeURIComponent(token)}`;
      return {
        ...g,
        id: g.guest_id,
        guestId: g.guest_id,
        name: g.guest_name,
        guestName: g.guest_name,
        maxAttendees: g.max_attendees,
        status: g.rsvp_status || 'Pending',
        attendeeCount: g.attendee_count || 0,
        message: g.guest_message || '',
        submittedAt: g.submitted_at || '',
        reference: g.invitation_reference || '',
        groupName: g.group_name || '',
        deliveryMethod: g.delivery_method || '',
        token,
        link,
        url: link,
        invitationUrl: link,
      };
    });
  };

  const buildDashboardPayload = (guests, origin, extra = {}) => {
    const enriched = buildEnriched(guests, origin);
    const attending = enriched.filter((g) => g.rsvp_status === 'Attending');
    const notAttending = enriched.filter((g) => g.rsvp_status === 'Not Attending');
    const pending = enriched.filter((g) => !g.rsvp_status);
    const totalAttendees = attending.reduce((sum, g) => sum + (Number(g.attendee_count) || 0), 0);
    const summary = {
      totalGuests: enriched.length,
      attendingCount: attending.length,
      notAttendingCount: notAttending.length,
      pendingCount: pending.length,
      totalAttendees,
      failedNotificationsCount: 0,
    };
    const rsvps = enriched.filter((g) => g.rsvp_status).map((g) => ({
      guestId: g.guest_id,
      guestName: g.guest_name,
      status: g.rsvp_status,
      attendeeCount: g.attendee_count,
      submittedAt: g.submitted_at,
      emailStatus: 'Skipped',
      emailError: '',
      whatsappStatus: g.whatsapp_notification_status === 'sent_via_guest_whatsapp' ? 'Direct' : (g.whatsapp_notification_status || 'Pending'),
      whatsappError: g.whatsapp_error || '',
      whatsappMessageId: g.whatsapp_message_id || '',
    }));
    return {
      ok: true,
      summary,
      stats: summary,
      guests: enriched,
      links: enriched,
      rsvps,
      totalRsvps: rsvps.length,
      failedNotificationCount: 0,
      emailStatuses: { Sent: 0, Skipped: rsvps.length, Failed: 0 },
      whatsappStatuses: { Sent: rsvps.length, Direct: rsvps.length, Failed: 0 },
      failedNotifications: [],
      ...extra,
    };
  };

  return {
    async rsvp(request) {
      const url = new URL(request.url);
      if (request.method === 'GET') {
        const id = url.searchParams.get('id') || '';
        const token = url.searchParams.get('token') || '';
        if (!id || !token) return Response.json({ message: 'Missing invitation parameters.' }, { status: 400, headers });
        if (token !== createInvitationToken(id, store.secret)) {
          return Response.json({ message: 'Invalid invitation token.' }, { status: 403, headers });
        }
        const guests = await store.getAllGuests();
        const guest = guests.find((g) => g.guest_id === id && g.active);
        if (!guest) return Response.json({ message: 'Invitation not found or inactive.' }, { status: 404, headers });
        return Response.json({
          guest: { id: guest.guest_id, name: guest.guest_name, maxAttendees: guest.max_attendees },
          rsvp: guest.rsvp_status ? {
            status: guest.rsvp_status,
            attendeeCount: guest.attendee_count,
            message: guest.guest_message,
            submittedAt: guest.submitted_at,
            reference: guest.invitation_reference,
          } : null,
        }, { status: 200, headers });
      }
      if (request.method === 'POST') {
        const body = await request.json().catch(() => ({}));
        const guestId = body.guestId || body.guest_id || body.id || '';
        const token = body.token || '';
        const rawStatus = String(body.rsvpStatus || body.rsvp_status || '').toLowerCase();
        const message = String(body.message || body.guest_message || '').trim().slice(0, 500);
        const submissionId = String(body.submissionId || crypto.randomUUID());
        if (!guestId || !token || token !== createInvitationToken(guestId, store.secret)) {
          return Response.json({ saved: false, message: 'Invalid invitation credentials.' }, { status: 403, headers });
        }
        const guests = await store.getAllGuests();
        const guest = guests.find((g) => g.guest_id === guestId && g.active);
        if (!guest) return Response.json({ saved: false, message: 'Guest not found.' }, { status: 404, headers });
        const isAttending = rawStatus === 'attending' || rawStatus === 'yes';
        const count = isAttending ? Number(body.attendeeCount ?? body.attendee_count ?? 1) : 0;
        if (isAttending && (!Number.isInteger(count) || count < 1 || count > guest.max_attendees)) {
          return Response.json({ saved: false, message: `Please enter between 1 and ${guest.max_attendees} attendees.` }, { status: 400, headers });
        }
        const nowIso = new Date().toISOString();
        guest.rsvp_status = isAttending ? 'Attending' : 'Not Attending';
        guest.attendee_count = isAttending ? count : 0;
        guest.guest_message = message;
        guest.submitted_at = nowIso;
        guest.invitation_reference = guest.invitation_reference || `INV-${guest.guest_id.toUpperCase()}`;
        guest.whatsapp_notification_status = 'sent_via_guest_whatsapp';
        guest.notification_attempted_at = nowIso;
        guest.submission_id = submissionId;
        await store.updateSingleGuest(guest);
        return Response.json({
          saved: true,
          guestName: guest.guest_name,
          rsvpStatus: guest.rsvp_status,
          attendeeCount: guest.attendee_count,
          reference: guest.invitation_reference,
        }, { status: 200, headers });
      }
      return Response.json({ message: 'Method not allowed.' }, { status: 405, headers });
    },

    async admin(request) {
      const url = new URL(request.url);
      const authHeader = request.headers.get('authorization') || '';
      const bearer = authHeader.replace(/^Bearer\s+/i, '').trim();
      const headerToken = request.headers.get('x-admin-token') || '';
      const queryToken = url.searchParams.get('token') || '';
      const providedToken = bearer || headerToken || queryToken;
      if (!store.adminToken || providedToken !== store.adminToken) {
        return Response.json({ message: 'Unauthorized admin access. Check your admin token.' }, { status: 401, headers });
      }
      const origin = url.origin;
      const queryAction = (url.searchParams.get('action') || '').toLowerCase();

      if (request.method === 'GET') {
        const guests = await store.getAllGuests();
        if (queryAction === 'links') {
          const enriched = buildEnriched(guests, origin);
          return Response.json({ ok: true, links: enriched, guests: enriched, count: enriched.length }, { status: 200, headers });
        }
        return Response.json(buildDashboardPayload(guests, origin), { status: 200, headers });
      }

      if (request.method === 'POST') {
        const body = await request.json().catch(() => ({}));
        const rawAction = String(body.action || queryAction || '').toLowerCase();
        const normAction = rawAction.replace(/[-_\s]/g, '');
        const currentGuests = await store.getAllGuests();

        if (normAction === 'retry') {
          return Response.json({ ok: true, message: 'Method 2 uses direct WhatsApp from guest phone, so retry is not needed. Response is already saved in Google Sheet.' }, { status: 200, headers });
        }

        if (normAction === 'links' || normAction === 'generatelinks' || normAction === 'generate') {
          return Response.json(buildDashboardPayload(currentGuests, origin, { message: 'Invitation links generated successfully.' }), { status: 200, headers });
        }

        // Import: supports rows (from your admin.js) + rawText/guests (backup)
        if (normAction.includes('import') || Array.isArray(body.rows) || Array.isArray(body.guests) || body.sheetText || body.rawText || body.tsv || body.text) {
          let toImport = [];
          let skipped = 0;

          if (Array.isArray(body.rows) && body.rows.length > 0) {
            for (const r of body.rows) {
              const delivery = String(r.deliveryMethod || r.delivery_method || '').trim();
              if (!delivery.toLowerCase().includes('online')) { skipped += 1; continue; }
              const guestName = String(r.invitationLabel || r.invitation_label || r.guest_name || r.name || '').trim() || String(r.sourceName || r.source_name || '').trim();
              if (!guestName) { skipped += 1; continue; }
              toImport.push({
                group_name: String(r.sourceName || r.source_name || r.group_name || '').trim(),
                guest_name: guestName,
                delivery_method: delivery,
                max_attendees: Math.max(1, parseInt(r.maxAttendees || r.max_attendees || '1', 10) || 1),
                source_row: String(r.sourceRow || r.source_row || ''),
              });
            }
          } else if (Array.isArray(body.guests)) {
            toImport = body.guests.map((g, i) => ({
              group_name: String(g.group_name || g.groupName || '').trim(),
              guest_name: String(g.guest_name || g.name || '').trim(),
              delivery_method: String(g.delivery_method || 'Online').trim(),
              max_attendees: Math.max(1, parseInt(g.max_attendees || g.maxAttendees || '1', 10) || 1),
              source_row: String(g.source_row || i + 1),
            })).filter((g) => g.guest_name);
          } else {
            const raw = body.sheetText || body.rawText || body.tsv || body.csv || body.text || body.data || '';
            toImport = parseExcelSheet2Text(raw);
          }

          let imported = 0;
          let updated = 0;
          for (const item of toImport) {
            const existing = currentGuests.find((g) =>
              (item.source_row && g.source_row && g.source_row === item.source_row) ||
              (g.guest_name.toLowerCase() === item.guest_name.toLowerCase() &&
               (g.group_name || '').toLowerCase() === (item.group_name || '').toLowerCase())
            );
            if (existing) {
              existing.guest_name = item.guest_name;
              existing.max_attendees = item.max_attendees;
              existing.group_name = item.group_name;
              existing.delivery_method = item.delivery_method;
              existing.active = true;
              updated += 1;
            } else {
              const { guestId, num } = generateNextGuestId(currentGuests);
              currentGuests.push({
                guest_id: guestId,
                guest_name: item.guest_name,
                max_attendees: item.max_attendees,
                active: true,
                rsvp_status: '',
                attendee_count: 0,
                guest_message: '',
                submitted_at: '',
                invitation_reference: `INV-${String(num).padStart(3, '0')}`,
                email_notification_status: '',
                whatsapp_notification_status: '',
                email_error: '',
                whatsapp_error: '',
                whatsapp_message_id: '',
                notification_attempted_at: '',
                submission_id: '',
                rate_limit_history: '',
                group_name: item.group_name,
                delivery_method: item.delivery_method,
                source_row: item.source_row,
              });
              imported += 1;
            }
          }

          if (currentGuests.length > 0) await store.saveAllGuests(currentGuests);

          return Response.json(buildDashboardPayload(currentGuests, origin, {
            imported, updated, skipped,
            importedCount: imported,
            updatedCount: updated,
            message: `Imported ${imported} new online guests; updated ${updated}; skipped ${skipped} non-online rows.`,
          }), { status: 200, headers });
        }

        return Response.json(buildDashboardPayload(currentGuests, origin, { message: 'OK' }), { status: 200, headers });
      }
      return Response.json({ message: 'Method not allowed.' }, { status: 405, headers });
    },
  };
}