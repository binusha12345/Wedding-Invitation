import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildEmailHtml,
  createAdminHandler,
  createInvitationToken,
  createRsvpHandler,
  NotificationFailure,
  sendEmailNotification,
  sendWhatsAppNotification,
} from '../netlify/functions/_shared.mjs';

const secret = 'invite-secret-for-tests-0123456789';
const adminToken = 'admin-token-for-tests-0123456789';
const guestId = '001';
const token = createInvitationToken(guestId, secret);
const newSubmissionId = () => crypto.randomUUID();

function createFixture(options = {}) {
  const guest = {
    rowNumber: 2,
    guest_id: guestId,
    guest_name: 'Nimali Silva',
    max_attendees: '3',
    active: 'true',
    rsvp_status: '',
    attendee_count: '',
    guest_message: '',
    submitted_at: '',
    invitation_reference: '',
    email_notification_status: '',
    whatsapp_notification_status: '',
    email_error: '',
    whatsapp_error: '',
    whatsapp_message_id: '',
    notification_attempted_at: '',
    submission_id: '',
    rate_limit_history: '',
  };
  const calls = { email: 0, whatsapp: 0, saves: 0 };
  const dependencies = {
    env: {
      INVITATION_TOKEN_SECRET: secret,
      ADMIN_DASHBOARD_TOKEN: adminToken,
    },
    getGuest: async (id) => id === guest.guest_id ? guest : null,
    getAllGuests: async () => [guest],
    saveRsvp: async (current, fields) => {
      calls.saves += 1;
      Object.assign(current, fields);
      return current;
    },
    updateNotification: async (current, channel, fields) => {
      const prefix = channel === 'email' ? 'email' : 'whatsapp';
      current[`${prefix}_notification_status`] = fields.status;
      current[`${prefix}_error`] = fields.error || '';
      current.notification_attempted_at = fields.attemptedAt;
      if (channel === 'whatsapp') current.whatsapp_message_id = fields.messageId || '';
    },
    sendEmail: async () => {
      calls.email += 1;
      if (options.emailFailure) throw options.emailFailure;
      return { id: 'email-123' };
    },
    sendWhatsApp: async () => {
      calls.whatsapp += 1;
      if (options.whatsappFailure) throw options.whatsappFailure;
      return { messageId: 'wamid.123' };
    },
  };
  return { guest, calls, dependencies };
}

function rsvpRequest(body, url = 'https://wedding.test/api/rsvp') {
  return new Request(url, {
    method: 'POST',
    headers: {
      origin: 'https://wedding.test',
      'content-type': 'application/json',
    },
    body: JSON.stringify(body),
  });
}

function attendingPayload(overrides = {}) {
  return {
    guestId,
    token,
    rsvpStatus: 'attending',
    attendeeCount: 2,
    message: 'Looking forward to it!',
    submissionId: newSubmissionId(),
    ...overrides,
  };
}

test('attending RSVP saves first and sends both notifications', async () => {
  const { guest, calls, dependencies } = createFixture();
  const response = await createRsvpHandler(dependencies)(rsvpRequest(attendingPayload()));
  const result = await response.json();

  assert.equal(response.status, 200);
  assert.equal(result.saved, true);
  assert.equal(guest.rsvp_status, 'Attending');
  assert.equal(guest.attendee_count, 2);
  assert.equal(guest.email_notification_status, 'Sent');
  assert.equal(guest.whatsapp_notification_status, 'Sent');
  assert.equal(guest.whatsapp_message_id, 'wamid.123');
  assert.deepEqual(calls, { email: 1, whatsapp: 1, saves: 1 });
});

test('not-attending RSVP is stored with zero attendees', async () => {
  const { guest, dependencies } = createFixture();
  const response = await createRsvpHandler(dependencies)(rsvpRequest(attendingPayload({
    rsvpStatus: 'not_attending',
    attendeeCount: 0,
  })));

  assert.equal(response.status, 200);
  assert.equal(guest.rsvp_status, 'Not Attending');
  assert.equal(guest.attendee_count, 0);
});

test('invalid invitation token is rejected before reading or saving a guest', async () => {
  const { calls, dependencies } = createFixture();
  const response = await createRsvpHandler(dependencies)(rsvpRequest(
    attendingPayload({ token: 'not-a-valid-token' }),
  ));

  assert.equal(response.status, 401);
  assert.equal(calls.saves, 0);
  assert.equal(calls.email, 0);
});

