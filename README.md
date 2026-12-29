# MRH Studio portfolio

The existing React/Vite project serves a MongoDB-backed portfolio and administrator console through one Express application. The local development stack adds a private MongoDB service with named volumes. Production uses an external MongoDB deployment.

## Local preview and sign-in

Run `docker compose --env-file .env.local -f compose.local.yml up --build -d`. Open http://localhost:1707/ or http://localhost:1707/admin/login. The ignored .env.local contains the generated local ADMIN_EMAIL and ADMIN_INITIAL_PASSWORD. The application creates the first administrator once. Changing the initial password variable later does not reset an existing account. Use Administrator security to change the password and revoke existing sessions.

## Content and storage

Use the admin sidebar to edit records. Order is ascending. Clear Visible to save a draft. Lists and galleries accept one entry per line. Upload an asset in Media library, then copy its /media/ identifier to the desired image, certificate or résumé field. Replacing a media item keeps its public URL. Removing referenced files requires detaching them first.

The migration preserves the original photo, résumé, three PDF certificates, three showcased projects, skill levels and contact links. The contact section's email is primary and the alternate address from the hero is retained in Profile. The four supplied live projects use genuine landing-page captures. Each thumbnail can be replaced in the project editor. The six additional project records from the unused data module are drafts for administrator verification. Generic example links and testimonials are excluded from publication. Migration markers preserve edits and intentional deletions across restarts.

Content collections are profile, branding, capabilities, skills, projects, services, certificates, navigation, resume, appearance, seo and settings. Content has an identifier, order, visibility and timestamps. Each content collection indexes visibility and order. Projects and services have unique slugs. Admin emails are unique. Sessions, rate-limit counters and audit logs have expiry indexes. Reviews use a unique spreadsheet/tab and review ID pair, a sparse unique submission fingerprint and an approval/consent index. A dirty flag on the review itself is the persistent synchronization queue. Media records point to randomized file names. Enquiries are indexed by creation time.

Production mounts /home/mrh123/data/Project-5 at /data. Provision that directory writable by UID 1000. The app creates branding/logos, branding/favicons, profile, projects/thumbnails, projects/screenshots, certificates, resumes, media, config, logs and temp. Only media referenced by an ID is served. Upload processing uses bounded memory. Activity logs expire after 90 days in MongoDB.

## Google Sheets

Enable Google Sheets API in a Google Cloud project. Create a dedicated service account and share only the review spreadsheet with its email as Editor. Store its credential JSON at /data/config/google-service-account.json with read access for the app user only. Set GOOGLE_APPLICATION_CREDENTIALS to that container path. In administration enter the spreadsheet URL and tab, test access, validate headers, then confirm activation. Enable automatic sync or run sync manually.

Create a dedicated Reviews tab. Paste the following exact header as 17 separate cells A1 through Q1.

```csv
review_id,created_at,updated_at,reviewer_name,reviewer_email,designation,company,project_slug,service_slug,rating,review_text,avatar_url,status,featured,consent_to_publish,source,admin_reply
```

review_id is unique text and may be blank on a new manual row. The importer writes a stable ID before importing. Both timestamps are required ISO 8601 date-time strings with timezone. Use plain text formatting for timestamps. reviewer_name and review_text are required text. reviewer_email, designation, company, project_slug, service_slug, avatar_url and admin_reply are optional text. avatar_url accepts HTTP(S). rating is an integer 1–5. status accepts pending, approved, rejected or archived. featured and consent_to_publish accept TRUE or FALSE. source accepts sheet or website.

Example for a private test tab only:

```csv
,2026-01-01T12:00:00Z,2026-01-01T12:00:00Z,QA fixture,,,,,,3,Integration check only,,pending,FALSE,FALSE,sheet,
```

Website submissions remain pending in MongoDB through outages. Raw cell writes prevent submitted formulas from executing. A single sync processes the active tab and checks existing IDs before appending. Duplicate IDs stop the batch. Dirty local moderation changes take precedence on the next exchange. For website submissions the original rating and message stay in MongoDB. After export, the sheet may control moderation, reply, featured status and consent withdrawal. Clean imported reviews follow sheet edits. Removing an imported row archives it. Only approved and consented records in the active spreadsheet/tab scope appear publicly. Changing the active spreadsheet retains previous records in their original scope. Scheduled failures use bounded exponential backoff.

## Production preparation

Configure MONGODB_URI and SESSION_SECRET in GitHub repository Actions secrets. MONGODB_DB_NAME defaults to mrh_portfolio. For an empty database also supply ADMIN_EMAIL and ADMIN_INITIAL_PASSWORD. The self-hosted build.yml workflow binds /home/mrh123/data/Project-5 to /data and checks the public domain before releasing the previous container. SMTP notifications additionally require SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD and SMTP_FROM; the recipient and enable switch are in General settings.

The workflow builds a candidate before replacing portfolio-container, retains the prior container for health-check rollback, and tags the healthy candidate portfolio-app:latest. Production publishes 1707:80. The development database and test credentials belong only to compose.local.yml.

## Local validation commands

After starting Docker, run `node --env-file=.env.local validation/api.mjs`. The browser suite uses Edge and a workspace-only Playwright driver installed with `npm install --prefix .local/qa playwright-core`. Run `node --env-file=.env.local validation/browser.cjs` to capture public and administrator PNGs at 390 and 1440 pixels and check layout at six widths.

## Website editing

Profile, studio branding, appearance, loading screen, general settings and résumé open directly in their editors. Navigation & sections controls homepage section titles, descriptions, links, visibility, order and layout. The profile photo picker supports local cropping before upload. Upload the primary website logo under Studio identity; leave a location override empty to inherit it. The brand icon can provide a compact alternate for the favicon and loader.

Save draft stores changes in MongoDB without changing the public record. Preview opens the website using the current form values at the selected device width. Publish changes applies them to new page loads. Drafts on new records are unpublished until publication. The frontend reads the published brand and loader settings from the page response before retrieving the rest of the portfolio.
