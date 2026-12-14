# Wedding RSVP – සිංහල Setup Guide

මෙම project එක Netlify Functions + Google Sheets + Meta WhatsApp Cloud API භාවිතා කරයි. Frontend එකේ guest ලැයිස්තුව හෝ secret keys තබන්නේ නැත.

## අවශ්‍ය දේ
- Node.js 18 හෝ ඊට වැඩි
- Netlify site එක
- Google Cloud project එක සහ Google Sheets API enable කරපු Service Account එක
- Private Google Spreadsheet එකක `Guests` tab එක
- Meta WhatsApp Cloud API සහ approved message template එක

## Excel Sheet2 පිළිබඳ සටහන

Upload කළ workbook එකේ `Sheet2` සහ `Sheet2 (2)` tabs දෙකේ data එක සමානයි. `Sheet2` හි online invitations 79ක් හඳුනාගත්තා. Pax හිස් online rows 22ක් තිබෙන නිසා importer එක ඒවා 1 ලෙස සකසයි. Invitation-card name හිස් online rows 2ක් සඳහා group name එක fallback ලෙස භාවිතා වේ. Import කිරීමේදී `Online` සහ `Bulath & Online` rows පමණක් ඇතුළත් වේ.

## 1. Google Sheet සකස් කිරීම
`RSVP_SETUP.md` හි දී ඇති column headers `Guests` tab එකේ පළමු row එකට ඒ අනුපිළිවෙළින් දාන්න. Sheet එක public කරන්න එපා. Service Account email එකට Editor access දෙන්න.

## 2. Netlify environment variables
`.env.example` එකේ variable names බලන්න. ඒවා Netlify → Site configuration → Environment variables තුළ සකස් කරන්න. `GOOGLE_PRIVATE_KEY` එකේ සම්පූර්ණ PEM private key එක දාන්න. Secret values GitHub වෙත commit නොකරන්න.

`ADMIN_WHATSAPP_NUMBER` සඳහා admin number එක international format එකෙන් දාන්න. ඔයාගේ notification number එක `+94784152744` නම් Netlify තුළ `94784152744` ලෙස (plus ලකුණ නොමැතිව) දාන්න. මේ අංකය public repository එකට commit නොකරන්න.

`INVITATION_TOKEN_SECRET` සහ `ADMIN_DASHBOARD_TOKEN` වෙන වෙනම random secret values විය යුතුය. Token secret එක වෙනස් කළොත් කලින් generate කළ invitation links තවදුරටත් වලංගු නොවේ.

## 3. WhatsApp template
Meta WhatsApp Manager තුළ `WA_TEMPLATE_NAME` සහ `WA_TEMPLATE_LANGUAGE` වලට ගැළපෙන template එකක් create කර approval ලබාගන්න. Template body එකේ text placeholders හය මේ අනුපිළිවෙළින් තිබිය යුතුය:

`New wedding RSVP from {{1}} (Guest ID {{2}}): {{3}}. Attendees: {{4}}. Message: {{5}}. Received: {{6}}.`

## 4. Deploy
Repository එක GitHub වෙත push කර Netlify වෙතින් repository එක connect කරන්න. `netlify.toml` root publish folder සහ `netlify/functions` functions directory සකස් කරයි. Environment variables දාපු පසු redeploy කරන්න.

## 5. Guest import
`/admin.html` open කර `ADMIN_DASHBOARD_TOKEN` ඇතුළත් කරන්න. Excel workbook එකේ `Sheet2` tab එක සම්පූර්ණයෙන් (title row + headings + data) copy කර dashboard එකේ Import Online Guests box එකට paste කරන්න. `Import online guests` click කරන්න. `Online` සහ `Bulath & Online` rows පමණක් import වේ. Card-only rows skip වේ. Invitation card name හිස් නම් group name භාවිතා වේ. Pax හිස්/invalid නම් 1 ලෙස default වේ.

## 6. Links සහ RSVP
`Generate invitation links` click කර එක් එක් guest ට අදාළ link එක පෞද්ගලිකව යවන්න. Guest link එකෙන් name සහ maximum attendees load වේ. RSVP submit කළ විට Google Sheet එකේ guest row එක update වී WhatsApp template notification එක admin number එකට යවයි.

## 7. Test
`npm test` run කරන්න. Tests mocked provider calls භාවිතා කරන නිසා actual WhatsApp/Google credentials නැතිව core behavior පරීක්ෂා කරයි. Real delivery සඳහා මුලින් Meta test recipient එකක් සහ test RSVP එකක් භාවිතා කරන්න.

## Security notes
- Google Sheet private තබන්න.
- Secrets frontend JavaScript හෝ public repository එකට දාන්න එපා.
- Guest links පුද්ගලිකව පමණක් share කරන්න.
- RSVP database එක Google Sheet බැවින් spreadsheet editor access සීමා කරන්න.
