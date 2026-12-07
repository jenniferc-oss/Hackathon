# Changelog

Every release of the QMS Training Quiz app. The same list appears in the app's **Version history** tab (`APP_VERSIONS` in `src/Index.html`). Add a row in both places for each release.

| Version | Date | Commit | Changes |
|---|---|---|---|
| 1.4 | 2026-12-07 | see git log | Added the Version history tab and this changelog. |
| 1.3.1 | 2026-12-04 | e57f046 | Setup log no longer says the Claude API key is required. |
| 1.3 | 2026-12-03 | eecaf39 | The Claude API key is now optional. There are three ways to draft questions: copy a prompt into a Claude chat and paste the reply back (default), write them yourself, or generate through the Claude API (disabled until the key is set). Pasted replies are checked before saving. Added "+ Add question". |
| 1.2 | 2026-12-03 | 54b8eca | Each new revision is compared against the last major revision, so changes made in minor revisions in between are included. Added the Compared Rev tracker column and a card note. |
| 1.1 | 2026-12-03 | 9f3f5ee | Major revisions only. Pass mark 100% with unlimited, logged retakes. Due 15 calendar days after sending. Admin status and due-date overrides with a required comment. Staff emails generated as [first name][last initial]@trexorobotics.com. |
| 1.0 | 2026-12-03 | 73f611b | First release: DCR detection, revision lookup and diff, admin-chosen question count and review, Google Form quiz, master-list recipients, admin-approved sending, dashboard with reminders, audit log. |