test('invalid guest IDs and attendee counts are rejected', async () => {
  const { calls, dependencies } = createFixture();
  const handler = createRsvpHandler(dependencies);
  const invalidId = await handler(rsvpRequest(attendingPayload({
    guestId: 'unknown',
    token: createInvitationToken('unknown', secret),
  })));
  const excessiveCount = await handler(rsvpRequest(attendingPayload({ attendeeCount: 4 })));

  assert.equal(invalidId.status, 401);
  assert.equal(excessiveCount.status, 400);
  assert.equal(calls.saves, 0);
});

test('email failure does not stop WhatsApp or undo the RSVP', async () => {
  const { guest, dependencies } = createFixture({
    emailFailure: new NotificationFailure('RESEND_HTTP_503'),
  });
  const response = await createRsvpHandler(dependencies)(rsvpRequest(attendingPayload()));
  const result = await response.json();

  assert.equal(response.status, 200);
  assert.equal(result.saved, true);
  assert.equal(guest.email_notification_status, 'Failed');
  assert.equal(guest.whatsapp_notification_status, 'Sent');
});

test('WhatsApp failure does not stop email or undo the RSVP', async () => {
  const { guest, dependencies } = createFixture({
    whatsappFailure: new NotificationFailure('WHATSAPP_HTTP_400'),
  });
  const response = await createRsvpHandler(dependencies)(rsvpRequest(attendingPayload()));

  assert.equal(response.status, 200);
  assert.equal(guest.email_notification_status, 'Sent');
  assert.equal(guest.whatsapp_notification_status, 'Failed');
});

test('both notification failures still return a saved RSVP success', async () => {
  const { guest, dependencies } = createFixture({
    emailFailure: new NotificationFailure('RESEND_HTTP_503'),
    whatsappFailure: new NotificationFailure('WHATSAPP_HTTP_400'),
  });
  const response = await createRsvpHandler(dependencies)(rsvpRequest(attendingPayload()));
  const result = await response.json();

  assert.equal(response.status, 200);
  assert.equal(result.saved, true);
  assert.equal(guest.rsvp_status, 'Attending');
  assert.equal(guest.email_notification_status, 'Failed');
  assert.equal(guest.whatsapp_notification_status, 'Failed');
});

test('same submission ID is idempotent and does not send duplicate notices', async () => {
  const { guest, calls, dependencies } = createFixture();
  const payload = attendingPayload();
  const handler = createRsvpHandler(dependencies);
  await handler(rsvpRequest(payload));
  const duplicate = await handler(rsvpRequest(payload));
  const result = await duplicate.json();

  assert.equal(duplicate.status, 200);
  assert.equal(result.duplicate, true);
  assert.deepEqual(calls, { email: 1, whatsapp: 1, saves: 1 });
  assert.equal(guest.submission_id, payload.submissionId);
});

test('per-guest rate limit rejects the sixth update in a 15-minute window', async () => {
  const { calls, dependencies } = createFixture();
  const handler = createRsvpHandler(dependencies);
  for (let index = 0; index < 5; index += 1) {
    const response = await handler(rsvpRequest(attendingPayload()));
    assert.equal(response.status, 200);
  }
  const limited = await handler(rsvpRequest(attendingPayload()));

  assert.equal(limited.status, 429);
  assert.equal(calls.saves, 5);
});

test('transport-uncertain WhatsApp failure stays Pending instead of retryable Failed', async () => {
  const { guest, dependencies } = createFixture({
    whatsappFailure: new NotificationFailure('WHATSAPP_NETWORK_ERROR', false),
  });
  const response = await createRsvpHandler(dependencies)(rsvpRequest(attendingPayload()));

  assert.equal(response.status, 200);
  assert.equal(guest.whatsapp_notification_status, 'Pending');
});

