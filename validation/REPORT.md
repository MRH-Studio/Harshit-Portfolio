# Local acceptance report

Tested on Windows with Docker Desktop, Node 24, MongoDB 7 in an isolated Compose network and Microsoft Edge. The local public entry point is http://localhost:1707/ and the administrator login is http://localhost:1707/admin/login. The public port binds to loopback. MongoDB has no published host port.

| Check | Observed result |
| --- | --- |
| Docker release image and database health | Application built, replaced and passed the Docker health check. The HTTP health endpoint returned a successful database ping. |
| Migration | Seven published projects, six additional project drafts, original assets and three certificates. Restart preserved administrator edits. |
| Authentication | Browser signed in using the generated development email/password. Anonymous dashboard requests returned 401. Logout invalidated access. |
| Project management | Mobile browser created a project, opened it for editing, changed its description and deleted it after confirmation. |
| Public navigation | Project search opened the matching project detail page. Theme preference survived page reload. |
| Responsive layout | Browser asserted no page-level horizontal overflow on the homepage and administrator dashboard at 320, 390, 768, 1024, 1440 and 1920 pixels. Mobile administration menu and project editor were exercised at 390 pixels. |
| Review workflow | Invalid rating rejected, duplicate rejected, pending review hidden, approved review visible without private email, moderation deletion removed it. Editable default message propagated to public configuration. |
| Enquiries | Created a service enquiry, found it through administrator search, marked it read and removed the fixture. |
| Certificates and uploads | Uploaded an original certificate PDF, fetched it through its public media ID, attached it to a certificate record, confirmed reference protection, detached and deleted the test file. |
| Persistent storage | Replaced the résumé pointer with an uploaded PDF, recreated the app container and verified both the pointer and file bytes. Restored the original résumé. |
| Google Sheets | The development spreadsheet has a separate Reviews tab. Its exact A1:Q1 headers were written and read back through the connected Drive account. With no application service-account key configured, the application rejected its connection test and continued serving the portfolio. |
| Dependencies | npm reported zero production dependency advisories after runtime updates. |

## Screenshots

[Public desktop](public-1440.png) · [Public mobile](public-390.png) · [Administrator desktop](admin-1440.png) · [Administrator mobile](admin-390.png)

## External configuration and validation limits

A Google service-account credential and editor share are required to test the backend against a live sheet, including row import, append, retry deduplication and spreadsheet replacement. SMTP delivery requires a mail account. The production MongoDB, HTTPS cookies behind Cloudflare, self-hosted deployment and automatic rollback have not been exercised on production infrastructure. The responsive assertions cover the homepage and dashboard at all six widths, with the project editor additionally tested on mobile. They do not constitute a device-by-device audit of every form.

Production setup, migration behavior, field definitions, credential initialization and storage instructions are in the project README. No deployment workflow was dispatched and no production server was contacted.

## CMS correction acceptance

The CMS publishing test uploaded and cropped a portrait, replaced the primary logo, checked inherited logos in the navbar, footer, studio card, hero card, admin sidebar, login and loading screen, and verified the favicon and sharing metadata. It changed the loader, saved an unpublished section draft, previewed it, published it, and read the changes from fresh browser contexts before and after restarting the local app container. Original records were restored and uploaded fixtures removed.

The final local browser run passed 240 page/width combinations across the public routes, administrator modules and available collection editors at 320, 390, 768, 1024, 1440 and 1920 pixels. Mobile project creation, editing and deletion, theme persistence, login, and the API regression suite passed. The live Study Hub loading screen was not accessed for comparison under the production-access restriction.
