# RSVP notifications setup

The RSVP service is implemented with Netlify Functions and the Google Sheets,
Resend, and WhatsApp Cloud APIs. Guest records stay server-side; the browser
receives only the guest record associated with its valid invitation link.

## 1. Prepare Google Sheets

1. Create a private Google spreadsheet and add a tab named `Guests`.
2. Put these exact headers in row 1, in this order:

   ```text
   guest_id | guest_name | max_attendees | active | rsvp_status | attendee_count | guest_message | submitted_at | invitation_reference | email_notification_status | whatsapp_notification_status | email_error | whatsapp_error | whatsapp_message_id | notification_attempted_at | submission_id | rate_limit_history | group_name | delivery_method | source_row
   ```

3. Open `/admin.html` after deploying and unlock it with
   `ADMIN_DASHBOARD_TOKEN`. Copy the complete `Sheet2` tab from the wedding
   workbook in Excel, including the title and header rows, and paste it into
   **Import Online Guests**. Only invitation methods containing “Online”
   (including “Bulath & Online”) are imported. The “Name on the Invitation
   card” becomes the personalized guest name, the “Name” cell is retained as
   the group name, and “No. Pax” sets the attendee limit; blank Pax values
   default to one. Card/Bulath-only rows are skipped.
4. The import is sent only to the authenticated Netlify function and saved in
   the private Google Sheet. Guest names are not added to browser code or
   committed files. Reimporting Sheet2 updates the imported guest rows without
   erasing their RSVP or notification history.
5. Keep guest IDs unique. Each guest has one row, and RSVP updates overwrite
   that row rather than appending another response.
6. Create a Google Cloud service account, enable the Google Sheets API, and
   share the spreadsheet with the service account email as an Editor. Do not
   make the sheet public.

The invitation token is an HMAC derived on the server from the guest ID and
`INVITATION_TOKEN_SECRET`; raw tokens are not stored in the spreadsheet.

## 2. Optional email alerts (Resend)

1. Create a Resend account and verify the sending domain.
2. Create an API key with permission to send from the verified domain.
3. Set `RESEND_FROM_EMAIL` to a sender on that domain, for example
   `Wedding RSVP <rsvp@your-verified-domain.example>`.
4. Set `ADMIN_EMAIL` to the address that should receive RSVP notices. Email is optional; WhatsApp is the requested primary alert channel.

The notification subject is `New Wedding RSVP Received!`. The email includes
the guest name and ID, response, attendee count, guest message, timestamp, and
personalized invitation reference. Guest-provided text is HTML-escaped.

## 3. Configure WhatsApp Cloud API

1. Set up a Meta WhatsApp Business account and Cloud API phone number.
2. Create and obtain approval for a WhatsApp message template in the language
   selected by `WA_TEMPLATE_LANGUAGE`. Its body must contain six text
   placeholders, in order:

   ```text
   New wedding RSVP from {{1}} (Guest ID {{2}}): {{3}}. Attendees: {{4}}. Message: {{5}}. Received: {{6}}.
   ```

3. Set `ADMIN_WHATSAPP_NUMBER` in international format, plus sign optional.
4. Use the approved template name and language code in `WA_TEMPLATE_NAME` and
   `WA_TEMPLATE_LANGUAGE`.
5. Configure a Meta access token, phone number ID, and supported Graph API
   version. Automated sends use only the official Meta Cloud API.

## 4. Set Netlify environment variables

Add the Google and WhatsApp variables in the Netlify site environment-variable settings. Add the Resend variables only if email alerts are also wanted. Set them for every deploy context that should accept RSVPs, then redeploy.

| Variable | Purpose |
| --- | --- |
| `ADMIN_EMAIL` | Email recipient for RSVP alerts |
| `RESEND_API_KEY` | Resend secret API key |
| `RESEND_FROM_EMAIL` | Verified Resend sender address |
| `ADMIN_WHATSAPP_NUMBER` | Administrator WhatsApp recipient (set to `94784152744` unless you choose another number) |
| `META_WA_TOKEN` | Meta WhatsApp Cloud API access token |
| `META_WA_PHONE_NUMBER_ID` | Meta Cloud API phone number ID |
| `META_WA_API_VERSION` | Supported version, e.g. `v23.0` |
| `WA_TEMPLATE_NAME` | Approved WhatsApp template name |
| `WA_TEMPLATE_LANGUAGE` | Approved template language code |
| `GOOGLE_SHEET_ID` | Spreadsheet ID from its URL |
| `GOOGLE_SERVICE_ACCOUNT_EMAIL` | Service account email shared on the sheet |
| `GOOGLE_PRIVATE_KEY` | Service account private key PEM |
| `INVITATION_TOKEN_SECRET` | Random secret of at least 32 characters for invitation links |
| `ADMIN_DASHBOARD_TOKEN` | Random secret of at least 32 characters for dashboard access |

Generate the last two values locally with Node.js, then paste them directly
into Netlify; never commit them or put them in frontend code:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

For `GOOGLE_PRIVATE_KEY`, paste the complete service-account PEM key. Literal
`\n` sequences are also accepted. Keep service-account keys and API tokens
only in Netlify's encrypted environment settings.

## 5. Deploy and issue invitations

1. Deploy the site from the repository. `netlify.toml` publishes the project
   root, routes `/api/rsvp` and `/api/admin` to their functions, and uses the
   `netlify/functions` directory.
2. Open `/admin.html`, enter `ADMIN_DASHBOARD_TOKEN`, and unlock the dashboard.
3. Choose **Generate invitation links** and send each guest their own link
   privately. Links include a signed token; the older `?id=...` links without
   a token must be replaced.
4. Use **Refresh responses** to view RSVP totals and notification statuses.
   Failed email or WhatsApp messages can be retried from their row. The
   dashboard token is held in session storage until the dashboard is locked
   or the browser tab is closed.

## Behavior and delivery notes

- RSVP validation and guest-name lookup happen in the function, not from
  submitted guest names. Only active guests with a valid signed invitation
  token can read or update their record.
- Attending responses require 1 to `max_attendees` people. Not-attending
  responses are stored with zero attendees.
- The record is saved before notifications are attempted. Email and WhatsApp run independently; either may fail while the guest still receives a successful RSVP confirmation.
- Repeated requests with the same submission ID do not resend notifications.
  Email uses a stable Resend idempotency key, and the admin retry action only
  accepts records whose channel status is `Failed`.
- Each guest row allows at most five RSVP updates in a rolling 15-minute
  window. Notification statuses are `Pending`, `Sent`, or `Failed`.
- WhatsApp Cloud API does not provide an idempotency key for template sends.
  If a network failure leaves delivery uncertain, the status remains
  `Pending` and is not offered for retry; this avoids accidentally sending a
  duplicate. Definite API failures are marked `Failed` and may be retried.

## Tests

Run the local tests with:

```powershell
npm test
```

They exercise attending and declining responses, server-side identity and
attendee validation, duplicate submissions, rate limiting, independent
notification failures, provider payloads, admin authentication, and retries.
Provider delivery tests use mocked API responses. To verify actual delivery,
configure the production credentials and test with your Resend recipient and
an authorized Meta WhatsApp test recipient/template before inviting guests.