test('admin can retry a failed channel but cannot resend a successful one', async () => {
  const { guest, calls, dependencies } = createFixture();
  Object.assign(guest, {
    rsvp_status: 'Attending',
    attendee_count: 2,
    submitted_at: new Date().toISOString(),
    submission_id: newSubmissionId(),
    email_notification_status: 'Failed',
    whatsapp_notification_status: 'Sent',
  });
  const handler = createAdminHandler(dependencies);
  const retryRequest = (channel) => new Request('https://wedding.test/api/admin', {
    method: 'POST',
    headers: {
      origin: 'https://wedding.test',
      authorization: `Bearer ${adminToken}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({ action: 'retry', guestId, channel }),
  });

  const retried = await handler(retryRequest('email'));
  const duplicate = await handler(retryRequest('email'));
  const sentChannel = await handler(retryRequest('whatsapp'));

  assert.equal(retried.status, 200);
  assert.equal(guest.email_notification_status, 'Sent');
  assert.equal(duplicate.status, 409);
  assert.equal(sentChannel.status, 409);
  assert.equal(calls.email, 1);
});

test('dashboard rejects unauthorized requests and reports response counts', async () => {
  const { guest, dependencies } = createFixture();
  guest.rsvp_status = 'Attending';
  guest.email_notification_status = 'Sent';
  guest.whatsapp_notification_status = 'Failed';
  const handler = createAdminHandler(dependencies);

  const unauthorized = await handler(new Request('https://wedding.test/api/admin'));
  const authorized = await handler(new Request('https://wedding.test/api/admin', {
    headers: { authorization: `Bearer ${adminToken}` },
  }));
  const data = await authorized.json();

  assert.equal(unauthorized.status, 401);
  assert.equal(data.totalRsvps, 1);
  assert.equal(data.failedNotificationCount, 1);
});

test('email template escapes guest content and sends the configured notification', async () => {
  const guest = { guest_name: '<Nimali>', guest_id: '001' };
  const rsvp = {
    rsvp_status: 'Attending',
    attendee_count: 2,
    guest_message: '<script>alert(1)</script>',
    submitted_at: '2027-01-01T10:00:00.000Z',
    invitation_reference: 'VE-2027-001',
    submission_id: newSubmissionId(),
  };
  const html = buildEmailHtml(guest, rsvp);
  assert.match(html, /&lt;Nimali&gt;/);
  assert.doesNotMatch(html, /<script>/);

  let sent;
  await sendEmailNotification(guest, rsvp, {
    RESEND_API_KEY: 'test-secret',
    RESEND_FROM_EMAIL: 'Wedding <rsvp@example.com>',
    ADMIN_EMAIL: 'admin@example.com',
  }, async (url, options) => {
    sent = { url, options };
    return Response.json({ id: 'email-456' }, { status: 200 });
  });
  const body = JSON.parse(sent.options.body);
  assert.equal(sent.url, 'https://api.resend.com/emails');
  assert.equal(body.subject, 'New Wedding RSVP Received!');
  assert.deepEqual(body.to, ['admin@example.com']);
  assert.equal(sent.options.headers['idempotency-key'], `wedding-rsvp-${rsvp.submission_id}-email`);
});

test('WhatsApp sender uses the configured approved template and captures message ID', async () => {
  const guest = { guest_name: 'Nimali Silva', guest_id: '001' };
  const rsvp = {
    rsvp_status: 'Not Attending',
    attendee_count: 0,
    guest_message: '',
    submitted_at: '2027-01-01T10:00:00.000Z',
  };
  let sent;
  const result = await sendWhatsAppNotification(guest, rsvp, {
    ADMIN_WHATSAPP_NUMBER: '+94771234567',
    META_WA_TOKEN: 'test-secret',
    META_WA_PHONE_NUMBER_ID: '123456789',
    META_WA_API_VERSION: 'v23.0',
    WA_TEMPLATE_NAME: 'wedding_rsvp_admin',
    WA_TEMPLATE_LANGUAGE: 'en',
  }, async (url, options) => {
    sent = { url, options };
    return Response.json({ messages: [{ id: 'wamid.test-123' }] }, { status: 200 });
  });
  const body = JSON.parse(sent.options.body);
  assert.equal(result.messageId, 'wamid.test-123');
  assert.match(sent.url, /\/v23\.0\/123456789\/messages$/);
  assert.equal(body.to, '94771234567');
  assert.equal(body.template.name, 'wedding_rsvp_admin');
  assert.equal(body.template.components[0].parameters[2].text, 'Not Attending');
});
